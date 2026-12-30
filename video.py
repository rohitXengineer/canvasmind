"""Local image-guided video worker. Receives a prompt on stdin, writes a silent MP4."""
import json
import os
from pathlib import Path
import subprocess
import sys

def progress(text):
    print(text, flush=True)

def render():
    progress("Loading AnimateDiff-Lightning")
    import torch
    from accelerate import init_empty_weights
    from diffusers import (AnimateDiffPipeline, AutoencoderKL, EulerDiscreteScheduler,
                           UNet2DConditionModel, MotionAdapter, UNetMotionModel)
    from safetensors.torch import load_file
    from transformers import CLIPTextModel, CLIPTokenizer

    data = json.loads(sys.stdin.buffer.read().decode("utf8"))
    root = Path("models/video")
    torch.set_num_threads(min(4, os.cpu_count() or 1))
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.bfloat16
    # Allocate only metadata until loading the two disjoint sets of weights.
    with init_empty_weights():
        base = UNet2DConditionModel.from_config(UNet2DConditionModel.load_config(root / "unet"))
        motion = MotionAdapter()
        net = UNetMotionModel.from_unet2d(base, motion, load_weights=False)
    tensors = load_file(root / "unet/diffusion_pytorch_model.fp16.safetensors")
    tensors.update(load_file(root / "animatediff_lightning_2step_diffusers.safetensors"))
    net.load_state_dict(tensors, assign=True)
    del tensors, base, motion
    net.to(dtype=dtype).eval()
    options = dict(variant="fp16", torch_dtype=dtype, local_files_only=True, use_safetensors=True)
    vae = AutoencoderKL.from_pretrained(str(root / "vae"), **options)
    encoder = CLIPTextModel.from_pretrained(str(root / "text_encoder"), **options)
    tokenizer = CLIPTokenizer.from_pretrained(str(root / "tokenizer"), local_files_only=True)
    scheduler = EulerDiscreteScheduler.from_pretrained(str(root / "scheduler"), local_files_only=True,
                        timestep_spacing="trailing", beta_schedule="linear")
    pipe = AnimateDiffPipeline(vae=vae, unet=net, text_encoder=encoder, tokenizer=tokenizer,
                               scheduler=scheduler, motion_adapter=None).to(device)
    pipe.vae.enable_slicing()
    frames, width, height = 12, 320, 320
    progress("Encoding the selected image")
    from PIL import Image, ImageOps
    source = ImageOps.fit(Image.open(data["image"]).convert("RGB"), (width, height))
    pixels = pipe.video_processor.preprocess(source, height=height, width=width).to(device=device,dtype=dtype)
    with torch.inference_mode():
        # A common image latent constrains all frames to the selected composition.
        anchor = vae.encode(pixels).latent_dist.mode() * vae.config.scaling_factor
        anchor = anchor.unsqueeze(2).repeat(1,1,frames,1,1)
        embedding,_ = pipe.encode_prompt(data["text"],device,1,False)
        embedding = embedding.repeat_interleave(frames,dim=0)
        generator = torch.Generator(device=device).manual_seed(data["seed"])
        scheduler.set_timesteps(4,device=device)
        scheduler.set_begin_index(3)
        t = scheduler.timesteps[-1]
        noise = torch.randn(anchor.shape,device=device,generator=generator,dtype=dtype)
        latent = scheduler.add_noise(anchor,noise,t[None])
        progress("Synthesizing motion with AnimateDiff")
        prediction = net(scheduler.scale_model_input(latent,t),t,encoder_hidden_states=embedding).sample
        generated = scheduler.step(prediction,t,latent).prev_sample
        progress("Decoding 12 frames")
        decoded = pipe.decode_latents(generated,decode_chunk_size=1)
        images = pipe.video_processor.postprocess_video(video=decoded,output_type="pil")[0]
    import cinema
    cinema.render(images, data, sys.argv[1], sys.argv[2])

if __name__ == "__main__":
    render()
