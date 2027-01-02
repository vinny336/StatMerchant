"""Render public search previews from the site's own answerImage implementation."""
import base64
import hashlib
import html
import io
import json
import re
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "share"
HOST = "https://statmerchant.net"
EXAMPLE = "Lowest mid range FG%"


def local_only(route):
    url = urlsplit(route.request.url)
    path = (ROOT / unquote(url.path).lstrip("/")).resolve()
    if path == ROOT:
        path = ROOT / "index.html"
    if url.hostname != "statmerchant.net" or not path.is_relative_to(ROOT) or not path.is_file():
        return route.fulfill(status=404, body="")
    route.fulfill(path=path)


def publish(query, title, headline, data):
    folder = OUT / re.sub("[^a-z0-9]+", "-", query.lower()).strip("-")
    folder.mkdir(exist_ok=True)
    buffer = io.BytesIO()
    with Image.open(io.BytesIO(base64.b64decode(data))) as image:
        image.convert("RGB").save(buffer, "JPEG", quality=91, subsampling=0, optimize=True)
    jpg = buffer.getvalue()
    version = hashlib.sha256(jpg).hexdigest()[:12]
    base = f"{HOST}/share/{folder.name}/"
    card = f"{base}card.jpg?v={version}"
    title = html.escape(title)
    description = html.escape(headline or query)
    target = "/?q=" + quote(query, safe="")
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{title} | Stat Merchant</title>
<meta name="description" content="{description}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Stat Merchant">
<meta property="og:url" content="{base}?v={version}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{card}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="675">
<meta property="og:image:alt" content="{description}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
<meta name="twitter:image" content="{card}">
<style>body{{background:#141210;color:#f4efe8;margin:4vh auto;max-width:960px;font:18px system-ui}}img{{display:block;width:100%;margin-bottom:1em}}a{{color:#f0b676}}</style>
</head><body>
<a href="{target}"><img src="{card}" alt="{description}">Open {title} on Stat Merchant</a>
<script>
const q = new URLSearchParams(location.search).get('q');
location.replace(q ? '/?q=' + encodeURIComponent(q) : '{target}');
</script></body></html>
"""
    (folder / "card.jpg").write_bytes(jpg)
    (folder / "index.html").write_text(page, encoding="utf-8")
    return {"path": folder.name, "version": version}


def build(page):
    page.route("**/*", local_only)
    page.goto(HOST + "/")
    page.wait_for_selector("#ask-home input")
    page.evaluate("document.fonts.ready.then(() => true)")
    queries = page.evaluate("""() => {
      const stats = Object.values(D.S).flatMap(s => ['highest ' + s.n, 'lowest ' + s.n]);
      return [...EX, 'LeBron vs Curry', 'most points per game', 'most assists per game',
        'most rebounds per game', 'Tatum and White with or without', 'Draymond Green career in Warriors',
        ...stats];
    }""")
    catalog = {}
    for query in [EXAMPLE, *queries]:
        result = page.evaluate("""async q => {
          const a = await ask(q);
          if (!a.ok || !a.title || a.go) return null;
          window.previewAnswer = a;
          return [previewKey(a), a.title, a.headline];
        }""", query)
        if not result or result[0] in catalog:
            continue
        key, title, headline = result
        data = page.evaluate("""async () => {
          const blob = await answerImage(window.previewAnswer);
          const reader = new FileReader();
          return new Promise((resolve, reject) => {
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        }""")
        catalog[key] = publish(query, title, headline, data)
        if query == EXAMPLE:
            print(title, headline, flush=True)
    if not catalog or len({v["path"] for v in catalog.values()}) != len(catalog):
        raise ValueError("Missing or duplicate preview paths")
    (OUT / "catalog.json").write_text(json.dumps(list(catalog.items()), separators=(",", ":")), encoding="utf-8")
    print(f"Built {len(catalog)} previews")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        build(browser.new_page(color_scheme="dark"))
        browser.close()
