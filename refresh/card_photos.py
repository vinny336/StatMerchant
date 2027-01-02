"""Transparent link-preview art from the same sources as js/ui.js."""

from functools import lru_cache
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".card-cache" / "2026-27"
# The NBA returns a successful response with this generic silhouette for some IDs.
SILHOUETTE = "b3ebe78bfd1cecb8880e51e6a48c9093c5cfb7065f981826d12fb4c01a1b0965"


def _decode(data):
    if sha256(data).hexdigest() == SILHOUETTE:
        return None
    with Image.open(BytesIO(data), formats=["PNG"]) as image:
        return image.convert("RGBA")


def photo(player_id):
    """Read a cached portrait, fetching only missing or damaged files."""
    if type(player_id) is not int or not 0 < player_id < 9000000:
        return None
    path = CACHE / f"{player_id}.png"
    try:
        image = _decode(path.read_bytes())
        if image is not None:
            return image
    except (OSError, ValueError):
        pass

    url = f"https://cdn.nba.com/headshots/nba/latest/260x190/{player_id}.png"
    if player_id == 1643022:  # Jaden Akins, as on the player page
        url = "https://a.espncdn.com/i/headshots/nba/players/full/4683730.png"
    try:
        with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=5) as response:
            data = response.read(2_000_000)
        image = _decode(data)
    except HTTPError as error:
        if error.code != 404:
            print(f"Portrait {player_id}: HTTP {error.code}")
        return None
    except (OSError, ValueError) as error:
        print(f"Portrait {player_id}: {error}")
        return None
    if image is not None:
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        except OSError as error:
            print(f"Cannot cache portrait {player_id}: {error}")
    return image


@lru_cache(maxsize=32)
def logo(team_abbreviation):
    """Rasterize each local NBA team mark once per build, preserving alpha."""
    if not isinstance(team_abbreviation, str) or len(team_abbreviation) != 3 or not team_abbreviation.isalpha():
        return None
    path = ROOT / "assets" / "team-logos" / f"{team_abbreviation.upper()}.svg"
    if not path.is_file():
        return None
    from resvg_py import svg_to_bytes

    return _decode(svg_to_bytes(svg_path=str(path), width=480, skip_system_fonts=True))
