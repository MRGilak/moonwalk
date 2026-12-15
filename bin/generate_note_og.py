#!/usr/bin/env python3
"""Generate a 1200x630 social-preview (Open Graph) image for every note.

Usage:  python bin/generate_note_og.py          (requires Pillow)

Writes assets/og/notes/<slug>.png, where <slug> is the note's path inside
_notes/ without ".md", lower-cased, with every run of non [a-z0-9] characters
turned into "-". _plugins/note_og_image.rb uses the same rule to point each
note's `image` (used by jekyll-seo-tag for og:image / twitter:image) at its
picture, but only when the file exists, so local builds without the images
still work. The images are generated in CI (see .github/workflows) and are
git-ignored.
"""

import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
NOTES = ROOT / "_notes"
OUT = ROOT / "assets" / "og" / "notes"
W, H = 1200, 630

# Same folder colours as the notes graph.
ACCENT = {
    "Control": (124, 155, 255),
    "Computer Science": (52, 195, 176),
    "Robotics": (245, 160, 90),
    "Electronics": (207, 134, 224),
}
DEFAULT_ACCENT = (145, 167, 255)

FONT_CANDIDATES = {
    "bold": [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ],
    "regular": [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ],
}


def font(kind, size):
    for path in FONT_CANDIDATES[kind]:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def slug_for(md_path: Path) -> str:
    rel = md_path.relative_to(NOTES).with_suffix("").as_posix().lower()
    return re.sub(r"[^a-z0-9]+", "-", rel).strip("-")


def title_for(text: str, fallback: str) -> str:
    m = re.search(r"^---\s*\n(.*?)\n---\s*\n", text, re.S)
    if m:
        t = re.search(r"^title:\s*(?:\"([^\"]+)\"|'([^']+)'|(.+))", m.group(1), re.M)
        if t:
            return (t.group(1) or t.group(2) or t.group(3)).strip()
    return fallback


def wrap(draw, text, fnt, width, max_lines):
    words, lines, line = text.split(), [], ""
    for w in words:
        trial = (line + " " + w).strip()
        if draw.textlength(trial, font=fnt) <= width:
            line = trial
        else:
            if line:
                lines.append(line)
            line = w
    if line:
        lines.append(line)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        while lines[-1] and draw.textlength(lines[-1] + "…", font=fnt) > width:
            lines[-1] = lines[-1][:-1]
        lines[-1] = lines[-1].rstrip() + "…"
    return lines


def background(accent):
    """Dark base with a soft accent glow from the top-right corner.
    Computed on a small grid and upscaled, so it is fast and smooth."""
    sw, sh = 120, 63
    small = Image.new("RGB", (sw, sh))
    px = small.load()
    for y in range(sh):
        for x in range(sw):
            d = ((x - sw) ** 2 + (y + 8) ** 2) ** 0.5
            k = max(0.0, 1 - d / 90) ** 2 * 0.35
            px[x, y] = (
                int(17 + (accent[0] - 17) * k),
                int(21 + (accent[1] - 21) * k),
                int(30 + (accent[2] - 30) * k),
            )
    return small.resize((W, H), Image.BICUBIC)


def render(md_path: Path, out_path: Path):
    text = md_path.read_text(encoding="utf-8")
    title = title_for(text, md_path.stem)
    parts = md_path.relative_to(NOTES).parts[:-1]
    folder = parts[0] if parts else "Notes"
    accent = ACCENT.get(folder, DEFAULT_ACCENT)

    img = background(accent)
    d = ImageDraw.Draw(img)

    # accent bar
    d.rounded_rectangle([64, 72, 72, H - 72], radius=4, fill=accent)

    crumb = " › ".join(parts) if parts else "Notes"
    d.text((104, 84), crumb.upper(), font=font("bold", 26), fill=accent)

    tfont = font("bold", 68)
    lines = wrap(d, title, tfont, W - 104 - 80, 3)
    y = 150
    for ln in lines:
        d.text((104, y), ln, font=tfont, fill=(241, 245, 249))
        y += 84

    d.text((104, H - 120), "Mohammadreza Gilak · Notes", font=font("regular", 30), fill=(203, 213, 225))
    d.text((104, H - 80), "mgilak.ir", font=font("bold", 26), fill=(145, 167, 255))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, optimize=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    count = 0
    for md in sorted(NOTES.rglob("*.md")):
        render(md, OUT / f"{slug_for(md)}.png")
        count += 1
    print(f"wrote {count} images to {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
