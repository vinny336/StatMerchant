# Refreshing the data

`build.txt` is the Python script (save it as `build.py`) that makes every file in `data/`.

1. `pip install pandas pyarrow`
2. `mkdir -p raw out && python3 build.py raw out --fetch`
3. Publish these files over the same names in `data/`: `core.json`, `extras.json`, `big.json`, `history.json`, `logs-2027.json`, `shots-2027.json`. Past seasons do not change.

The source (sportsdataverse hoopR, on raw.githubusercontent.com) rebuilds overnight during the season.

Seasons before 1996-97 come from Basketball-Reference data in public collections, all fetched by the same command: season totals from sumitrodatta/bball-reference-datasets, box scores (playoffs and big games) from royan963/nba-site-remade, and a second set of playoff totals from TallData/NBA-Stats, used only to fill a stat the box scores lack when both agree on games and points. Next season, change `CUR` in the script.

After `build.py`, run `python refresh/build_honors.py raw data` and publish `data/honors.json` as well. It holds All-Star and All-NBA selections, Hall of Fame flags, heights, birth dates, PER and win shares from the open Basketball-Reference collections (sumitrodatta/bball-reference-datasets). `build.py` now also needs the possessions file, which `--fetch` downloads.

`build.py` also writes `data/wowy.json` (with-or-without-you numbers for pairs of teammates). Publish it with the other data files.

`build.py` also writes `data/clutch-cur.json` (this season's clutch lines) and uses `refresh/build_clutch.py`; `data/clutch.json` holds past seasons and only changes when `build_clutch.py` is run by hand after a season ends. `build_contracts.py` writes `data/contracts.json` (this season's salaries, from ESPN, at most every 5 days). Publish `clutch.json`, `clutch-cur.json` and `contracts.json` with the other data files when they exist.

For the Claude copy: save `refresh/build_clutch.txt` as `build_clutch.py` in the same folder as `build.py` before running it (build.py imports it). Do not run `build_contracts.py` here; instead download https://raw.githubusercontent.com/vinny336/StatMerchant/main/data/contracts.json and publish it as `data/contracts.json`. Never change `data/clutch.json`.

`data/finals.json` holds every player's line in each NBA Finals since 1997. It only changes once a year: after the Finals end, run `python refresh/build_finals.py data` (the Claude copy: save `refresh/build_finals.txt` as `build_finals.py`). Never change it during the season.

`data/gw.json` holds game-winning shots for past seasons and `build.py` writes `data/gw-cur.json` for this season using `refresh/build_gw.py` (the Claude copy: save `refresh/build_gw.txt` as `build_gw.py` next to `build.py`). `clutch.json` and `clutch-cur.json` now also carry team clutch records. Publish `gw-cur.json` with the other data files; never change `gw.json` during the season.
