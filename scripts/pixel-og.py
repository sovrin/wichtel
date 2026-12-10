# Writes the link preview picture (og.png, 1200x630) from the pixel sprites: the Wichtel with a gift, a fir and the
# snowman on snowy ground, snow falling. No text: the title comes from the page's meta tags. Also writes the gift on
# its own (app/assets/images/gift.png, 13x13) for the loader, which the build inlines into the page.
# Run after pixel-wichtel.py and pixel-scene.py.
# Usage: python3 scripts/pixel-og.py public/images/pixel
import struct, zlib, sys, random

W, H = 1200, 630
BG, GROUND, EDGE, SNOW = (11, 25, 18), (24, 48, 35), (49, 84, 64), (238, 244, 240)
GIFT = [
    '...gg...gg...',
    '..gGGg.gGGg..',
    '...gGGgGGg...',
    'KKKKKKKKKKKKK',
    'KRRRRGGGRRRrK',
    'KrrrrGgGrrrrK',
    '.KRRRGGGRRrK.',
    '.KRRRGGGRRrK.',
    '.KGGGGGGGGgK.',
    '.KRRRGGGRRrK.',
    '.KRRRGGGRRrK.',
    '.KrrrGgGrrrK.',
    '.KKKKKKKKKKK.',
]
PAL = {'K': (26, 34, 28), 'R': (216, 50, 58), 'r': (150, 30, 38), 'G': (31, 154, 82), 'g': (18, 100, 54)}

def read(path):
    # only our own sprites: 8-bit RGBA, every row unfiltered (filter byte 0), one IDAT chunk
    data = open(path, 'rb').read()
    w, h = struct.unpack('>II', data[16:24])
    at = data.index(b'IDAT') + 4
    size = struct.unpack('>I', data[at - 8:at - 4])[0]
    raw = zlib.decompress(data[at:at + size])
    rows = []
    for y in range(h):
        line = raw[y * (w * 4 + 1):(y + 1) * (w * 4 + 1)]
        assert line[0] == 0, 'filtered PNG rows are not supported'
        rows.append([tuple(line[1 + x * 4:5 + x * 4]) for x in range(w)])
    return rows

canvas = [[BG] * W for _ in range(H)]

def rect(x, y, w, h, color):
    for yy in range(max(0, y), min(H, y + h)):
        canvas[yy][max(0, x):min(W, x + w)] = [color] * (min(W, x + w) - max(0, x))

def sprite(rows, x, bottom, scale):
    top = bottom - len(rows) * scale
    for sy, row in enumerate(rows):
        for sx, px in enumerate(row):
            if px[3]:
                rect(x + sx * scale, top + sy * scale, scale, scale, px[:3])

ground = 540
random.seed(24)
for _ in range(140):  # falling snow, in front of the sky only
    size = random.choice((8, 8, 16))
    shade = random.uniform(0.35, 0.9)
    color = tuple(round(b + (s - b) * shade) for b, s in zip(BG, SNOW))
    rect(random.randrange(0, W // 8) * 8, random.randrange(0, ground // 8) * 8, size, size, color)
rect(0, ground, W, H - ground, GROUND)
rect(0, ground, W, 8, EDGE)
for x in range(0, W, 8):  # a lumpy drift along the ground's edge
    rect(x, ground - 8 * random.choice((0, 1, 1, 2)), 8, 8 * 3, SNOW)

out = sys.argv[1]
gift = [[(*PAL[c], 255) if c in PAL else (0, 0, 0, 0) for c in row] for row in GIFT]
sprite(read(f'{out}/tree.png'), 60, ground + 8, 16)
sprite(read(f'{out}/wichtel.png'), 330, ground + 8, 16)
sprite(gift, 600, ground + 8, 16)
sprite(read(f'{out}/snowman.png'), 850, ground + 8, 16)
sprite(read(f'{out}/tree.png'), 1060, ground + 8, 10)

chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

def write(path, rows, w, h, color_type):
    raw = b''.join(b'\x00' + b''.join(bytes(px) for px in row) for row in rows)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, color_type, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

write(f'{out}/og.png', canvas, W, H, 2)
write('app/assets/images/gift.png', gift, 13, 13, 6)
print('ok')
