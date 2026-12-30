"""One local inference per process. The model cache survives between calls."""
import base64
import io
import os
import json
import sys
from pathlib import Path
from PIL import Image, ImageOps

request = json.loads(sys.stdin.buffer.read().decode("utf8"))
target = Path(sys.argv[1])
source = request.get("file")
image = None
if source:
    image = Image.open(io.BytesIO(base64.b64decode(source["data"])))
elif request.get("previous"):
    image = Image.open(target.parent / request["previous"])
elif request.get("example"):
    image = Image.open("example.png")

import torch
from diffusers import StableDiffusionPipeline, StableDiffusionImg2ImgPipeline

device = "cuda" if torch.cuda.is_available() else "cpu"
torch.set_num_threads(min(4, torch.get_num_threads()))
pipeline = StableDiffusionImg2ImgPipeline if image else StableDiffusionPipeline
pipe = pipeline.from_pretrained(os.environ.get("TINY_SD_PATH", "segmind/tiny-sd"), torch_dtype=torch.float16 if device == "cuda" else torch.float32).to(device)
options = {"width": 384, "height": 384}
if image:
    options = {"image": ImageOps.fit(image.convert("RGB"), (384, 384)), "strength": 0.65}


def progress(pipeline, step, timestep, tensors):
    print(f"Rendering step {step + 1} of {pipeline.num_timesteps}", flush=True)
    return tensors


with torch.inference_mode():
    result = pipe(request["text"], num_inference_steps=16, guidance_scale=7, callback_on_step_end=progress, **options)
result.images[0].save(target)
