#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
ART.mkdir(parents=True, exist_ok=True)

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
CLEAR = (0, 0, 0, 0)


def make_icon() -> Image.Image:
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

    # Prototype badge
    d.rounded_rectangle([42, 414, 470, 478], radius=18, fill="#1d1404", outline="#ffb300", width=5)
    label = "PROTOTYPE v0.2.0"
    font = ImageFont.truetype(FONT, 34)
    box = d.textbbox((0, 0), label, font=font)
    tw = box[2] - box[0]
    th = box[3] - box[1]
    d.text(((512 - tw) / 2 - box[0], 446 - th / 2 - box[1]), label, font=font, fill="#ffd54f")
    return img


def pixel_text(text: str, size: int, scale: int, color, shadow=(20, 26, 34, 255)):
    font = ImageFont.truetype(FONT, size)
    box = font.getbbox(text)
    w = box[2] - box[0] + 3
    h = box[3] - box[1] + 3

    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((1 - box[0], 1 - box[1]), text, font=font, fill=255)
    mask = mask.point(lambda v: 255 if v >= 110 else 0)

    low = Image.new("RGBA", (w + 1, h + 1), CLEAR)
    shadow_mask = Image.new("L", (w + 1, h + 1), 0)
    shadow_mask.paste(mask, (1, 1))
    low.paste(shadow, (0, 0), shadow_mask)
    low.paste(color, (0, 0), mask)
    return low.resize(((w + 1) * scale, (h + 1) * scale), Image.NEAREST)


def draw_thumbnail(icon: Image.Image) -> Image.Image:
    width, height = 720, 340
    image = Image.new("RGBA", (width, height), (11, 24, 43, 255))
    draw = ImageDraw.Draw(image)

    draw.rectangle((0, 0, width - 1, height - 1), outline=(40, 62, 90, 255), width=4)
    draw.rectangle((10, 10, width - 11, height - 11), outline=(22, 40, 64, 255), width=2)

    # Subtle zone rings in background
    for r, color in ((300, (18, 42, 70, 255)), (230, (22, 54, 86, 255)), (160, (28, 68, 102, 255))):
        draw.ellipse((60 - r, 170 - r, 60 + r, 170 + r), outline=color, width=3)

    big = icon.resize((256, 256), Image.NEAREST)
    shadow = Image.new("RGBA", (width, height), CLEAR)
    mask = big.split()[3].point(lambda v: 110 if v else 0)
    shadow.paste((5, 10, 18, 255), (52, 52), mask)
    image.alpha_composite(shadow)
    image.alpha_composite(big, (44, 44))

    white = (240, 244, 248, 255)
    cyan = (126, 214, 236, 255)
    orange = (255, 193, 7, 255)
    muted = (166, 196, 222, 255)
    dim = (120, 152, 180, 255)

    image.alpha_composite(pixel_text("BATTLE", 16, 3, white), (338, 52))
    image.alpha_composite(pixel_text("ROYALE", 16, 3, white), (338, 100))
    image.alpha_composite(pixel_text("CREATION KIT", 9, 2, cyan), (340, 158))
    image.alpha_composite(pixel_text("PROTOTYPE v0.2.0", 9, 2, orange), (340, 190))
    image.alpha_composite(pixel_text("DROP / SHRINK / SURVIVE", 7, 2, muted), (340, 232))
    image.alpha_composite(pixel_text("MINECRAFT BEDROCK ADDON", 7, 2, dim), (340, 270))
    return image


def main() -> None:
    img = make_icon()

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

    img.resize((1024, 1024), Image.NEAREST).save(ART / "pack_icon_1024.png")
    img.resize((512, 512), Image.NEAREST).save(ART / "pack_icon_512.png")
    for kind in ("BP", "RP"):
        img.resize((128, 128), Image.NEAREST).save(ROOT / "packs" / kind / "pack_icon.png")
    draw_thumbnail(img).convert("RGB").save(ART / "mcpedl_thumbnail_720x340.png")
    print("generated battle-royale icon and thumbnail")


if __name__ == "__main__":
    main()
