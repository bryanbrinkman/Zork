# Compare consecutive frames written by tests/flicker.mjs. Usage: python3 tests/flicker_diff.py shots/flicker
import sys, glob, os
from PIL import Image, ImageChops
d = sys.argv[1] if len(sys.argv) > 1 else 'shots/flicker'
names = sorted({os.path.basename(p).rsplit('-', 1)[0] for p in glob.glob(d + '/*-0.png')})
for n in names:
    fr = [Image.open(f'{d}/{n}-{i}.png').convert('L') for i in range(3)]
    worst = 0; mean = 0
    for a, b in zip(fr, fr[1:]):
        diff = ImageChops.difference(a, b); h = diff.histogram(); tot = sum(h)
        mean = max(mean, sum(i * c for i, c in enumerate(h)) / tot)
        worst = max(worst, sum(h[48:]) / tot * 100)
    print(f'{n:10s} mean change {mean:5.2f}/255   pixels changing by >48: {worst:5.2f}%')
