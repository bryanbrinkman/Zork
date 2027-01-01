# Prepares ambientCG (CC0) scans for the game: grades the colour maps, resizes, and writes WebP.
# Usage: python3 -I tests/prep_textures.py <dir with one extracted folder per asset> <out dir>
import sys, glob, os
from PIL import Image, ImageEnhance, ImageStat
src, out = sys.argv[1], sys.argv[2]
# name: (asset, size, saturation, gain, tint, neutralise)
SETS = {
  'siding':  ('WoodSiding009', 1024, 0.18, 1.02, (1.0, 1.0, 0.985), False),
  'floor':   ('WoodFloor065B', 1024, 0.6, 0.72, (1.0, 0.95, 0.88), False),
  'plaster': ('Plaster007', 1024, 0.8, 0.95, (1.0, 0.97, 0.9), False),
  'brick':   ('Bricks097', 1024, 0.95, 0.9, (1, 1, 1), False),
  'rock':    ('Rock035', 1024, 0.5, 2.3, (1.05, 1.0, 0.93), False),
  'boards':  ('Planks039', 1024, 0.3, 0.8, (1.0, 0.99, 0.96), False),
  'forest':  ('Ground078', 1024, 0.55, 1.0, (1, 1, 1), True),
  'path':    ('Ground103', 1024, 0.6, 1.0, (1, 1, 1), True),
  'shingles':('WoodSiding013', 1024, 0.8, 0.72, (1, 1, 1), False),
  'darkwood':('Wood027', 768, 0.85, 0.8, (1, 1, 1), False),      # rotated so the grain runs up the texture
  'beam':    ('Wood060', 768, 0.6, 0.55, (1.0, 0.95, 0.9), False),
}
ROTATE = {'darkwood'}
def find(asset, kind):
    f = glob.glob(os.path.join(src, asset, f'*_{kind}.jpg')); return f[0] if f else None
total = 0
for name, (asset, size, sat, gain, tint, neutral) in SETS.items():
    c = Image.open(find(asset, 'Color')).convert('RGB').resize((size, size), Image.LANCZOS)
    c = ImageEnhance.Color(c).enhance(sat)
    if neutral:   # keep the detail, drop the overall colour: the terrain supplies that
        m = ImageStat.Stat(c).mean; r, g, b = c.split(); c = Image.merge('RGB', [ch.point(lambda v, k=128.0 / max(1, mm): min(255, v * k)) for ch, mm in zip((r, g, b), m)])
    r, g, b = c.split(); c = Image.merge('RGB', [ch.point(lambda v, k=gain * t: min(255, v * k)) for ch, t in zip((r, g, b), tint)])
    n = Image.open(find(asset, 'NormalGL')).convert('RGB').resize((size, size), Image.LANCZOS)
    if name in ROTATE:   # quarter turn; the normal map's x/y components turn with it
        c = c.rotate(90); n = n.rotate(90); nr, ng, nb = n.split(); n = Image.merge('RGB', (ng.point(lambda v: 255 - v), nr, nb))
    rf = find(asset, 'Roughness'); ro = Image.open(rf).convert('L').resize((512, 512), Image.LANCZOS) if rf else Image.new('L', (8, 8), 230)
    if name in ROTATE: ro = ro.rotate(90)
    for suffix, im, q in (('c', c, 80), ('n', n, 82), ('r', ro, 70)):
        p = os.path.join(out, f'{name}_{suffix}.webp'); im.save(p, 'WEBP', quality=q, method=6); total += os.path.getsize(p)
    print(f'{name:8s} <- {asset}')
print(f'total {total / 1e6:.2f} MB')
