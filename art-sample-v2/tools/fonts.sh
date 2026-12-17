#!/bin/bash
# Subset the OFL fonts to the characters the sample uses. $1 = folder with ZCOOLKuaiLe-Regular.ttf and NotoSansSC.ttf
set -e
python3 -I -c "
import re
s = open('index.html').read() + open('src/main.js').read()
cjk = set(re.findall(r'[\u2000-\u2bff\u3000-\u9fff\uff00-\uffef]', s))
open('tools/chars.txt', 'w').write(''.join(sorted(cjk | set(chr(c) for c in range(32, 127)))))
"
pyftsubset "$1/ZCOOLKuaiLe-Regular.ttf" --text-file=tools/chars.txt --flavor=woff2 --layout-features='*' --output-file=fonts/ZCOOLKuaiLe-subset.woff2
pyftsubset "$1/NotoSansSC.ttf" --text-file=tools/chars.txt --flavor=woff2 --layout-features='*' --output-file=fonts/NotoSansSC-subset.woff2
