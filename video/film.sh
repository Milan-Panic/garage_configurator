#!/bin/sh
# Oba formata u punoj rezoluciji, pokreće se kroz run.sh: ./run.sh sh film.sh
set -e
npx remotion bundle src/index.js --out-dir /tmp/film >/tmp/bundle.log 2>&1 || { cat /tmp/bundle.log; exit 1; }
for name in youtube instagram; do
  date +%T
  npx remotion render /tmp/film "$name" "out/mera-$name.mp4" --gl=swangle --concurrency=4 --crf=18 --audio-codec=aac --timeout=180000 --log=error
done
date +%T
