from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw


SCALE = 5
GRID = 30
SIZE = GRID * SCALE


def hx(value: str) -> tuple[int, int, int, int]:
    value = value.lstrip("#")
    if len(value) == 6:
        value += "FF"
    return tuple(int(value[i : i + 2], 16) for i in range(0, 8, 2))  # type: ignore[return-value]


PALETTE = {
    "outline": hx("#1F2430"),
    "eye": hx("#2D3340"),
    "mouth": hx("#A35A4C"),
    "paper": hx("#F4F0E8"),
    "paper_line": hx("#B8AEA1"),
    "screen": hx("#5CC8FF"),
    "glass": hx("#A9E3FFCC"),
    "metal": hx("#AAB4C4"),
    "gold": hx("#F2C14E"),
    "silver": hx("#D8DFEA"),
    "skin_light": hx("#F5C8A8"),
    "skin_medium": hx("#D99A73"),
    "skin_dark": hx("#8E5D48"),
    "blush": hx("#E6A294"),
    "white": hx("#FFFFFF"),
}


ROLE_CONFIGS = {
    "pixel-developer": {
        "bg": "#D7E6FF",
        "accent": "#4C87FF",
        "skin": "skin_medium",
        "hair": "#2A2F45",
        "shirt": "#1F3C88",
        "jacket": "#4E5D94",
        "item": "laptop",
        "extras": ["hood", "headset"],
    },
    "pixel-designer": {
        "bg": "#FFE2EC",
        "accent": "#F768A1",
        "skin": "skin_light",
        "hair": "#5A3D96",
        "shirt": "#3F8EFC",
        "jacket": "#FF8FA3",
        "item": "tablet",
        "extras": ["glasses", "hairclip"],
    },
    "pixel-marketer": {
        "bg": "#FFF0CF",
        "accent": "#FF9F1C",
        "skin": "skin_medium",
        "hair": "#7A3E1D",
        "shirt": "#FFE4B8",
        "jacket": "#E96D2F",
        "item": "megaphone",
        "extras": ["badge"],
    },
    "pixel-writer": {
        "bg": "#F3E6D3",
        "accent": "#9C6644",
        "skin": "skin_light",
        "hair": "#6B4F3A",
        "shirt": "#F7F3EC",
        "jacket": "#8B6A4E",
        "item": "notebook",
        "extras": ["pen"],
    },
    "pixel-analyst": {
        "bg": "#E0F0FF",
        "accent": "#3D7EA6",
        "skin": "skin_medium",
        "hair": "#2F4858",
        "shirt": "#EAF4FF",
        "jacket": "#4F6D8A",
        "item": "chart",
        "extras": ["glasses"],
    },
    "pixel-support": {
        "bg": "#DFF7E6",
        "accent": "#2FBF71",
        "skin": "skin_light",
        "hair": "#465362",
        "shirt": "#C7F5DA",
        "jacket": "#35A36F",
        "item": "bubble",
        "extras": ["headset", "badge"],
    },
    "pixel-ops": {
        "bg": "#E8EDF2",
        "accent": "#5C677D",
        "skin": "skin_dark",
        "hair": "#1D1F27",
        "shirt": "#D8DEE9",
        "jacket": "#5D6B82",
        "item": "clipboard",
        "extras": ["badge", "radio"],
    },
    "pixel-finance": {
        "bg": "#E7F2E7",
        "accent": "#4F8A5B",
        "skin": "skin_medium",
        "hair": "#2E2A2B",
        "shirt": "#F7F8F2",
        "jacket": "#4A5D4F",
        "item": "calculator",
        "extras": ["tie"],
    },
    "pixel-legal": {
        "bg": "#E9E6F7",
        "accent": "#6C63A8",
        "skin": "skin_dark",
        "hair": "#28213B",
        "shirt": "#F3F0FF",
        "jacket": "#3E355C",
        "item": "document",
        "extras": ["pin"],
    },
    "pixel-hr": {
        "bg": "#FFE8E8",
        "accent": "#E06C78",
        "skin": "skin_light",
        "hair": "#704C61",
        "shirt": "#FFF4F5",
        "jacket": "#D97887",
        "item": "folder",
        "extras": ["badge"],
    },
    "pixel-product": {
        "bg": "#FFF1D6",
        "accent": "#D79B2E",
        "skin": "skin_medium",
        "hair": "#45322E",
        "shirt": "#FFF5E9",
        "jacket": "#C98F2B",
        "item": "roadmap",
        "extras": ["sticky"],
    },
    "pixel-translator": {
        "bg": "#E4F1FF",
        "accent": "#4B88C7",
        "skin": "skin_light",
        "hair": "#3A4258",
        "shirt": "#F4FBFF",
        "jacket": "#5F9BD1",
        "item": "translate",
        "extras": ["headphones", "scarf"],
    },
    "pixel-researcher": {
        "bg": "#EEF7FF",
        "accent": "#5B8BD0",
        "skin": "skin_dark",
        "hair": "#35424F",
        "shirt": "#E8F2FF",
        "jacket": "#F6FAFF",
        "item": "magnifier",
        "extras": ["lab"],
    },
    "pixel-sales": {
        "bg": "#FFE7D6",
        "accent": "#F07C32",
        "skin": "skin_medium",
        "hair": "#3F2A23",
        "shirt": "#FFF4EC",
        "jacket": "#D8682D",
        "item": "card",
        "extras": ["tie", "spark"],
    },
    "pixel-teacher": {
        "bg": "#F6F1D8",
        "accent": "#B89932",
        "skin": "skin_light",
        "hair": "#5F5141",
        "shirt": "#FFFCEE",
        "jacket": "#A78747",
        "item": "book",
        "extras": ["pointer"],
    },
    "pixel-general": {
        "bg": "#E9EEF5",
        "accent": "#6F8AA7",
        "skin": "skin_medium",
        "hair": "#425466",
        "shirt": "#F6F9FC",
        "jacket": "#6B7F95",
        "item": "spark",
        "extras": ["badge"],
    },
}


