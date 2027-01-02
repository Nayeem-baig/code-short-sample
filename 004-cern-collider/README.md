# 004 — CERN collider explainer

A 50 second vertical explainer: *why does the LHC smash protons together, and why does
everyone jump from that to string theory and Mandela effects?*

1080x1920, 30fps. Remotion for the composition, three.js for the scene, edge-tts for the
narration, word timings from the speech service itself (no whisper build).

## Run it

```bash
npm install
npm run narration      # once: writes public/audio/*.mp3 and src/captions.json
npm run studio         # preview in the browser, scrub the timeline
npm run render         # writes out/explainer.mp4
```

`npm run narration` needs Python and `pip3 install edge-tts`. The audio and captions are
already committed, so you only run it when you change the script text. If the audio files
are missing, `npm run render` will fail — that is the only thing you have to regenerate.

On a Mac you need nothing else: Node 18 or newer, and `node -p process.arch` should print
`arm64`. Remotion renders on the CPU and encodes with the hardware encoder, so a 50 second
1080p video is about a minute.

On a headless Linux box with no GPU, do not pass `--gl`. Remotion then lets Chrome fall back
to software WebGL. Passing `--gl=angle` or `--gl=swangle` explicitly fails to create a WebGL
context on newer Chrome builds unless Chromium is also given `--enable-unsafe-swiftshader`,
which Remotion only adds when you leave the flag off.

## What is where

```
src/narration.txt        the script, one line per beat
scripts/narration.py     text -> mp3 per line + word timings
src/captions.json        generated: line and word timings in seconds
src/index.js             the composition: 1080x1920, 30fps, length from captions.json
src/Explainer.jsx        layers: 3D stage, overlays, narration, captions
src/ThreeStage.jsx       mounts one three.js scene and drives it from the frame number
src/scenes/index.js      the scene registry
src/scenes/cern.js       this video's scene
src/components/*.jsx     word-synced captions, act labels and numbers
```

## How the timing works

`scripts/narration.py` speaks each line, keeps the word boundaries the service returns, and
writes `src/captions.json`:

```json
{"duration": 50.38, "lines": [{"start": 0, "end": 3.96,
  "words": [{"w": "You", "s": 0.1, "e": 0.31}, ...]}]}
```

Everything downstream reads that one file. The composition length comes from `duration`,
the captions light up from `words`, and the scene cuts on the line starts. Individual
moments are keyed to single spoken words, for example the flash fires on "Boom" and the
counter starts on "Nineteen".

## Making the next one

1. Write the new script into `src/narration.txt`, one line per beat. Nine or ten lines is
   about 45 to 55 seconds.
2. Run `npm run narration`.
3. Add `src/scenes/<name>.js` exporting `{name, acts(beats, total), setup(ctx), update(t, ctx)}`
   and register it in `src/scenes/index.js`.
4. Set `"scene": "<name>"` in `src/captions.json`.
5. `npm run studio` to preview, `npm run render` to export.

`update(t, ctx)` must set every object's state from `t` alone. Remotion renders frames in
parallel tabs and seeks out of order, so anything that accumulates over time will break.

## The spine, and what it is not saying

You are the proton, you meet another proton head-on, the energy buys you a look at very
small distances, the debris contains the Higgs, and then the turn: the theory that predicts
all of it has nineteen free numbers nobody can derive and no gravity in it at all. Physicists
fill that gap with strings. Everyone else fills it with Mandela effects. The video does not
claim CERN causes either — the last line is "CERN didn't open it, it just shows you how deep
it goes."

Numbers used, all standard: 27 km ring, 13.6 TeV collisions in Run 3, 40 MHz bunch crossings,
proton collisions probing down to about 10^-19 m, the Higgs announced in 2012, and the 19 free
parameters of the Standard Model (nine fermion masses, four quark-mixing parameters, three
gauge couplings, the Higgs mass and vacuum expectation value, and the QCD theta angle).
