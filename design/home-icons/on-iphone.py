# Puts the twelve Home Screen icons onto John's own Home Screen screenshot (sent November 27th 2026),
# in the bottom three rows, with each tool's short name as the iPhone would show it.
# Run: python3 design/home-icons/on-iphone.py <screenshot.png>
import sys, os
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__))
base = Image.open(sys.argv[1]).convert('RGB'); px = base.load()
order = [('baish','baish.net'),('backtimer','Backtimer'),('clockmaker','Clockmaker'),('flowcharter','Flowcharter'),
         ('hindcaster','Hindcaster'),('lightreader','Lightreader'),('nightreader','Nightreader'),('rainfaller','Rainfaller'),
         ('refueller','Refueller'),('riverwatcher','Riverwatcher'),('roadteller','Roadteller'),('trainchecker','Trainchecker')]
cols = [89, 361, 634, 907]; rows = [1154, 1450, 1746]; size = 187
f = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf', 34)
ink = (20, 38, 77)
im = base.copy(); d = ImageDraw.Draw(im)
for y in range(1115, 1995):           # clear the three rows (icons, badges, names) to the wallpaper
    d.line([(0, y), (base.width - 1, y)], fill=px[base.width - 6, y])
mask = Image.new('L', (size * 4, size * 4), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=42 * 4, fill=255)
mask = mask.resize((size, size), Image.LANCZOS)
for i, (k, name) in enumerate(order):
    x, y = cols[i % 4], rows[i // 4]
    ic = Image.open(os.path.join(here, 'png', k + '.png')).convert('RGB').resize((size, size), Image.LANCZOS)
    im.paste(ic, (x, y), mask)
    b = f.getbbox(name); cx = x + size / 2
    d.text((cx - (b[2] - b[0]) / 2 - b[0], y + 209 - b[1]), name, font=f, fill=ink)
im.save(os.path.join(here, 'on-iphone.png'))
