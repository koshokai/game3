#!/bin/bash
# Bundle src/main.js with three.js into one classic script (module scripts do not load from file://).
# Needs three@0.170 and esbuild in NODE_MODULES_DIR (default: ./node_modules).
set -e
NM=${NODE_MODULES_DIR:-node_modules}
NODE_PATH=$NM "$NM/.bin/esbuild" src/main.js --bundle --format=iife --minify --target=es2022 --outfile=app.js --legal-comments=eof --log-level=warning
ls -la app.js
