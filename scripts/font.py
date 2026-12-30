"""Draws the display face and the logo from plain strokes.

  pip install fonttools shapely brotli
  python scripts/font.py

Every glyph is a set of polylines on a small grid, widened with flat caps
and mitred corners. The results go to src/ui/logo.ts: the outlines of the
logo and the face itself, small enough to travel inside the script.
"""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely import set_precision
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

root = Path(__file__).resolve().parent.parent
W, H, C = 3.0, 8.0, 0.8  # width, height and corner cut of a normal letter

def loop(x0, y0, x1, y1, c=C):
    return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c), (x0 + c, y0), (x1 - c, y0)]

O = [loop(0, 0, W, H)]
G = {
    'A': [[(0, H + .5), (0, C), (C, 0), (W - C, 0), (W, C), (W, H + .5)], [(0, 5), (W, 5)]],
    'B': [[(0, 0), (W - C, 0), (W, C), (W, 3), (W - C, 3.8), (0, 3.8)], [(W - C, 3.8), (W, 4.6), (W, H - C), (W - C, H), (0, H)], [(0, -.5), (0, H + .5)]],
    'C': [[(W, 2.4), (W, C), (W - C, 0), (C, 0), (0, C), (0, H - C), (C, H), (W - C, H), (W, H - C), (W, 5.6)]],
    'D': [[(0, -.5), (0, H + .5)], [(0, 0), (W - 1.1, 0), (W, 1.1), (W, H - 1.1), (W - 1.1, H), (0, H)]],
    'E': [[(W + .3, 0), (0, 0), (0, H), (W + .3, H)], [(0, 3.9), (W - .3, 3.9)]],
    'F': [[(W + .3, 0), (0, 0), (0, H + .5)], [(0, 4), (W - .3, 4)]],
    'G': [[(W, 2.3), (W, C), (W - C, 0), (C, 0), (0, C), (0, H - C), (C, H), (W, H), (W, 4.3), (1.5, 4.3)]],
    'H': [[(0, -.5), (0, H + .5)], [(W, -.5), (W, H + .5)], [(0, 4), (W, 4)]],
    'I': [[(0, -.5), (0, H + .5)]],
    'J': [[(W, -.5), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, 5.6)]],
    'K': [[(0, -.5), (0, H + .5)], [(W, -.5), (W, 2.6), (1.4, 4), (W, 5.4), (W, H + .5)], [(0, 4), (1.6, 4)]],
    'L': [[(0, -.5), (0, H), (W + .3, H)]],
    'M': [[(0, H + .5), (0, -.5)], [(0, .4), (2.2, 4), (4.4, .4)], [(4.4, -.5), (4.4, H + .5)]],
    'N': [[(0, H + .5), (0, -.5)], [(0, .9), (W, 7.1)], [(W, H + .5), (W, -.5)]],
    'O': O,
    'P': [[(0, H + .5), (0, 0), (W - C, 0), (W, C), (W, 3.8), (W - C, 4.6), (0, 4.6)]],
    'Q': O + [[(1.6, 5.6), (W + .5, H + 1)]],
    'R': [[(0, H + .5), (0, 0), (W - C, 0), (W, C), (W, 3.4), (W - C, 4.2), (0, 4.2)], [(W - 1.3, 4.2), (W, 5.5), (W, H + .5)]],
    'S': [[(W, 2.2), (W, C), (W - C, 0), (C, 0), (0, C), (0, 3), (C, 3.9), (W - C, 4.1), (W, 5), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, 5.8)]],
    'T': [[(-.4, 0), (W + .4, 0)], [(W / 2, 0), (W / 2, H + .5)]],
    'U': [[(0, -.5), (0, H - C), (C, H), (W - C, H), (W, H - C), (W, -.5)]],
    'V': [[(0, -.5), (0, 4.8), (1.5, H - .3), (W, 4.8), (W, -.5)]],
    'W': [[(0, H + .5), (0, -.5)], [(0, 7.6), (2.2, 4), (4.4, 7.6)], [(4.4, -.5), (4.4, H + .5)]],
    'X': [[(0, -.5), (0, 2.2), (W, 5.8), (W, H + .5)], [(W, -.5), (W, 2.2), (0, 5.8), (0, H + .5)]],
    'Y': [[(0, -.5), (0, 3.2), (1.5, 4.7), (W, 3.2), (W, -.5)], [(1.5, 4.5), (1.5, H + .5)]],
    'Z': [[(-.3, 0), (W, 0), (W, 1.6), (0, 6.4), (0, H), (W + .3, H)]],
    '0': O,
    '1': [[(0, .75), (1.5, .75)], [(1.5, -.5), (1.5, H + .5)]],
    '2': [[(0, 2.4), (0, C), (C, 0), (W - C, 0), (W, C), (W, 3), (0, 6.2), (0, H), (W + .4, H)]],
    '3': [[(0, 2), (0, C), (C, 0), (W - C, 0), (W, C), (W, 3.1), (W - C, 3.9), (1, 3.9)], [(W - C, 3.9), (W, 4.7), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, 6)]],
    '4': [[(0, -.5), (0, 5), (W + .6, 5)], [(W - .4, 2.6), (W - .4, H + .5)]],
    '5': [[(W + .3, 0), (0, 0), (0, 3.4), (W - C, 3.4), (W, 4.2), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, 6)]],
    '6': [[(W, 1.9), (W, C), (W - C, 0), (C, 0), (0, C), (0, H - C), (C, H), (W - C, H), (W, H - C), (W, 4.5), (W - C, 3.7), (0, 3.7)]],
    '7': [[(-.3, 0), (W, 0), (W, 1.8), (1.2, 5.4), (1.2, H + .5)]],
    '8': [loop(0, 0, W, 3.9), loop(0, 3.9, W, H)],
    '9': [[(0, 6.1), (0, H - C), (C, H), (W - C, H), (W, H - C), (W, C), (W - C, 0), (C, 0), (0, C), (0, 3.5), (C, 4.3), (W, 4.3)]],
    ':': [[(0, 2), (0, 3.2)], [(0, 5.4), (0, 6.6)]],
    '.': [[(0, 7.3), (0, 8.5)]],
    ',': [[(0, 7.3), (0, 8.4), (-.5, 9.6)]],
    '-': [[(0, 4), (2, 4)]],
    '+': [[(-.6, 4), (4.2, 4)], [(1.8, 1.6), (1.8, 6.4)]],
    '/': [[(2.6, -.5), (0, H + .5)]],
    '%': [loop(0, 0, 1.8, 2.8, .5), [(3.6, -.5), (1, H + .5)], loop(2.8, 5.2, 4.6, 8, .5)],
    '!': [[(0, -.5), (0, 5.2)], [(0, 7.1), (0, 8.5)]],
    '×': [[(0, 2.6), (2.6, 5.8)], [(2.6, 2.6), (0, 5.8)]],
    '>': [[(0, 0), (2.2, 4), (0, 8)]],
    '<': [[(2.2, 0), (0, 4), (2.2, 8)]],
    '&': [[(W + .4, H + .4), (.3, 3), (.3, C), (1, 0), (2, 0), (2.6, C), (2.6, 2.4), (0, 5), (0, H - C), (C, H), (2, H), (W + .2, 5.4)]],
}

