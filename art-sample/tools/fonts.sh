#!/bin/bash
# Subset the OFL fonts to the characters the sample uses. $1 = folder with the full .ttf files
# (MaShanZheng-Regular.ttf and NotoSerifSC.ttf from github.com/google/fonts/tree/main/ofl).
set -e
python3 -I -c "
import re
s = open('index.html').read() + open('scene.js').read()
cjk = set(re.findall(r'[\u3000-\u9fff\uff00-\uffef\u2014\u2026\u201c\u201d\u00b7]', s))
ascii_ = set(chr(c) for c in range(32, 127))
open('tools/chars.txt', 'w').write(''.join(sorted(cjk | ascii_ | set('０１２３４５６７８９'))))
"
pyftsubset "$1/MaShanZheng-Regular.ttf" --text-file=tools/chars.txt --flavor=woff2 --layout-features='*' --output-file=fonts/MaShanZheng-subset.woff2
pyftsubset "$1/NotoSerifSC.ttf" --text-file=tools/chars.txt --flavor=woff2 --layout-features='*' --output-file=fonts/NotoSerifSC-subset.woff2
ls -la fonts/*.woff2
