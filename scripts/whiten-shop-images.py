"""Remove backgrounds from public/shop images and composite onto white."""
from pathlib import Path

from PIL import Image
from rembg import remove

SRC = Path("public/shop")
EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def main():
    files = sorted(p for p in SRC.iterdir() if p.suffix.lower() in EXTS)
    print(f"Processing {len(files)} images…")
    for path in files:
        img = Image.open(path).convert("RGBA")
        cutout = remove(img)
        if not isinstance(cutout, Image.Image):
            cutout = Image.open(cutout).convert("RGBA")
        else:
            cutout = cutout.convert("RGBA")
        white = Image.new("RGBA", cutout.size, (255, 255, 255, 255))
        composed = Image.alpha_composite(white, cutout).convert("RGB")
        out = path.with_suffix(".jpg")
        composed.save(out, "JPEG", quality=90, optimize=True)
        if out != path and path.exists():
            path.unlink()
        print(f"  {out.name}")
    print("Done.")


if __name__ == "__main__":
    main()
