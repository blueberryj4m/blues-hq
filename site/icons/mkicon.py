# Blue's HQ app icons: Blue's plague doctor in a gold ring on espresso (Blue, 31 Dec: "yes pls do that", the plague doctor as the home screen icon).
# Run from site/: python3 icons/mkicon.py <plague doctor picture, 512 x 512>. The old "B" icon maker is in git history.
import sys
from PIL import Image, ImageDraw, ImageChops
src = Image.open(sys.argv[1]).convert('RGB')
esp, gold = (42, 30, 25), (200, 169, 126)
def icon(size, out, frac):
    S = size * 4
    im = Image.new('RGB', (S, S), esp); d = ImageDraw.Draw(im)
    D = int(S * frac); o = (S - D) // 2; ring = max(4, int(S * .014))
    d.ellipse([o - ring * 2, o - ring * 2, o + D + ring * 2, o + D + ring * 2], outline=gold, width=ring)
    pic = src.resize((D, D), Image.LANCZOS)
    m = Image.new('L', (D, D), 0); ImageDraw.Draw(m).ellipse([0, 0, D - 1, D - 1], fill=255)
    im.paste(pic, (o, o), m)
    im.resize((size, size), Image.LANCZOS).save(out, optimize=True)
icon(192, 'icons/icon-192.png', .84)
icon(512, 'icons/icon-512.png', .84)
icon(180, 'icons/apple-touch-icon.png', .84)
icon(64, 'icons/favicon-64.png', .88)
icon(512, 'icons/icon-maskable-512.png', .70)  # stays inside the round safe area when phones crop it
