"""Cut painted elements out of museum scans: the local paper colour is estimated,
alpha follows ink density, and paper becomes transparent.

python3 -I tools/cutout.py SRC.jpg OUT.webp --box x0 y0 x1 y1 [--max 600] [--solid]
       [--exclude x0 y0 x1 y1 ...] [--lo 0.06 --hi 0.30] [--blur 2]
Box and exclusions are fractions of the source image.
"""
import argparse
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

Image.MAX_IMAGE_PIXELS = None


def norm_conv(img, w, sigma, ref):
    num = np.stack([ndi.gaussian_filter(img[..., c] * w, sigma) for c in range(3)], -1)
    den = ndi.gaussian_filter(w, sigma)[..., None]
    eps = 0.02  # far from any paper, fall back to the global paper colour
    return (num + ref * eps) / (den + eps)


def estimate_paper(rgb, thr):
    """Local paper colour: normalized convolution over pixels that look like paper."""
    small = rgb[::4, ::4]
    lum = small.mean(-1)
    # paper is the lighter, low-variance surface; start from the brightest third
    ref = np.median(small[lum > np.percentile(lum, 60)], axis=0)
    paper = np.broadcast_to(ref, small.shape).copy()
    for it in range(3):
        d = np.sqrt(((small - paper) ** 2).sum(-1))
        w = (d < thr * (1.6 - it * 0.25)).astype(np.float32)
        # ink is darker than paper: exclude pixels much darker than the estimate
        w *= (small.mean(-1) > paper.mean(-1) - thr).astype(np.float32)
        paper = norm_conv(small, w, max(small.shape) / 14, ref)
    big = np.stack([np.array(Image.fromarray((paper[..., c] * 255).clip(0, 255).astype(np.uint8)).resize(
        (rgb.shape[1], rgb.shape[0]), Image.BILINEAR)) / 255.0 for c in range(3)], -1)
    return big


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("out")
    ap.add_argument("--box", nargs=4, type=float, default=[0, 0, 1, 1])
    ap.add_argument("--exclude", nargs=4, type=float, action="append", default=[])
    ap.add_argument("--max", type=int, default=600)
    ap.add_argument("--solid", action="store_true", help="fill the inside of the object")
    ap.add_argument("--lo", type=float, default=0.05)
    ap.add_argument("--hi", type=float, default=0.28)
    ap.add_argument("--thr", type=float, default=0.10)
    ap.add_argument("--keep", type=float, default=0.0, help="drop specks smaller than this fraction")
    ap.add_argument("--paper", nargs=3, type=float, help="fixed paper colour 0-255 (photographed objects)")
    ap.add_argument("--close", type=int, default=6)
    ap.add_argument("--hull", action="store_true", help="fill the convex hull of the object")
    ap.add_argument("--gain", type=float, default=1.0, help="multiply alpha (faint ink on dark silk)")
    ap.add_argument("--largest", action="store_true", help="keep only the largest connected piece")
    a = ap.parse_args()

    im = Image.open(a.src).convert("RGB")
    W, H = im.size
    x0, y0, x1, y1 = a.box
    crop = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    s = min(1.0, (a.max * 1.6) / max(crop.size))
    crop = crop.resize((int(crop.width * s), int(crop.height * s)), Image.LANCZOS)
    rgb = np.asarray(crop).astype(np.float32) / 255.0
    h, w = rgb.shape[:2]

    paper = np.broadcast_to(np.array(a.paper) / 255.0, rgb.shape).astype(np.float32) if a.paper else estimate_paper(rgb, a.thr)
    diff = rgb - paper
    # perceptual-ish distance: darkening counts fully, chroma shift counts too
    dark = np.clip(paper.mean(-1) - rgb.mean(-1), 0, 1)
    chroma = np.sqrt(((diff - diff.mean(-1, keepdims=True)) ** 2).sum(-1))
    d = np.maximum(dark * 1.15, chroma * 1.4)
    alpha = np.clip((d - a.lo) / (a.hi - a.lo), 0, 1)
    alpha = np.clip(ndi.gaussian_filter(alpha, 0.6) * a.gain, 0, 1)

    for ex in a.exclude:
        ex0, ey0, ex1, ey1 = [(v - o) / (e - o) for v, o, e in zip(ex, [x0, y0, x0, y0], [x1, y1, x1, y1])]
        alpha[int(max(0, ey0) * h):int(min(1, ey1) * h), int(max(0, ex0) * w):int(min(1, ex1) * w)] = 0

    mask = alpha > 0.35
    if a.largest or a.solid:
        lab, n = ndi.label(ndi.binary_closing(mask, iterations=3))
        if n:
            sizes = ndi.sum(np.ones_like(alpha), lab, range(1, n + 1))
            if a.largest:
                keep = lab == (1 + int(np.argmax(sizes)))
            else:
                keep = np.isin(lab, 1 + np.nonzero(sizes > sizes.max() * max(a.keep, 0.02))[0])
            alpha *= ndi.binary_dilation(keep, iterations=4)
            mask = keep
    if a.hull:
        from scipy.spatial import ConvexHull
        from PIL import ImageDraw
        ys, xs = np.nonzero(mask)
        pts = np.stack([xs, ys], 1)
        hull = pts[ConvexHull(pts).vertices]
        hm = Image.new("L", (w, h), 0)
        ImageDraw.Draw(hm).polygon([tuple(map(float, p)) for p in hull], fill=255)
        mask = np.asarray(hm) > 0
    if a.solid:
        filled = ndi.binary_fill_holes(ndi.binary_closing(np.pad(mask, a.close), iterations=a.close))[a.close:-a.close, a.close:-a.close]
        filled = ndi.binary_erosion(filled, iterations=1)
        soft = ndi.gaussian_filter(filled.astype(np.float32), 1.2)
        alpha = np.maximum(alpha, soft)

    # unmix: recover pigment colour where ink is thin
    am = np.clip(alpha, 0.2, 1)[..., None]
    pig = np.clip(paper + diff / am, 0, 1)
    solid_w = np.clip((alpha - 0.6) / 0.4, 0, 1)[..., None] if a.solid else 0
    col = pig * (1 - solid_w) + rgb * solid_w if a.solid else pig

    out = np.dstack([col, alpha]) * 255
    img = Image.fromarray(out.clip(0, 255).astype(np.uint8), "RGBA")
    bb = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if bb:
        pad = 6
        bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(w, bb[2] + pad), min(h, bb[3] + pad))
        img = img.crop(bb)
    img.thumbnail((a.max, a.max), Image.LANCZOS)
    img.save(a.out, quality=90, method=6)
    print(a.out, img.size)


if __name__ == "__main__":
    main()
