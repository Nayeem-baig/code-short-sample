# 005 — MOAB explainer

A 59 second vertical explainer: *what the GBU-43 "mother of all bombs" is, what it
does, and what it is not.*

Built for the January 2027 strike: on the opening hour of the resumed Operation Epic
Fury, US forces dropped a GBU-43/B MOAB on Farsi Island in the Strait of Hormuz, an
IRGC naval outpost (CENTCOM statement, reported by AP, Axios, Al Jazeera and TWZ).
First combat use since Afghanistan in April 2017.

1080x1920, 30fps. Remotion for the composition, three.js for the scene, edge-tts for
the narration, word timings from the speech service itself.

## Run it

```bash
npm install
npm run narration      # once: writes public/audio/*.mp3 and src/captions.json
npm run studio         # preview in the browser, scrub the timeline
npm run render         # writes out/explainer.mp4
```

`npm run narration` needs Python and `pip3 install edge-tts`. The audio and captions
are already committed, so you only run it when you change the script text.

On a Mac you need nothing else: Node 18 or newer, and `node -p process.arch` should
print `arm64`. Remotion renders on the CPU and encodes with the hardware encoder.

On a headless Linux box with no GPU, do not pass `--gl`. Remotion then lets Chrome
fall back to software WebGL.

## What is where

```
src/narration.txt        the script, one line per beat
scripts/narration.py     text -> mp3 per line + word timings
src/captions.json        generated: line and word timings in seconds
src/index.js             the composition: 1080x1920, 30fps, length from captions.json
src/Explainer.jsx        layers: 3D stage, overlays, narration, captions
src/ThreeStage.jsx       mounts one three.js scene and drives it from the frame number
src/scenes/index.js      the scene registry
src/scenes/moab.js       this video's scene
src/components/*.jsx     word-synced captions, act labels and numbers
public/audio/line-*.mp3  narration, one file per line
public/narration.mp3     all ten lines on one track, for the exported mp4
explainer.mp4            the rendered video
```

## The ten shots

| # | shot | what it shows |
|---|------|---------------|
| 1 | island | Farsi Island in the strait, 0.25 km², a 1 JAN 2027 dateline |
| 2 | bomb | the GBU-43 itself: 9.85 t, 8,500 kg of H-6, four grid fins |
| 3 | drop | a cargo plane pushes it out; GPS fins steer it |
| 4 | burst | the airburst: the shockwave runs sideways, no crater |
| 5 | blast | top-down, a 1 km ring against the 0.5 km island |
| 6 | target | why here: flat, small, an IRGC boat base, the shipping lanes |
| 7 | timeline | built 2003, used once in 2017, used again in 2027 |
| 8 | deep | not a penetrator: MOAB at the surface, GBU-57 sixty metres down |
| 9 | scale | 11 t of TNT against Hiroshima's 15,000 t |
| 10 | end | flattened buildings, smoke, "the blast is the message" |

Scale note: on the sea shots 1 unit = 100 m, so the island is 700 m across and the
blast ring is a 1 km radius. The bomb, the aircraft and the cross-section are each
framed on their own scale; they are not drawn to the sea scale.

## How the timing works

`scripts/narration.py` speaks each line, keeps the word boundaries the service
returns, and writes `src/captions.json`:

```json
{"duration": 59.49, "lines": [{"start": 0, "end": 7.1,
  "words": [{"w": "January", "s": 0.12, "e": 0.5}, ...]}]}
```

Everything downstream reads that one file. The composition length comes from
`duration`, the captions light up from `words`, and the scene cuts on the line
starts. Individual moments are keyed to single spoken words: the flash fires on
"bursts", the kilometre ring lands on "kilometre", the counter and the ruler on
"twice" and "not".

## Making the next one

Copy this directory, rewrite `src/narration.txt`, add a scene module to
`src/scenes/`, register it in `src/scenes/index.js`, run `npm run narration`.
Everything else is generic.

## Sources

- CENTCOM statement on the MOAB strike, 1-2 January 2027 (quoted by AP, Axios, Al Jazeera, The War Zone)
- Al Jazeera, "What is the 'Mother of All Bombs' the US used on Iran?", 15 Oct 2026 / updated Jan 2027
- The War Zone, "This Is The GBU-43 Mother Of All Bombs Striking An IRGC Island Outpost In The Persian Gulf", 1 Jan 2027
- AP, "A look at the 'mother of all bombs' that the US military says it used against Iran", 2 Jan 2027
- GBU-43/B and Farsi Island reference data (mass, filler, yield, island area and elevation)
