# Writes 15x17 pixel-art bauble sprites as PNGs (no dependencies): hard pixels, small palette, binary alpha.
# Usage: python3 scripts/pixel-baubles.py public/images/pixel
import struct, zlib, sys, os

W, H, CX, CY, R = 15, 17, 7, 10, 6.6
PAL = {
    'red': (216, 50, 58), 'red_d': (150, 30, 38), 'grn': (31, 154, 82), 'grn_d': (18, 100, 54),
    'wht': (246, 244, 236), 'gold': (226, 182, 52), 'gold_d': (150, 112, 22), 'line': (26, 34, 28), 'shine': (255, 255, 255),
}

def inside(x, y):
    return (x - CX) ** 2 + (y - CY) ** 2 <= R * R

def sprite(body, band, accent, pattern):
    px = [[None] * W for _ in range(H)]
    # hook and cap
    px[0][7] = PAL['gold_d']
    for x in range(5, 10):
        px[1][x] = PAL['gold'] if x < 8 else PAL['gold_d']
        px[2][x] = PAL['gold_d']
    px[1][4] = px[1][10] = px[2][4] = px[2][10] = PAL['line']
    for y in range(3, H):
        for x in range(W):
            if not inside(x, y):
                continue
            edge = any(not inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge:
                px[y][x] = PAL['line']
                continue
            base, dark = PAL[body], PAL[body + '_d']
            c = pattern(x, y, base, PAL[band], PAL[band + '_d'], PAL[accent])
            # shade the lower-right side of the sphere
            if (x - CX) + (y - CY) > 4 and c in (base, PAL[band]):
                c = dark if c == base else PAL[band + '_d']
            px[y][x] = c
    for x, y in ((4, 7), (4, 8), (5, 6)):
        px[y][x] = PAL['shine']
    return px

def bands(x, y, base, band, band_d, accent):
    if y in (7, 13): return band
    if y == 10 and x % 2 == 1: return accent
    return base

def zigzag(x, y, base, band, band_d, accent):
    if y == 9 + (x % 2): return accent
    if y in (6, 14): return band
    return base

def stripe_dots(x, y, base, band, band_d, accent):
    if y == 10: return accent
    if y in (7, 13) and x % 3 == 1: return band
    return base

def diamonds(x, y, base, band, band_d, accent):
    if abs(x - CX) + abs(y - CY) == 2: return accent
    if y in (6, 14): return band
    return base

def png(path, px):
    raw = b''.join(b'\x00' + b''.join(bytes((*c, 255)) if c else b'\x00\x00\x00\x00' for c in row) for row in px)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for n, args in enumerate([('red', 'grn', 'wht', bands), ('grn', 'red', 'wht', zigzag),
                          ('red', 'grn', 'wht', stripe_dots), ('grn', 'red', 'gold', diamonds)], 1):
    s = sprite(*args)
    assert len(s) == H and all(len(r) == W for r in s)
    png(f'{out}/bauble{n}.png', s)
print('ok')
