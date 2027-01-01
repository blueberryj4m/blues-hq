import sys, math
from PIL import Image, ImageDraw, ImageFont
def heart(d, cx, cy, s, fill):
    pts = []
    for i in range(361):
        t = math.radians(i)
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2*t) - 2 * math.cos(3*t) - math.cos(4*t)
        pts.append((cx + x * s, cy - y * s))
    d.polygon(pts, fill=fill)
def icon(size, out, pad=0.0, rounded=False):
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    esp, gold, cream, blue = (42, 30, 25, 255), (200, 169, 126, 255), (239, 230, 218, 255), (92, 156, 214, 255)
    if rounded: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * .22), fill=esp)
    else: d.rectangle([0, 0, S, S], fill=esp)
    inner = S * (1 - 2 * pad)
    o = S * pad
    r = inner * 0.40
    d.ellipse([S/2 - r, S/2 - r, S/2 + r, S/2 + r], outline=gold, width=max(2, int(inner * .018)))
    f = ImageFont.truetype('/tmp/fonts/cg.ttf', int(inner * .52)); f.set_variation_by_axes([700])
    d.text((S / 2, S / 2 - inner * .03), 'B', font=f, fill=cream, anchor='mm')
    heart(d, S / 2 + inner * .21, S / 2 + inner * .19, inner * .0042, blue)
    im = im.resize((size, size), Image.LANCZOS)
    if not rounded:
        bg = Image.new('RGB', (size, size), esp[:3]); bg.paste(im, (0, 0), im); im = bg
    im.save(out)
icon(192, 'icons/icon-192.png', pad=.06)
icon(512, 'icons/icon-512.png', pad=.06)
icon(512, 'icons/icon-maskable-512.png', pad=.14)
icon(180, 'icons/apple-touch-icon.png', pad=.06)
icon(64, 'icons/favicon-64.png', pad=0.0, rounded=True)
