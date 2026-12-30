"""Exercise the renderer with saved neural keyframes, without downloading models."""
from PIL import Image
import subprocess
from cinema import render
raw = subprocess.check_output(['ffmpeg','-v','error','-i','demo/Alpine-Lake.mp4',
                               '-f','rawvideo','-pix_fmt','rgb24','pipe:1'])
n = 320*320*3
images = [Image.frombytes('RGB',(320,320),raw[i:i+n]) for i in range(0,len(raw),n)]
assert len(images) == 12
render(images,dict(image='example.png',text='Alpine lake ripples'),'demo/Alpine-Drift.mp4','ffmpeg')