def rect(draw: ImageDraw.ImageDraw, x1: int, y1: int, x2: int, y2: int, fill: tuple[int, int, int, int]) -> None:
    draw.rectangle((x1, y1, x2, y2), fill=fill)


def line(draw: ImageDraw.ImageDraw, points: list[tuple[int, int]], fill: tuple[int, int, int, int]) -> None:
    for x, y in points:
        draw.point((x, y), fill=fill)


def render_background(draw: ImageDraw.ImageDraw, bg: tuple[int, int, int, int], accent: tuple[int, int, int, int]) -> None:
    rect(draw, 1, 1, 28, 28, bg)
    rect(draw, 1, 1, 28, 2, accent)
    rect(draw, 1, 27, 28, 28, accent)
    rect(draw, 1, 1, 2, 28, accent)
    rect(draw, 27, 1, 28, 28, accent)
    rect(draw, 3, 22, 26, 26, hx("#FFFFFF20"))


def render_head(draw: ImageDraw.ImageDraw, cfg: dict[str, str]) -> None:
    skin = PALETTE[cfg["skin"]]
    hair = hx(cfg["hair"])
    outline = PALETTE["outline"]
    blush = PALETTE["blush"]

    rect(draw, 10, 7, 19, 8, hair)
    rect(draw, 9, 8, 20, 10, hair)
    rect(draw, 8, 10, 21, 17, skin)
    rect(draw, 9, 9, 20, 10, hair)
    rect(draw, 8, 10, 8, 16, hair)
    rect(draw, 21, 10, 21, 16, hair)
    rect(draw, 10, 17, 19, 17, skin)
    rect(draw, 11, 13, 11, 13, PALETTE["eye"])
    rect(draw, 18, 13, 18, 13, PALETTE["eye"])
    rect(draw, 12, 15, 12, 15, blush)
    rect(draw, 17, 15, 17, 15, blush)
    rect(draw, 14, 16, 15, 16, PALETTE["mouth"])
    rect(draw, 8, 18, 11, 19, skin)
    rect(draw, 18, 18, 21, 19, skin)
    rect(draw, 13, 18, 16, 19, skin)
    rect(draw, 13, 20, 16, 21, skin)
    rect(draw, 12, 22, 17, 22, outline)


