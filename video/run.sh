#!/bin/sh
# Pokreće komandu u okruženju za video: ./run.sh npx remotion render src/index.js youtube out/mera-youtube.mp4
cd "$(dirname "$0")" || exit 1
HERE=$(pwd -W 2>/dev/null || pwd)
export MSYS_NO_PATHCONV=1
exec docker run --rm --cpus 5 -v "$HERE/src:/video/src" -v "$HERE/remotion.config.js:/video/remotion.config.js" -v "$HERE/public:/video/public" -v "$HERE/out:/video/out" -v "$HERE/../src:/site/src:ro" $EXTRA mera-video "$@"