def ink(lines, width):
    parts = [LineString(p).buffer(width / 2, cap_style='flat', join_style='mitre', mitre_limit=2.2) for p in lines]
    return set_precision(unary_union(parts), 0.001)

def rings(shape):
    for poly in getattr(shape, 'geoms', [shape]):
        poly = orient(poly, -1)
        yield list(poly.exterior.coords)[:-1]
        for hole in poly.interiors:
            yield list(hole.coords)[:-1]

unit = 82
order, cmap, glyf, metrics = ['.notdef', 'space'], {32: 'space'}, {}, {}
blank = TTGlyphPen(None).glyph()
glyf['.notdef'] = glyf['space'] = blank
metrics['.notdef'] = metrics['space'] = (230, 0)
for char, lines in G.items():
    shape = ink(lines, 1.5)
    x0, _, x1, _ = shape.bounds
    pen = TTGlyphPen(None)
    for ring in rings(shape):
        pts = [(round((x - x0 + .34) * unit), round((H + .67 - y) * unit)) for x, y in ring]
        pen.moveTo(pts[0])
        for p in pts[1:]:
            pen.lineTo(p)
        pen.closePath()
    name = 'u%04X' % ord(char)
    order.append(name)
    cmap[ord(char)] = name
    if char.isalpha() and char.isascii():
        cmap[ord(char.lower())] = name
    glyf[name] = pen.glyph()
    digit = char.isdigit()
    metrics[name] = (round((x1 - x0 + .68) * unit), round(.34 * unit))
