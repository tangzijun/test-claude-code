from __future__ import annotations

from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen


BASE_URL = "https://api.dicebear.com/9.x/open-peeps/png"
OUT_DIR = Path("public/avatars")

COMMON = {
    "size": 150,
    "backgroundType": "solid",
    "radius": 0,
    "scale": 96,
    "translateY": 6,
}


ROLE_CONFIGS = {
    "pixel-developer": {
        "seed": "enterprise-developer",
        "backgroundColor": "d7e6ff",
        "head": "short3",
        "headContrastColor": "2c1b18",
        "face": "serious",
        "accessories": "glasses",
        "accessoriesProbability": 100,
        "skinColor": "d08b5b",
        "clothingColor": "8fa7df",
    },
    "pixel-designer": {
        "seed": "enterprise-designer",
        "backgroundColor": "ffe3ef",
        "head": "longCurly",
        "headContrastColor": "724133",
        "face": "smileBig",
        "skinColor": "ffdbb4",
        "clothingColor": "e279c7",
    },
    "pixel-marketer": {
        "seed": "enterprise-marketer",
        "backgroundColor": "fff0cf",
        "head": "medium2",
        "headContrastColor": "b58143",
        "face": "explaining",
        "skinColor": "edb98a",
        "clothingColor": "ffcf77",
    },
    "pixel-writer": {
        "seed": "enterprise-writer",
        "backgroundColor": "f2e8dc",
        "head": "bun",
        "headContrastColor": "4a312c",
        "face": "calm",
        "accessories": "glasses2",
        "accessoriesProbability": 100,
        "skinColor": "ffdbb4",
        "clothingColor": "e78276",
    },
    "pixel-analyst": {
        "seed": "enterprise-analyst",
        "backgroundColor": "e1f0ff",
        "head": "short2",
        "headContrastColor": "2c1b18",
        "face": "driven",
        "accessories": "glasses4",
        "accessoriesProbability": 100,
        "skinColor": "ae5d29",
        "clothingColor": "9ddadb",
    },
    "pixel-support": {
        "seed": "enterprise-support",
        "backgroundColor": "def7e7",
        "head": "mediumStraight",
        "headContrastColor": "4a312c",
        "face": "smile",
        "accessories": "glasses3",
        "accessoriesProbability": 100,
        "skinColor": "edb98a",
        "clothingColor": "78e185",
    },
    "pixel-ops": {
        "seed": "enterprise-ops",
        "backgroundColor": "e6edf5",
        "head": "flatTop",
        "headContrastColor": "2c1b18",
        "face": "concerned",
        "skinColor": "694d3d",
        "clothingColor": "8fa7df",
    },
    "pixel-finance": {
        "seed": "enterprise-finance",
        "backgroundColor": "e6f3e7",
        "head": "pomp",
        "headContrastColor": "2c1b18",
        "face": "serious",
        "accessories": "glasses5",
        "accessoriesProbability": 100,
        "skinColor": "d08b5b",
        "clothingColor": "78e185",
    },
    "pixel-legal": {
        "seed": "enterprise-legal",
        "backgroundColor": "ece8ff",
        "head": "short5",
        "headContrastColor": "2c1b18",
        "face": "solemn",
        "skinColor": "694d3d",
        "clothingColor": "8fa7df",
    },
    "pixel-hr": {
        "seed": "enterprise-hr",
        "backgroundColor": "ffe7e7",
        "head": "mediumBangs2",
        "headContrastColor": "724133",
        "face": "smile",
        "skinColor": "ffdbb4",
        "clothingColor": "e78276",
    },
    "pixel-product": {
        "seed": "enterprise-product",
        "backgroundColor": "fff2d6",
        "head": "short4",
        "headContrastColor": "4a312c",
        "face": "explaining",
        "accessories": "glasses",
        "accessoriesProbability": 100,
        "skinColor": "d08b5b",
        "clothingColor": "fdea6b",
    },
    "pixel-translator": {
        "seed": "enterprise-translator",
        "backgroundColor": "e2f1ff",
        "head": "longBangs",
        "headContrastColor": "4a312c",
        "face": "awe",
        "accessories": "glasses2",
        "accessoriesProbability": 100,
        "skinColor": "edb98a",
        "clothingColor": "9ddadb",
    },
    "pixel-researcher": {
        "seed": "enterprise-researcher",
        "backgroundColor": "edf7ff",
        "head": "grayShort",
        "headContrastColor": "4a312c",
        "face": "driven",
        "accessories": "glasses4",
        "accessoriesProbability": 100,
        "skinColor": "694d3d",
        "clothingColor": "9ddadb",
    },
    "pixel-sales": {
        "seed": "enterprise-sales",
        "backgroundColor": "ffe8d6",
        "head": "mohawk2",
        "headContrastColor": "a55728",
        "face": "smileTeethGap",
        "skinColor": "ae5d29",
        "clothingColor": "ffcf77",
    },
    "pixel-teacher": {
        "seed": "enterprise-teacher",
        "backgroundColor": "f7f0d8",
        "head": "grayMedium",
        "headContrastColor": "724133",
        "face": "calm",
        "accessories": "glasses",
        "accessoriesProbability": 100,
        "skinColor": "ffdbb4",
        "clothingColor": "fdea6b",
    },
    "pixel-general": {
        "seed": "enterprise-general",
        "backgroundColor": "e9eef5",
        "head": "medium3",
        "headContrastColor": "4a312c",
        "face": "smile",
        "skinColor": "edb98a",
        "clothingColor": "8fa7df",
    },
}


def build_url(params: dict[str, str | int]) -> str:
    return f"{BASE_URL}?{urlencode(params)}"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for existing in OUT_DIR.glob("pixel-*.png"):
        existing.unlink()

    for filename, config in ROLE_CONFIGS.items():
        params = {**COMMON, **config}
        with urlopen(build_url(params)) as response:
            data = response.read()
        (OUT_DIR / f"{filename}.png").write_bytes(data)

    print(f"Generated {len(ROLE_CONFIGS)} Open Peeps avatars in {OUT_DIR}")


if __name__ == "__main__":
    main()
