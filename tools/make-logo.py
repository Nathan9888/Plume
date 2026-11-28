#!/usr/bin/env python3
"""Génère le logo de Plume (style icône d'application macOS : feuille de papier en couches sur fond cyan) : SVG, PNG de plusieurs tailles et .ico.
Usage : python3 tools/make-logo.py   (nécessite rsvg-convert et Pillow)"""
import math, os, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tools', 'logo')
os.makedirs(OUT, exist_ok=True)


def squircle(cx, cy, half, n=4.6, steps=720):
    """Superellipse (forme « squircle » des icônes macOS)."""
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s = math.cos(t), math.sin(t)
        x = cx + half * math.copysign(abs(c) ** (2 / n), c)
        y = cy + half * math.copysign(abs(s) ** (2 / n), s)
        pts.append((x, y))
    return 'M' + ' L'.join('%.2f %.2f' % p for p in pts) + ' Z'


def sheet_path(x0, y0, w, h, fold=128, r=30):
    """Feuille aux coins arrondis, coin supérieur droit plié."""
    x1, y1 = x0 + w, y0 + h
    return ('M%(a)s %(y0)s L%(b)s %(y0)s L%(x1)s %(c)s L%(x1)s %(d)s Q%(x1)s %(y1)s %(e)s %(y1)s L%(a)s %(y1)s '
            'Q%(x0)s %(y1)s %(x0)s %(d)s L%(x0)s %(f)s Q%(x0)s %(y0)s %(a)s %(y0)s Z') % dict(
        a=x0 + r, b=x1 - fold, c=y0 + fold, d=y1 - r, e=x1 - r, f=y0 + r, x0=x0, x1=x1, y0=y0, y1=y1)


def glyph(cx=512, cy=512, scale=1.0):
    """Pile de feuilles (couches) : deux feuilles en retrait, une feuille de face avec coin plié et petites lignes de texte."""
    w, h, fold = 440, 600, 130
    x0, y0 = cx - w / 2, cy - h / 2
    x1 = x0 + w
    sheet = sheet_path(x0, y0, w, h, fold)
    lx0, lx1 = x0 + 58, x1 - 58
    lines = []
    # titre (plus épais), puis lignes de texte fines
    lines.append('<path d="M%.0f %.0f H%.0f" stroke="#10a9cf" stroke-width="30"/>' % (lx0, y0 + 112, lx0 + 170))
    ys = [y0 + 232, y0 + 292, y0 + 352, y0 + 412, y0 + 472]
    ends = [lx1, lx1 - 14, lx1, lx1 - 36, lx0 + 150]
    for yy, ee in zip(ys, ends):
        lines.append('<path d="M%.0f %.0f H%.0f" stroke="#8cd6e8" stroke-width="17"/>' % (lx0, yy, ee))
    return '''
  <g transform="translate(%(cx)s %(cy)s) scale(%(sc)s) translate(-%(cx)s -%(cy)s)">
    <g transform="rotate(-11 %(cx)s %(cy)s) translate(-34 8)" filter="url(#sh)"><path d="%(sheet)s" fill="#fff" fill-opacity=".38"/></g>
    <g transform="rotate(8 %(cx)s %(cy)s) translate(30 -2)" filter="url(#sh)"><path d="%(sheet)s" fill="#fff" fill-opacity=".66"/></g>
    <g filter="url(#sh2)">
      <path d="%(sheet)s" fill="url(#gl)"/>
      <path d="%(sheet)s" fill="url(#sg)"/>
      <path d="M%(fx)s %(y0)s V%(fy)s H%(x1)s Z" fill="url(#fd)" stroke="url(#fd)" stroke-width="12" stroke-linejoin="round"/>
      <g fill="none" stroke-linecap="round">%(lines)s</g>
    </g>
  </g>''' % dict(cx=cx, cy=cy, sc=scale, sheet=sheet, fx=x1 - fold, fy=y0 + fold, x1=x1, y0=y0, lines=''.join(lines))