def render_body(draw: ImageDraw.ImageDraw, cfg: dict[str, str]) -> None:
    shirt = hx(cfg["shirt"])
    jacket = hx(cfg["jacket"])
    accent = hx(cfg["accent"])
    outline = PALETTE["outline"]

    rect(draw, 10, 20, 19, 22, shirt)
    rect(draw, 8, 22, 21, 27, jacket)
    rect(draw, 12, 22, 17, 27, shirt)
    rect(draw, 7, 23, 8, 26, jacket)
    rect(draw, 21, 23, 22, 26, jacket)
    rect(draw, 12, 22, 12, 27, accent)
    rect(draw, 17, 22, 17, 27, accent)
    rect(draw, 13, 24, 16, 27, shirt)
    rect(draw, 9, 27, 20, 27, outline)


def render_extras(draw: ImageDraw.ImageDraw, role: str, cfg: dict[str, str]) -> None:
    accent = hx(cfg["accent"])
    metal = PALETTE["metal"]
    gold = PALETTE["gold"]
    outline = PALETTE["outline"]
    glass = PALETTE["glass"]

    extras = set(cfg["extras"])
    if "hood" in extras:
        rect(draw, 7, 20, 9, 25, accent)
        rect(draw, 20, 20, 22, 25, accent)
    if "headset" in extras:
        rect(draw, 7, 11, 7, 16, metal)
        rect(draw, 22, 11, 22, 16, metal)
        rect(draw, 8, 9, 21, 9, metal)
        rect(draw, 21, 15, 23, 15, metal)
    if "headphones" in extras:
        rect(draw, 7, 10, 8, 16, metal)
        rect(draw, 21, 10, 22, 16, metal)
        rect(draw, 9, 8, 20, 8, metal)
    if "glasses" in extras:
        rect(draw, 10, 12, 12, 14, glass)
        rect(draw, 17, 12, 19, 14, glass)
        rect(draw, 13, 13, 16, 13, outline)
    if "hairclip" in extras:
        rect(draw, 17, 10, 19, 11, accent)
        rect(draw, 18, 9, 18, 12, PALETTE["gold"])
    if "badge" in extras:
        rect(draw, 18, 23, 19, 24, gold)
    if "radio" in extras:
        rect(draw, 6, 23, 7, 25, outline)
        rect(draw, 6, 22, 6, 22, metal)
    if "pen" in extras:
        rect(draw, 21, 22, 21, 26, accent)
        rect(draw, 21, 21, 21, 21, outline)
    if "tie" in extras:
        rect(draw, 14, 21, 15, 21, accent)
        rect(draw, 14, 22, 15, 26, accent)
        rect(draw, 14, 26, 15, 27, PALETTE["gold"])
    if "pin" in extras:
        rect(draw, 18, 22, 19, 23, gold)
    if "sticky" in extras:
        rect(draw, 8, 20, 10, 21, PALETTE["gold"])
    if "scarf" in extras:
        rect(draw, 11, 21, 18, 22, accent)
        rect(draw, 11, 22, 12, 26, accent)
    if "lab" in extras:
        rect(draw, 8, 22, 21, 27, PALETTE["white"])
        rect(draw, 13, 22, 16, 27, hx("#DDEAFB"))
    if "spark" in extras:
        line(draw, [(20, 10), (19, 11), (20, 12), (21, 11)], gold)
    if "pointer" in extras:
        rect(draw, 22, 20, 22, 26, hx("#6E5136"))
        rect(draw, 21, 20, 23, 20, PALETTE["paper"])

    if role == "pixel-marketer":
        rect(draw, 19, 10, 20, 11, gold)


