"""Generates the app icon, Android adaptive-icon foreground, and splash logo for Millenium
Speedometer. Pure Pillow — draws a speedometer gauge (green→amber→red arc, ticks, needle, hub)
on the app's dark palette. Re-run to regenerate:  python assets/make_icons.py
"""
from __future__ import annotations
import math
from PIL import Image, ImageDraw, ImageFont

BG = (6, 8, 15)          # #06080f app background
RING = (38, 50, 72)
TICK_MAJOR = (214, 224, 238)
TICK_MINOR = (120, 135, 155)
NEEDLE = (242, 247, 252)
HUB = (91, 180, 255)     # accent #5db4ff
GREEN = (55, 230, 160)
AMBER = (255, 184, 77)
RED = (255, 90, 90)

START, SWEEP = 135.0, 270.0  # gap at the bottom


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def arc_color(t: float):
    return lerp(GREEN, AMBER, t / 0.6) if t < 0.6 else lerp(AMBER, RED, (t - 0.6) / 0.4)


def draw_gauge(img: Image.Image, cx: float, cy: float, R: float, value: float = 0.78):
    d = ImageDraw.Draw(img)
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=RING, width=max(2, int(R * 0.025)))

    # coloured value arc (many segments → smooth gradient)
    ar, arc_w, segs = R * 0.80, max(3, int(R * 0.11)), 140
    for i in range(segs):
        t0 = i / segs
        a0 = START + t0 * SWEEP
        a1 = START + (i + 1) / segs * SWEEP + 0.8
        d.arc([cx - ar, cy - ar, cx + ar, cy + ar], a0, a1, fill=arc_color(t0), width=arc_w)

    # tick marks
    for i in range(28):
        t = i / 27
        ang = math.radians(START + t * SWEEP)
        major = (i % 3 == 0)
        r1 = R * 0.60
        r2 = R * (0.72 if major else 0.67)
        col = TICK_MAJOR if major else TICK_MINOR
        w = max(2, int(R * (0.020 if major else 0.010)))
        d.line([cx + math.cos(ang) * r1, cy + math.sin(ang) * r1,
                cx + math.cos(ang) * r2, cy + math.sin(ang) * r2], fill=col, width=w)

    # needle (tapered polygon + short tail)
    ang = math.radians(START + value * SWEEP)
    perp = ang + math.pi / 2
    bw = R * 0.055
    nx, ny = cx + math.cos(ang) * R * 0.70, cy + math.sin(ang) * R * 0.70
    tx, ty = cx - math.cos(ang) * R * 0.18, cy - math.sin(ang) * R * 0.18
    d.polygon([
        (nx, ny),
        (cx + math.cos(perp) * bw, cy + math.sin(perp) * bw),
        (tx, ty),
        (cx - math.cos(perp) * bw, cy - math.sin(perp) * bw),
    ], fill=NEEDLE)

    # hub
    hub = R * 0.13
    d.ellipse([cx - hub, cy - hub, cx + hub, cy + hub], fill=HUB)
    d.ellipse([cx - hub * 0.42, cy - hub * 0.42, cx + hub * 0.42, cy + hub * 0.42], fill=BG)


def _font(size: int):
    for path in ('/System/Library/Fonts/Supplemental/Arial Bold.ttf',
                 '/System/Library/Fonts/Helvetica.ttc',
                 '/System/Library/Fonts/Supplemental/Arial.ttf'):
        try:
            return ImageFont.truetype(path, size)
        except Exception:
            continue
    return None


def _save_supersampled(im: Image.Image, size: int, path: str, flatten: bool):
    out = im.resize((size, size), Image.LANCZOS)
    (out.convert('RGB') if flatten else out).save(path)
    print('wrote', path, f'{size}x{size}')


def main():
    S, SIZE = 4, 1024
    big = SIZE * S

    # 1) app icon — full dark background
    icon = Image.new('RGBA', (big, big), BG + (255,))
    draw_gauge(icon, big / 2, big / 2, big * 0.40)
    _save_supersampled(icon, SIZE, 'assets/icon.png', flatten=True)

    # 2) Android adaptive foreground — transparent, content inside the safe centre (~60% dia)
    adaptive = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    draw_gauge(adaptive, big / 2, big / 2, big * 0.30)
    _save_supersampled(adaptive, SIZE, 'assets/adaptive-icon.png', flatten=False)

    # 3) splash logo — gauge + wordmark on transparent (config fills the background colour)
    splash = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    draw_gauge(splash, big / 2, big * 0.40, big * 0.26)
    d = ImageDraw.Draw(splash)
    f1, f2 = _font(int(big * 0.058)), _font(int(big * 0.040))
    if f1 and f2:
        for text, font, yc, col in (('MILLENIUM', f1, 0.74, (231, 238, 247)),
                                    ('SPEEDOMETER', f2, 0.80, (91, 180, 255))):
            tb = d.textbbox((0, 0), text, font=font)
            d.text(((big - (tb[2] - tb[0])) / 2, big * yc), text, font=font, fill=col)
    _save_supersampled(splash, SIZE, 'assets/splash.png', flatten=False)


if __name__ == '__main__':
    main()
