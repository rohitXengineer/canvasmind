"""Render five seconds from a still and a sequence of AnimateDiff frames."""
import subprocess
import re
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from PIL import Image, ImageOps


def render(images, data, target, encoder):
    size = 720
    src = ImageOps.fit(Image.open(data["image"]).convert("RGB"), (size, size),
                       method=Image.Resampling.LANCZOS)
    base = np.asarray(src, dtype=np.float32)
    keys = np.stack([np.asarray(i.convert("RGB")) for i in images]).astype(np.float32)
    keys = gaussian_filter1d(keys, 1.15, axis=0)
    # Retain source detail and apply only the evolving component of the model output.
    keys -= keys.mean(axis=0)
    lake = bool(re.search(r'\b(lake|ripples|pond)\b', data["text"], re.I))
    y, x = np.indices((size, size), dtype=np.float32) / size - .5
    # Ray intersection with the water plane below the horizon.
    depth = 1 / np.maximum(y, .035)
    strength = np.clip((y - .045) * 10, 0, 1)
    waves = [(x * depth * a + depth * b, speed) for a,b,speed in
             [(4, 6, 2.8), (-6, 13, 4.1), (9, 19, 5.7)]] if lake else []
    args = [encoder, "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", "720x720", "-framerate", "24", "-i", "pipe:0", "-an",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", target]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
        for i in range(120):
            if i % 24 == 0:
                print(f"Rendering motion · {i//24+1} of 5 seconds", flush=True)
            t = i / 119
            ease = t*t*(3-2*t)
            # Inverse perspective projection for a gentle camera yaw.
            angle = .038 * (ease - .5)
            c, s = np.cos(angle), np.sin(angle)
            u = x * (.947 - .038 * ease)
            v = y * (.947 - .038 * ease)
            sx = (u*c+s)/(c-u*s)
            sy = v/(c-u*s)
            if lake:
                slope = sum(np.sin(phase + speed*i/24) for phase,speed in waves)
                sy += .0028 * strength * slope
            p = t * (len(keys)-1)
            j = min(int(p), len(keys)-2)
            residual = keys[j] + (p-j)*(keys[j+1]-keys[j])
            tex = base + .38 * np.stack([np.asarray(Image.fromarray(ch).resize(
                (size,size), Image.Resampling.BILINEAR)) for ch in residual.transpose(2,0,1)],axis=2)
            coords = np.stack([sy+.5,sx+.5]).astype(np.float32)*(size-1)
            frame = np.stack([map_coordinates(ch, coords, order=1, mode='reflect')
                              for ch in tex.transpose(2,0,1)],axis=2)
            if lake:
                frame += (strength * slope * 3)[:,:,None]
            proc.stdin.write(frame.clip(0,255).astype('uint8').tobytes())
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError('MP4 encoding failed')
