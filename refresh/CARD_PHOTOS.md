# Pictures on the link-preview cards

`build_pages.py` draws a 1200x630 preview image for every player and team page (`player/<slug>/card.png`,
`team/<slug>/card.png`) with `build_cards.py`. By default the right-hand panel is the team abbreviation in type.

To put pictures on them, add **`refresh/card_photos.py`** with either or both of:

```python
def photo(player_id: int):      # a PIL.Image of the player, or None
def logo(team_abbreviation: str):  # a PIL.Image of the team mark (e.g. "OKC"), or None
```

- Transparent backgrounds (RGBA) look best. The player picture stands on the panel's bottom band; a wide headshot is
  scaled to the panel height and trimmed at the sides. The logo goes at the top of the panel (120px box).
- Return `None` for anyone without a picture: that card is drawn in type as before.
- Anything the module raises is caught and logged; the build never stops because of a picture.
- This runs every hour in `.github/workflows/update.yml` for about 500 players, so keep pictures in a cache folder and
  only fetch what is missing. Add any extra `pip install` to the workflow's install line.
- Leave `build_cards.py`, `build_pages.py`, `data/` and the rest of `refresh/` as they are.
