"""見出し用フォント（Mochiy Pop One, SIL OFL 1.1）を、画面で使う字だけに絞って web/pop.css に埋め込む。
使い方: python pop_font.py <japanese.woff2> [<latin.woff2>]"""
import sys, re, io, base64, glob, os
from fontTools import subset
from fontTools.ttLib import TTFont
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
txt = ''.join(open(f, encoding='utf-8').read() for f in [W + '/index.html'] + glob.glob(W + '/js/*.js'))
use = {ord(c) for c in txt if ord(c) > 0x7f} | set(range(0x20, 0x7f)); css = ['/* Mochiy Pop One: Copyright 2020 The MochiyPop Project Authors (https://github.com/fontdasu/Mochiypop), SIL Open Font License 1.1. 使う字だけに絞ったもの */']
for f in sys.argv[1:]:
    t = TTFont(f); have = set(t.getBestCmap()) & use; use -= have
    if not have: continue
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['palt', 'kern']; o.hinting = False; s = subset.Subsetter(o); s.populate(unicodes=have); s.subset(t); t.flavor = 'woff2'; b = io.BytesIO(); t.save(b)
    h = sorted(have); r = []
    for u in h:
        if r and u == r[-1][1] + 1: r[-1][1] = u
        else: r.append([u, u])
    css.append('@font-face{font-family:"MW Pop";font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2");unicode-range:%s}' % (base64.b64encode(b.getvalue()).decode(), ','.join('U+%X' % a if a == z else 'U+%X-%X' % (a, z) for a, z in r)))
open(W + '/pop.css', 'w', encoding='utf-8').write('\n'.join(css) + '\n'); print(len(open(W + '/pop.css').read()) // 1024, 'KB / missing:', ''.join(chr(c) for c in sorted(use) if c > 0x2fff)[:80])
