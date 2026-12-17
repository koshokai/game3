"""Crop painterly textures (not keyed) from the Met originals: python3 -I tools/textures.py ORIG_DIR"""
import sys
from PIL import Image, ImageOps
Image.MAX_IMAGE_PIXELS = None
O = sys.argv[1]
def crop(src, box, out, size=None, rot=0, q=86):
    im = Image.open(f"{O}/{src}.jpg").convert("RGB"); W, H = im.size
    c = im.crop((int(box[0]*W), int(box[1]*H), int(box[2]*W), int(box[3]*H)))
    if rot: c = c.rotate(rot, expand=True)
    if size: c.thumbnail((size, size), Image.LANCZOS)
    c.save(f"assets/tex/{out}", quality=q); print(out, c.size)
import os; os.makedirs("assets/tex", exist_ok=True)
crop("735202", (.47, .135, .935, .865), "window-bamboo.jpg", 1100)   # Tawaraya-school bamboo screen, view outside
crop("36051", (.20, .04, .66, .22), "silk.jpg", 1200)                # aged paper of a Chinese hanging scroll
crop("57205", (.56, .08, .96, .42), "gold.jpg", 700)                 # Zeshin, lacquer on gold paper
crop("54766", (.03, .08, .17, .62), "slip.jpg", 900, rot=90)         # surimono paper
crop("54165", (.09, .36, .25, .58), "inkfill.jpg", 500)              # printed black ink
# a plain strip of Korin's cedar, mirrored into a tileable plank
im = Image.open(f"{O}/53421.jpg").convert("RGB"); W, H = im.size
strip = im.crop((int(.664*W), int(.58*H), int(.689*W), int(.68*H)))
row = Image.new("RGB", (strip.width*6, strip.height))
for k in range(6):
    row.paste(strip if k % 2 == 0 else ImageOps.mirror(strip), (k*strip.width, 0))
row = row.resize((row.width//2*2, row.height)); row.thumbnail((1024, 1024), Image.LANCZOS)
row.save("assets/tex/cedar-tile.jpg", quality=86); print("cedar-tile.jpg", row.size)
