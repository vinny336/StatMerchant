"""Link-preview images (1200x630) for player and team pages: the season line drawn as a card, so a shared link shows the numbers.
Text only, in the site's own fonts and the team's colours. Used by build_pages.py; if Pillow is missing the pages keep the site-wide image."""
import os, unicodedata
try:
    from PIL import Image, ImageDraw, ImageFont
    OK = True
except Exception:
    OK = False
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 1200, 630
BG, TILE, INK, SOFT, MUTE, HOT, GOLD = '#0e0c0b', '#191512', '#f6efe4', '#cfc6b8', '#8f8577', '#ff6a1f', '#ffb81c'
_F = {}
def font(kind, size):
    k = (kind, size)
    if k not in _F: _F[k] = ImageFont.truetype(f'{HERE}/fonts/{kind}.ttf', size)
    return _F[k]
_LOGO = None
def logo():
    global _LOGO
    if _LOGO is None:
        try: _LOGO = Image.open(os.path.join(HERE, '..', 'favicon.png')).convert('RGBA').resize((46, 46), Image.LANCZOS)
        except Exception: _LOGO = False
    return _LOGO
def rgb(h):
    h = (h or '#2146b8').lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def lum(h): r, g, b = rgb(h); return (.299 * r + .587 * g + .114 * b) / 255
def tint(c1, c2):
    """the team colour that reads on a near-black card"""
    best = max((c1, c2), key=lum)
    if lum(best) < .42:
        r, g, b = rgb(best); k = .55; return '#%02x%02x%02x' % tuple(int(v + (255 - v) * k) for v in (r, g, b))
    return best
def ink_on(c): return '#111111' if lum(c) > .6 else '#ffffff'
def fit(d, text, kind, size, maxw, lo=30):
    while size > lo and d.textlength(text, font=font(kind, size)) > maxw: size -= 2
    return font(kind, size)
def caps(d, xy, text, size, fill, anchor='ls', track=2.2):
    f = font('wide', size); x, y = xy; text = text.upper(); w = sum(d.textlength(ch, font=f) + track for ch in text) - track
    if anchor[0] == 'r': x -= w
    elif anchor[0] == 'm': x -= w / 2
    for ch in text: d.text((x, y), ch, font=f, fill=fill, anchor='ls'); x += d.textlength(ch, font=f) + track
def frame(kicker):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im); lg = logo(); x = 48
    if lg: im.paste(lg, (x, 34), lg); x += 58
    f = font('cond', 34); d.text((x, 70), 'STAT', font=f, fill=INK, anchor='ls'); d.text((x + d.textlength('STAT', font=f), 70), 'MERCHANT', font=f, fill=HOT, anchor='ls')
    return im, d
def shade(c, k=.45):
    r, g, b = rgb(c); return '#%02x%02x%02x' % tuple(int(v * k) for v in (r, g, b))
