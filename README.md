# Government of Armenia map

An interactive map of the state institutions of the Republic of Armenia, in Armenian, English and French.

Live site: https://armeniamap.github.io

This is an unofficial reference, not a government website. Names of office-holders show the month they were last confirmed and may have changed since.

The map is one file, `index.html`.

## 3D presentations (beta)

Boxes listed in `SHOW` in `index.html` open a short 3D presentation. It is loaded only when opened.

- `presentations/na-speaker.js`: the scenes, texts and camera moves for the President of the National Assembly.
- `presentations/src/`: shared parts. `kit.js` has the characters, chamber, building and props; `engine.js` is the player.
- `presentations/engine.js`: both of those bundled with three.js (MIT licence). Rebuild with `npm i three@0.170.0 esbuild` and
  `npx esbuild presentations/src/engine.js --bundle --format=esm --minify --target=es2020 --outfile=presentations/engine.js`.
- `presentations/audio/<name>/`: one Armenian narration file per scene, the English ones in `en/`, plus `len.js` with the scene lengths in seconds for each voice (English voice made with ElevenLabs). Replace the files with a recorded voice and update the lengths to change the narration.

To add a position: write a new definition file like `na-speaker.js`, add its audio, and add one line to `SHOW` (and, if wanted, its duties to `DUTY`).

Characters are invented and stand for the office, not for the person who holds it.
