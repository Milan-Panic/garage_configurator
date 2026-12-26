#!/bin/sh
# Panorama „suburban_garden“ (Poly Haven, CC0): trščani krov menja ogledalo žive ograde pored njega.
# sh dvoriste.sh ulaz.jpg izlaz.jpg
set -e
A=427 W=1190 F=60
convert -limit width 32KP -limit height 32KP "$1" -crop ${W}x4096+$A+0 +repage -flop /tmp/patch.png
convert -size $((W - F))x4096 xc:white \( -size 4096x$F gradient:black-white -rotate 270 -flop -flop \) +swap +append /tmp/fade.png
convert /tmp/patch.png /tmp/fade.png -alpha off -compose CopyOpacity -composite /tmp/patch.png
convert "$1" -roll +2048+0 /tmp/patch.png -geometry +$((2048 + A - W))+0 -composite -roll -2048+0 -quality 90 "$2"