def render_item(draw: ImageDraw.ImageDraw, item: str, cfg: dict[str, str]) -> None:
    accent = hx(cfg["accent"])
    outline = PALETTE["outline"]
    paper = PALETTE["paper"]
    line_color = PALETTE["paper_line"]
    screen = PALETTE["screen"]
    metal = PALETTE["metal"]
    gold = PALETTE["gold"]
    white = PALETTE["white"]

    if item == "laptop":
        rect(draw, 4, 21, 11, 25, screen)
        rect(draw, 4, 21, 11, 21, outline)
        rect(draw, 3, 25, 12, 26, metal)
    elif item == "tablet":
        rect(draw, 3, 20, 9, 25, screen)
        rect(draw, 3, 20, 9, 20, outline)
        line(draw, [(5, 22), (6, 23), (7, 22)], accent)
    elif item == "megaphone":
        rect(draw, 3, 22, 7, 24, accent)
        rect(draw, 7, 21, 9, 25, hx("#FFD6A5"))
        rect(draw, 4, 24, 5, 26, outline)
    elif item == "notebook":
        rect(draw, 3, 20, 8, 26, paper)
        rect(draw, 4, 21, 4, 25, accent)
        rect(draw, 5, 21, 7, 21, line_color)
        rect(draw, 5, 23, 7, 23, line_color)
    elif item == "chart":
        rect(draw, 3, 20, 9, 26, paper)
        rect(draw, 4, 24, 4, 25, accent)
        rect(draw, 6, 22, 6, 25, accent)
        rect(draw, 8, 21, 8, 25, accent)
    elif item == "bubble":
        rect(draw, 3, 20, 9, 24, white)
        rect(draw, 5, 24, 6, 25, white)
        rect(draw, 4, 21, 8, 21, accent)
        rect(draw, 4, 22, 7, 22, accent)
    elif item == "clipboard":
        rect(draw, 3, 20, 8, 26, paper)
        rect(draw, 4, 19, 7, 20, gold)
        rect(draw, 4, 22, 7, 22, line_color)
        rect(draw, 4, 24, 7, 24, line_color)
    elif item == "calculator":
        rect(draw, 3, 20, 8, 26, outline)
        rect(draw, 4, 21, 7, 22, screen)
        for x in (4, 6):
            for y in (24, 25):
                rect(draw, x, y, x, y, metal)
                rect(draw, x + 1, y, x + 1, y, metal)
    elif item == "document":
        rect(draw, 3, 20, 8, 26, paper)
        rect(draw, 7, 20, 8, 21, hx("#E1D8CA"))
        rect(draw, 4, 22, 7, 22, line_color)
        rect(draw, 4, 24, 7, 24, line_color)
    elif item == "folder":
        rect(draw, 3, 21, 9, 25, accent)
        rect(draw, 4, 20, 6, 21, hx("#FFD3DA"))
    elif item == "roadmap":
        rect(draw, 3, 20, 9, 26, paper)
        rect(draw, 4, 22, 8, 22, accent)
        rect(draw, 5, 24, 7, 24, gold)
        rect(draw, 6, 21, 6, 25, line_color)
    elif item == "translate":
        rect(draw, 3, 20, 9, 25, paper)
        rect(draw, 4, 21, 5, 22, accent)
        rect(draw, 7, 21, 8, 22, gold)
        rect(draw, 5, 24, 7, 24, line_color)
    elif item == "magnifier":
        rect(draw, 4, 21, 7, 24, white)
        rect(draw, 5, 22, 6, 23, screen)
        rect(draw, 7, 24, 9, 26, metal)
    elif item == "card":
        rect(draw, 3, 21, 9, 25, paper)
        rect(draw, 4, 22, 8, 22, accent)
        rect(draw, 4, 24, 6, 24, line_color)
    elif item == "book":
        rect(draw, 3, 21, 8, 26, accent)
        rect(draw, 5, 21, 5, 26, white)
    elif item == "spark":
        line(draw, [(6, 21), (5, 22), (6, 23), (7, 22)], gold)
        line(draw, [(9, 24), (8, 25), (9, 26), (10, 25)], accent)


def draw_avatar(role: str, cfg: dict[str, str], out_dir: Path) -> None:
    image = Image.new("RGBA", (GRID, GRID), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    render_background(draw, hx(cfg["bg"]), hx(cfg["accent"]))
    render_head(draw, cfg)
    render_body(draw, cfg)
    render_extras(draw, role, cfg)
    render_item(draw, cfg["item"], cfg)

    upscaled = image.resize((SIZE, SIZE), Image.Resampling.NEAREST)
    upscaled.save(out_dir / f"{role}.png")


def main() -> None:
    out_dir = Path("public/avatars")
    out_dir.mkdir(parents=True, exist_ok=True)

    for existing in out_dir.glob("pixel-*.png"):
        existing.unlink()

    for role, cfg in ROLE_CONFIGS.items():
        draw_avatar(role, cfg, out_dir)

    print(f"Generated {len(ROLE_CONFIGS)} avatars in {out_dir}")


if __name__ == "__main__":
    main()