def panel(im, d, c1, c2, big, l1, l2, kicker, photo=None, mark=None):
    """the team-colour panel. photo and mark are optional pictures handed in by refresh/card_photos.py (see its note);
    with none, the panel is the abbreviation in type, as before"""
    PX = 840; d.rectangle((PX, 0, W, H), fill=c1); d.rectangle((PX, 0, PX + 8, H), fill=c2 if c2.lower() != c1.lower() else ink_on(c1)); ink = ink_on(c1); cx = PX + (W - PX) / 2 + 4
    caps(d, (PX - 40, 66), kicker, 14, MUTE, 'rs')
    if photo is None:
        if mark is not None:
            m = mark.convert('RGBA'); m.thumbnail((230, 230), Image.LANCZOS); im.paste(m, (int(cx - m.width / 2), int(215 - m.height / 2)), m)
        else: d.text((cx, 300), big, font=fit(d, big, 'cond', 190, W - PX - 70, 90), fill=ink, anchor='ms')
        if l1: caps(d, (cx, 372), l1, 19 if len(l1) <= 15 else 15, ink, 'ms', 2.2 if len(l1) <= 15 else 1.6)
        if l2: d.text((cx, 412), l2, font=font('text', 23), fill=ink, anchor='ms')
        caps(d, (cx, H - 44), 'statmerchant.net', 15, ink, 'ms', 3); return
    # with a photo: mark or abbreviation up top, the picture standing on a dark band that carries the two lines
    BAND = 104; top = 28
    if mark is not None:
        m = mark.convert('RGBA'); m.thumbnail((120, 120), Image.LANCZOS); im.paste(m, (int(cx - m.width / 2), top), m); top += m.height + 6
    else:
        d.text((cx, top + 84), big, font=fit(d, big, 'cond', 100, W - PX - 90, 60), fill=ink, anchor='ms'); top += 96
    ph = photo.convert('RGBA'); room_w, room_h = W - PX - 8, H - BAND - top; k = min(1.5 * room_w / ph.width, room_h / ph.height); ph = ph.resize((max(1, int(ph.width * k)), max(1, int(ph.height * k))), Image.LANCZOS)
    if ph.width > room_w: x0 = (ph.width - room_w) // 2; ph = ph.crop((x0, 0, x0 + room_w, ph.height))  # a wide headshot is trimmed at the sides, never squeezed
    im.paste(ph, (int(PX + 8 + (room_w - ph.width) / 2), H - BAND - ph.height), ph)
    d.rectangle((PX + 8, H - BAND, W, H), fill=shade(c1)); 
    if l1: caps(d, (cx, H - BAND + 44), l1, 17 if len(l1) <= 17 else 14, '#ffffff', 'ms', 2 if len(l1) <= 17 else 1.4)
    if l2: d.text((cx, H - BAND + 80), l2, font=font('text', 21), fill='#ffffff', anchor='ms')
def tiles(d, y, items, x0=48, x1=800, h=150):
    n = len(items); gap = 14; w = (x1 - x0 - gap * (n - 1)) / n
    for i, (lab, v, note) in enumerate(items):
        x = x0 + i * (w + gap); d.rectangle((x, y, x + w, y + h), fill=TILE); d.rectangle((x, y, x + w, y + 4), fill=HOT)
        caps(d, (x + 18, y + 38), lab, 15, SOFT); d.text((x + 16, y + 108), v, font=fit(d, v, 'cond', 74, w - 30, 40), fill=GOLD, anchor='ls')
        if note: d.text((x + 18, y + 134), note, font=font('text', 17), fill=MUTE, anchor='ls')
def strip(d, y, items, x0=48, x1=800):
    n = len(items); w = (x1 - x0) / n
    for i, (lab, v) in enumerate(items):
        x = x0 + i * w; caps(d, (x, y), lab, 13, MUTE); d.text((x, y + 44), v, font=font('cond', 38), fill=INK, anchor='ls')
def save(im, path, rich=False):
    os.makedirs(os.path.dirname(path), exist_ok=True); (im.quantize(colors=160, method=Image.MEDIANCUT) if rich else im.quantize(colors=56, method=Image.MEDIANCUT, dither=Image.NONE)).save(path, optimize=True)
def player_card(path, name, team_name, c1, c2, ab, kicker, hero, small, l1, l2, photo=None, mark=None):
    """hero: three (label, value, note); small: up to six (label, value)"""
    if not OK: return False
    im, d = frame(kicker); panel(im, d, c1, c2, ab, l1, l2, kicker, photo, mark)
    if photo is not None: caps(d, (50, H - 34), 'statmerchant.net', 14, MUTE, 'ls', 3)
    caps(d, (50, 138), team_name, 17, tint(c1, c2)); nm = name.upper(); f = fit(d, nm, 'cond', 96, 750, 52)
    d.text((48, 228), nm, font=f, fill=INK, anchor='ls'); tiles(d, 270, hero); strip(d, 478, small); save(im, path, photo is not None or mark is not None); return True
def team_card(path, name, c1, c2, ab, kicker, hero, small, l1, l2, mark=None):
    if not OK: return False
    im, d = frame(kicker); panel(im, d, c1, c2, ab, l1, l2, kicker, None, mark)
    caps(d, (50, 138), 'Team stats', 17, tint(c1, c2)); nm = name.upper(); f = fit(d, nm, 'cond', 96, 750, 48)
    d.text((48, 228), nm, font=f, fill=INK, anchor='ls'); tiles(d, 270, hero); strip(d, 478, small); save(im, path, mark is not None); return True
