# Unu HQ's Home Screen icons (a plain shield with a U; the R5's own logo shows inside the app and as the browser icon).
# python3 icons/mkicon.py  (run from unu/site)
from PIL import Image, ImageDraw, ImageFont
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
def icon(size, out, pad=0.0, rounded=False):
    S = size * 4
    esp, gold, cream = (42, 30, 25, 255), (200, 169, 126, 255), (239, 230, 218, 255)
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if rounded: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * .22), fill=esp)
    else: d.rectangle([0, 0, S, S], fill=esp)
    inner = S * (1 - 2 * pad); cx = S / 2; top = S / 2 - inner * .36; w = inner * .30
    shield = [(cx - w, top), (cx + w, top), (cx + w, top + inner * .38), (cx, top + inner * .72), (cx - w, top + inner * .38)]
    d.polygon(shield, outline=gold, width=max(2, int(inner * .022)))
    f = ImageFont.truetype(FONT, int(inner * .34))
    d.text((cx, top + inner * .30), 'U', font=f, fill=cream, anchor='mm')
    im = im.resize((size, size), Image.LANCZOS)
    if not rounded:
        bg = Image.new('RGB', (size, size), esp[:3]); bg.paste(im, (0, 0), im); im = bg
    im.save(out)
icon(192, 'icons/icon-192.png', pad=.06)
icon(512, 'icons/icon-512.png', pad=.06)
icon(512, 'icons/icon-maskable-512.png', pad=.14)
icon(180, 'icons/apple-touch-icon.png', pad=.06)
icon(64, 'icons/favicon-64.png', pad=0.0, rounded=True)
