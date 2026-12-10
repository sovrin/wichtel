# Writes the Wichtel mascot (15x22, hard pixels, binary alpha) in three poses: wichtel.png, wichtel-cheer.png and
# wichtel-bald.png (poked once too often), plus its hat on its own (hat.png, 15x11), for when it flies off, and the
# hat as the favicon (favicon.png, 32x32).
# Usage: python3 scripts/pixel-wichtel.py public/images/pixel
import struct, zlib, sys, os

PAL = {
    'K': (26, 34, 28), 'R': (216, 50, 58), 'r': (150, 30, 38), 'W': (246, 244, 236), 'w': (196, 200, 196),
    'S': (238, 156, 126), 'G': (31, 154, 82), 'g': (18, 100, 54), 'B': (84, 50, 34), 'Y': (226, 182, 52),
}
HAT = [
    '......KKK......',
    '.....KYYYK.....',
    '......KRK......',
    '.....KRRrK.....',
    '.....KRRrK.....',
    '....KRRRRrK....',
    '....KRRRRrK....',
    '...KRRRRRRrK...',
    '...KRRRRRRrK...',
    '..KRRRRRRRRrK..',
    '.KWWWWWWWWWWWK.',
]
# the head under the hat: bald, eyes showing
BALD = [
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '.....KKKKK.....',
    '....KSSSSSK....',
    '...KSSSSSSSK...',
    '..KSSKSSSKSSK..',
]
LEGS = [
    '...KGGGGGGGGK..',
    '...KgGKKKKgGK..',
    '...KBBK..KBBK..',
    '...KKKK..KKKK..',
]
POSES = {
    'wichtel': HAT + [
        '.KwwWWWWWWWwwK.',
        '..KWWWSSSWWWK..',
        '.KWWWWSSSWWWWK.',
        'KGKWWWWWWWWWKGK',
        'KGKWWWWWWWWWKGK',
        'KSKwWWWWWWWwKSK',
        '.K.KwWWWWWwK.K.',
    ] + LEGS,
    'wichtel-cheer': HAT + [
        'KSKwWWWWWWWwKSK',
        'KGKWWWSSSWWWKGK',
        'KGKWWWSSSWWWKGK',
        '.KKWWWWWWWWWKK.',
        '..KWWWWWWWWWK..',
        '..KwWWWWWWWwK..',
        '...KwWWWWWwK...',
    ] + LEGS,
}
POSES['wichtel-bald'] = BALD + POSES['wichtel'][len(HAT):]

def png(path, rows):
    w, h = len(rows[0]), len(rows)
    raw = b''.join(b'\x00' + b''.join(bytes((*PAL[c], 255)) if c in PAL else b'\x00' * 4 for c in row) for row in rows)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for name, rows in POSES.items():
    assert len(rows) == 22 and all(len(r) == 15 and set(r) <= set(PAL) | {'.'} for r in rows), name
    png(f'{out}/{name}.png', rows)
png(f'{out}/hat.png', HAT)
# favicon: the hat, two pixels per pixel, centred in 32x32
big = [''.join(c * 2 for c in row) for row in HAT for _ in range(2)]
pad = ['.' * 32] * ((32 - len(big)) // 2)
png(f'{out}/favicon.png', pad + ['.' + row + '.' for row in big] + pad)
print('ok')
