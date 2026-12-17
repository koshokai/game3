#!/bin/bash
# Re-create every cut-out from the Met originals (downloaded into $1).
O=${1:?folder with Met originals}; C=assets/cut; T=tools/cutout.py
mkdir -p $C
python3 -I $T $O/55906.jpg $C/fish.webp --box .21 .745 .76 .975 --max 560 --solid --largest --exclude .21 .74 .45 .79 --exclude .45 .74 .76 .80 &
python3 -I $T $O/54766.jpg $C/lobster.webp --box .44 .17 .9 .95 --max 560 --largest --lo .10 --hi .30 --exclude .55 .0 .75 .38 &
python3 -I $T $O/54165.jpg $C/eggplant.webp --box .66 .70 .84 .97 --max 320 --solid --largest &
python3 -I $T $O/54799.jpg $C/pot.webp --box .58 .33 .94 .80 --max 520 --solid --largest --close 12 &
python3 -I $T $O/54455.jpg $C/stilllife.webp --box .19 .22 .935 .905 --max 620 --solid --largest --close 10 &
python3 -I $T $O/54165.jpg $C/basket.webp --box .012 .27 .77 .82 --max 700 --solid --largest --exclude 0 0 .035 1 &
wait
python3 -I $T $O/36108.jpg $C/ema.webp --box .02 .02 .98 .97 --max 520 --solid --largest --close 6 --paper 250 250 250 --lo .03 --hi .12
