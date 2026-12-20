#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
ART.mkdir(parents=True, exist_ok=True)

img = Image.new("RGBA", (512, 512), "#0d1b33")
d = ImageDraw.Draw(img)
d.rounded_rectangle([16, 16, 495, 495], radius=44, fill="#13284a", outline="#4dd0e1", width=7)

# Sky circle / safe zone ring
d.ellipse([104, 104, 408, 408], fill="#0b3b66", outline="#e0f7ff", width=16)
d.ellipse([140, 140, 372, 372], outline="#4dd0e1", width=5)

# Parachute canopy
d.pieslice([176, 134, 336, 294], 180, 360, fill="#ffd54f", outline="#fff3c4", width=4)
d.line([(176, 214), (256, 244), (336, 214)], fill="#ffb300", width=4)
for x in (192, 224, 256, 288, 320):
    d.line([(x, 214), (256, 300)], fill="#fff8e1", width=2)

# Player silhouette under parachute
d.ellipse([242, 296, 270, 324], fill="#f5fbff")
d.rounded_rectangle([238, 324, 274, 374], radius=8, fill="#4dd0e1")
d.line([(256, 374), (242, 408)], fill="#f5fbff", width=8)
d.line([(256, 374), (270, 408)], fill="#f5fbff", width=8)

# Small shrink arrows around safe zone
for angle_box in [(72, 238, 108, 274), (404, 238, 440, 274)]:
    d.rectangle(angle_box, fill="#ff8a65")

TEX = ROOT / "packs" / "RP" / "textures" / "blocks"
TEX.mkdir(parents=True, exist_ok=True)
tex = Image.new("RGBA", (16, 16), "#10233f")
td = ImageDraw.Draw(tex)
td.rectangle([0, 0, 15, 15], outline="#061323")
td.rectangle([1, 1, 14, 14], outline="#4dd0e1")
td.ellipse([2, 2, 13, 13], outline="#8eeaff")
td.ellipse([5, 5, 10, 10], fill="#ffd54f", outline="#fff3c4")
td.line([(8, 2), (8, 13)], fill="#e0f7ff")
td.line([(2, 8), (13, 8)], fill="#e0f7ff")
td.point((8, 8), fill="#ffffff")
tex.save(TEX / "battle_royale_base_block.png")

spawn_tex = Image.new("RGBA", (16, 16), "#0d2b1f")
sd = ImageDraw.Draw(spawn_tex)
sd.rectangle([0, 0, 15, 15], outline="#04150d")
sd.rectangle([1, 1, 14, 14], outline="#66ff9e")
sd.rectangle([3, 3, 12, 12], outline="#b9ffd4")
sd.polygon([(8, 2), (12, 8), (4, 8)], fill="#ffd54f", outline="#fff3c4")
sd.rectangle([6, 8, 10, 12], fill="#fff8e1")
sd.line([(2, 13), (13, 13)], fill="#66ff9e")
spawn_tex.save(TEX / "battle_royale_spawn_block.png")

icon = ART / "pack_icon_512.png"
img.save(icon)
for kind in ("BP", "RP"):
    img.save(ROOT / "packs" / kind / "pack_icon.png")
print("generated battle-royale icon")