def svg(size=1024, body=900, glyph_scale=1.0, full=False, symbol=False, accent=None, ground_shadow=True):
    """body : côté du squircle dans le canevas 1024 ; full : fond plein (icône « maskable » / iOS)."""
    m = (1024 - body) / 2
    half = body / 2
    shape = squircle(512, 512, half) if not full else 'M0 0H1024V1024H0Z'
    top = accent or ('#8df4ff', '#1fcbea', '#0889c6')
    defs = '''
  <defs>
    <linearGradient id="bg" x1="0.18" y1="0" x2="0.82" y2="1">
      <stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/>
    </linearGradient>
    <radialGradient id="hi" cx="0.3" cy="0.06" r="0.9">
      <stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".18" stop-color="#fff" stop-opacity=".2"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#003a5c" stop-opacity=".35"/>
    </linearGradient>
    <linearGradient id="gl" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3f6fb"/>
    </linearGradient>
    <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fd" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#c9eef7"/><stop offset="1" stop-color="#8fd8ea"/>
    </linearGradient>
    <filter id="sh" x="-30%%" y="-30%%" width="160%%" height="160%%" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#00496b" flood-opacity=".30"/>
    </filter>
    <filter id="sh2" x="-30%%" y="-30%%" width="160%%" height="160%%" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="22" stdDeviation="20" flood-color="#00415f" flood-opacity=".40"/>
    </filter>
    <filter id="drop" x="-20%%" y="-20%%" width="140%%" height="150%%" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000" flood-opacity=".30"/>
    </filter>
    <clipPath id="cp"><path d="%s"/></clipPath>
  </defs>''' % (top[0], top[1], top[2], shape)
    ground = '' if (full or not ground_shadow) else '<path d="%s" fill="#0889c6" filter="url(#drop)"/>' % shape
    body_svg = '''
  %(ground)s
  <g clip-path="url(#cp)">
    <path d="%(shape)s" fill="url(#bg)"/>
    <path d="%(shape)s" fill="url(#hi)"/>
    %(glyph)s
  </g>
  %(rim)s''' % dict(
        ground=ground, shape=shape,
        rim='' if full else '<path d="%s" fill="none" stroke="url(#rim)" stroke-width="5" opacity=".9"/>' % squircle(512, 512, half - 2.5),
        glyph=glyph(scale=glyph_scale * body / 900))
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="%d" height="%d">%s%s\n</svg>\n' % (size, size, defs, body_svg)


def png(path, size, **kw):
    s = svg(size, **kw)
    p = os.path.join(OUT, 'tmp.svg')
    open(p, 'w').write(s)
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), p, '-o', path], check=True)


def symbol():
    """Symbole SVG pour l'interface (tuile cyan ; identifiants préfixés pour éviter les collisions)."""
    import re
    raw = svg(1024, body=1024, glyph_scale=1.0, ground_shadow=False)
    inner = raw[raw.index('>') + 1: raw.rindex('</svg>')]
    inner = re.sub(r'id="([a-z]+)"', lambda m: 'id="lg-%s"' % m.group(1), inner)
    inner = re.sub(r'url\(#([a-z]+)\)', lambda m: 'url(#lg-%s)' % m.group(1), inner)
    inner = re.sub(r'\s+', ' ', inner).strip()
    return '<symbol id="i-logo" viewBox="0 0 1024 1024">' + inner + '</symbol>'


def run(cmd):
    subprocess.run(cmd, check=True)


if __name__ == '__main__':
    open(os.path.join(OUT, 'plume.svg'), 'w').write(svg(1024))
    open(os.path.join(OUT, 'symbol.txt'), 'w').write(symbol())
    png(os.path.join(OUT, 'icon-1024.png'), 1024)
    # application Windows : icône 512 et .ico multi-tailles
    png(os.path.join(ROOT, 'build', 'icon.png'), 512)
    parts = []
    for n in (16, 24, 32, 48, 64, 128, 256):
        f = os.path.join(OUT, 'ico-%d.png' % n)
        png(f, n)
        parts.append(f)
    run(['convert'] + parts + [os.path.join(ROOT, 'build', 'icon.ico')])
    # navigateur / site
    png(os.path.join(ROOT, 'web', 'favicon.png'), 64)
    icons = os.path.join(ROOT, 'web', 'pwa', 'icons')
    png(os.path.join(icons, 'icon-192.png'), 192)
    png(os.path.join(icons, 'icon-512.png'), 512)
    png(os.path.join(icons, 'icon-maskable-512.png'), 512, full=True, glyph_scale=0.78)
    png(os.path.join(icons, 'apple-touch-icon.png'), 180, full=True, glyph_scale=0.92)
    print('ok')
