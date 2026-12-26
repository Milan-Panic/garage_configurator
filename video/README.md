# Video o konfiguratoru

Remotion film u dva formata, sa 3D modelom, materijalima i računicom iz `../src`. Radi u svom Docker okruženju i ne utiče na sajt.

    cd video
    docker build -t mera-video .
    EXTRA="-v $(pwd -W)/film.sh:/video/film.sh" sh run.sh sh film.sh   # out/mera-youtube.mp4 i out/mera-instagram.mp4

Tempo i rezovi su u `src/timeline.js`, putanja kamere u `src/camera.js`, garaža i nameštaj u `src/scene.js`.

Fajlovi u `public/` nisu u git-u:

- `muzika.wav`: `node scripts/muzika.mjs public/muzika.wav` (napravljena u kodu, bez tuđih snimaka)
- `yard.hdr`: Poly Haven, [suburban_garden](https://polyhaven.com/a/suburban_garden), 1k HDR (CC0)
- `yard.jpg`: ista panorama, Tonemapped JPG, obrađena sa `scripts/dvoriste.sh`

Remotion je besplatan za pojedince i firme do 3 zaposlena; većoj firmi treba licenca.
