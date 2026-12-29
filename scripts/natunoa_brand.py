#!/usr/bin/env python3
"""Shared NATUNOA Studio brand mark for addon pack icons.

The mark is a small cat-face seal with the studio's navy/cream/gold/cyan palette.
Call apply_brand_file() on already-generated pack icons, or overlay_brand() on a
PIL image before saving.
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw

NAVY = (20, 41, 74, 255)
CREAM = (255, 248, 233, 255)
GOLD = (246, 183, 60, 255)
GOLD_HI = (255, 224, 130, 255)
CYAN = (32, 170, 232, 255)
INK = (10, 20, 38, 255)

# The badge is authored on a 16x16 pixel grid so it stays crisp when scaled
# with NEAREST alongside pixel-art icons.
GRID = 16


def make_badge(grid: int = GRID) -> Image.Image:
    img = Image.new("RGBA", (grid, grid), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Dark outline, gold rim, navy interior.
    d.ellipse((0, 0, grid - 1, grid - 1), fill=INK)
    d.ellipse((1, 1, grid - 2, grid - 2), fill=GOLD)
    d.ellipse((2, 2, grid - 3, grid - 3), fill=NAVY)

    # Cyan orbit swoosh fragments behind the cat.
    for x, y in (
        (3, 5),
        (2, 6),
        (2, 7),
        (2, 8),
        (3, 9),
        (3, 4),
        (4, 4),
        (4, 11),
        (5, 12),
        (6, 12),
        (7, 12),
        (8, 12),
        (9, 12),
        (10, 11),
        (11, 10),
    ):
        if 0 <= x < grid and 0 <= y < grid:
            img.putpixel((x, y), CYAN)

    # Cat ears + head silhouette.
    d.polygon([(3, 6), (4, 3), (6, 5)], fill=CREAM)
    d.polygon([(4, 5), (4, 3), (5, 5)], fill=CREAM)
    d.polygon([(9, 5), (11, 3), (12, 6)], fill=CREAM)
    d.ellipse((3, 5, 12, 12), fill=CREAM)
    d.rectangle((3, 8, 12, 10), fill=CREAM)

    # Crescent-like navy eyes.
    for ex in (5, 9):
        d.rectangle((ex, 8, ex + 1, 9), fill=NAVY)
        d.point((ex + 1, 8), fill=CREAM)

    # Gold four-point star at the upper right.
    sx, sy = 12, 2
    for x, y, c in (
        (sx, sy, GOLD_HI),
        (sx - 1, sy, GOLD),
        (sx + 1, sy, GOLD),
        (sx, sy - 1, GOLD),
        (sx, sy + 1, GOLD),
        (sx - 2, sy, GOLD),
        (sx + 2, sy, GOLD),
        (sx, sy - 2, GOLD),
        (sx, sy + 2, GOLD),
        (sx - 1, sy - 1, GOLD),
        (sx + 1, sy - 1, GOLD),
        (sx - 1, sy + 1, GOLD),
        (sx + 1, sy + 1, CREAM),
    ):
        if 0 <= x < grid and 0 <= y < grid:
            img.putpixel((x, y), c)
    return img


_BADGE = make_badge(GRID)


def overlay_brand(icon: Image.Image) -> Image.Image:
    """Return a copy of a square icon with the NATUNOA mark at bottom-right."""
    src = icon.convert("RGBA")
    size = min(src.width, src.height)
    # 112px badge on a 512px icon, scaled to crisp multiples of the 16px grid.
    scale = max(1, round((size * 112 / 512) / GRID))
    badge_px = GRID * scale
    margin = max(1, round(size * 14 / 512))
    badge = _BADGE.resize((badge_px, badge_px), Image.NEAREST)
    out = src.copy()
    x = src.width - badge_px - margin
    y = src.height - badge_px - margin
    out.alpha_composite(badge, (max(0, x), max(0, y)))
    return out


def apply_brand_file(path: str | Path) -> None:
    file = Path(path)
    if not file.exists():
        return
    img = Image.open(file)
    branded = overlay_brand(img)
    branded.save(file, format="PNG")


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("usage: natunoa_brand.py <pack_icon.png> [more icons...]")
        return 1
    for arg in argv[1:]:
        apply_brand_file(arg)
        print(f"branded: {arg}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
