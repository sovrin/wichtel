# Writes the footer's pixel scenery (hard pixels, binary alpha): a snowy fir (tree.png, 11x14), a little house
# with a lit window (house.png, 17x15), a snowman (snowman.png, 11x16), and the garland along the top of the page
# (garland.png, 64x12, tiles sideways: one long festoon sagging between two red ribbons). Same palette as the Wichtel.
# Usage: python3 scripts/pixel-scene.py public/images/pixel
import struct, zlib, sys, os

PAL = {
    'K': (26, 34, 28), 'R': (216, 50, 58), 'r': (150, 30, 38), 'W': (246, 244, 236), 'w': (196, 200, 196),
    'G': (31, 154, 82), 'g': (18, 100, 54), 'B': (84, 50, 34), 'T': (150, 98, 60), 'Y': (226, 182, 52), 'O': (236, 126, 40),
}
TREE = [
    '.....Y.....',
    '....KGK....',
    '...KWGgK...',
    '..KWWGGgK..',
    '...KWGgK...',
    '..KWGGGgK..',
    '.KWWGGGGgK.',
    '..KWGGGgK..',
    '.KWGGGGGgK.',
    'KWWWGGGGGgK',
    'KKKKKKKKKKK',
    '....KBK....',
    '....KBK....',
    '....KKK....',
]

SNOWMAN = [
    '...KKKKK...',
    '...KKKKK...',
    '..KKKKKKK..',
    '...KWWWK...',
    '..KWKWKWK..',
    '..KWWOOWK..',
    '..KRRRRRK..',
    '...KWWRRK..',
    '..KWWWWRK..',
    'BKWWWKWWwKB',
    '.BKWWWWWwKB',
    '.KWWWKWWWwK',
    '.KWWWWWWWwK',
    '.KWWWKWWWwK',
    '..KwWWWWwK.',
    '...KKKKKK..',
]

def house():
    w, h, c = 17, 15, 8
    px = [['.'] * w for _ in range(h)]
    for y in range(1, 6):  # chimney, behind the roof
        px[y][12], px[y][13], px[y][14] = 'K', 'r', 'K'
    px[0][12:15] = ['K', 'K', 'K']
    for y in range(8):  # roof, snow on its top rows
        for x in range(c - y, c + y + 1):
            edge = x in (c - y, c + y)
            px[y][x] = 'K' if edge or y == 0 else 'W' if y < 3 else 'r' if x > c else 'R'
    for y in range(8, h):  # walls
        for x in range(2, w - 2):
            px[y][x] = 'K' if x in (2, w - 3) or y == h - 1 else 'T'
    for y in range(9, 12):  # lit window
        for x in range(4, 8):
            px[y][x] = 'K' if y in (9, 11) or x in (4, 7) else 'Y'
    for y in range(10, h - 1):  # door
        for x in range(10, 13):
            px[y][x] = 'K' if x in (10, 12) or y == 10 else 'B'
    return [''.join(row) for row in px]

def garland():
    import math
    w, h = 64, 12
    px = [['.'] * w for _ in range(h)]
    for x in range(w):
        mid = 2 + round(5 * math.sin(math.pi * x / w))  # sags towards the middle
        for y in range(mid - 1, mid + 3):
            px[y][x] = 'G' if (x + y) % 3 else 'g'
        px[mid - 1][x] = 'W' if x % 7 == 3 else px[mid - 1][x]  # a little snow on top
        px[mid + 2][x] = 'g'
        if x % 4 == 1:
            px[mid + 3][x] = 'g'  # needle tips hanging below
    for x in (0, 1, w - 2, w - 1):  # the ribbon at the joint, split across both tile edges
        for y in range(0, 6):
            px[y][x] = 'r' if y in (0, 5) or x in (1, w - 2) else 'R'
    return [''.join(row) for row in px]

def png(path, rows):
    w, h = len(rows[0]), len(rows)
    raw = b''.join(b'\x00' + b''.join(bytes((*PAL[c], 255)) if c in PAL else b'\x00' * 4 for c in row) for row in rows)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for name, rows in (('tree', TREE), ('house', house()), ('snowman', SNOWMAN), ('garland', garland())):
    assert all(len(r) == len(rows[0]) and set(r) <= set(PAL) | {'.'} for r in rows), name
    png(f'{out}/{name}.png', rows)
print('ok')