wide = max(metrics['u%04X' % ord(d)][0] for d in '0123456789')
for d in '0123456789':  # tabular figures: timers and ammo must not jitter
    name = 'u%04X' % ord(d)
    w, lsb = metrics[name]
    shift = (wide - w) // 2
    g = glyf[name]
    g.coordinates.translate((shift, 0))
    metrics[name] = (wide, lsb + shift)
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyf)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=790, descent=-90)
fb.setupNameTable({'familyName': 'Spud', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=790, sTypoDescender=-90, sTypoLineGap=0, usWinAscent=790, usWinDescent=90, sCapHeight=711)
fb.setupPost()
fb.font.flavor = 'woff2'
buffer = BytesIO()
fb.save(buffer)
face = b64encode(buffer.getvalue()).decode()

# 土 豆 前 线, 100 units square, one stroke weight.
title = [
    [[(20, 36), (80, 36)], [(50, 5), (50, 88)], [(3, 88), (97, 88)]],
    [[(6, 13), (94, 13)], [(17.3, 31), (76, 31), (76, 57), (24, 57), (24, 30)], [(31, 63), (37, 84)], [(69, 63), (63, 84)], [(3, 89), (97, 89)]],
    [[(29, 2), (36, 20)], [(71, 2), (64, 20)], [(3, 24), (97, 24)], [(12, 96), (12, 41), (46, 41), (46, 90), (34, 90)], [(12, 58), (46, 58)], [(12, 74), (46, 74)], [(64, 37), (64, 78)], [(88, 34), (88, 90), (72, 90)]],
    [[(27, 3), (9, 32), (32, 32), (8, 62), (40, 58)], [(3, 90), (40, 80)], [(45, 27), (95, 21)], [(43, 53), (97, 46)], [(62, 3), (64, 46), (76, 80), (90, 91), (93, 72)], [(92, 58), (45, 93)], [(79, 2), (90, 14)]],
]
weight = [15.5, 13.5, 12, 11.5]
def path(shape, dx=0, dy=0, k=1):
    f = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
    return ''.join('M' + 'L'.join(f(x * k + dx) + ' ' + f(y * k + dy) for x, y in ring) + 'Z' for ring in rings(shape))
han = ''.join(path(ink(lines, weight[i]), i * 108 + 2, 2) for i, lines in enumerate(title))
x, latin = 0, ''
for char in 'SPUD FRONT':
    if char == ' ':
        x += 2.6
        continue
    shape = ink(G[char], 1.5)
    x0, _, x1, _ = shape.bounds
    latin += path(shape, (x - x0) * 6 + 60, 121, 6)
    x += x1 - x0 + .75
(root / 'src/ui/logo.ts').write_text(
    '// Generated by scripts/font.py. Do not edit.\n'
    f"export const han =\n  '{han}'\n"
    f"export const latin =\n  '{latin}'\n"
    f"export const face =\n  '{face}'\n")
print('face', len(face), 'logo', len(han), len(latin))
