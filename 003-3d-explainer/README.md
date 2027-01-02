# 003 — 3D explainer starter

**"Why Ramadan moves 11 days earlier every year."** 39 seconds, vertical, real 3D, narrated,
with captions timed to the individual words.

Watch it: [`explainer.mp4`](explainer.mp4)

This is the reusable starter, not a one-off. The video is one composition, and the thing that
makes it 3D is a single three.js module you can swap for another subject. A new explainer is
a new script and a new scene module, not a new project.

## Run it

Needs **Node 18+**.

```bash
npm install
npx remotion studio                 # preview, scrub the timeline in the browser
npx remotion render                 # writes out/explainer.mp4
```

That is the whole flow. `npm install` installs Remotion, React and three.js. The narration
audio and the caption timings are committed, so the render works on a fresh clone with no
Python, no whisper and no ffmpeg.

Optional, only if you change the words:

```bash
npm run narration
```

One script that does both halves: it synthesises each line with edge-tts, measures it, writes
`src/data/timeline.json`, then runs whisper.cpp over the audio for word-level timings and
writes `src/data/captions.json`.

## What is in here

| File | What it is |
| --- | --- |
| `script.json` | The writing. One entry per narration line: `text`, the `beat` it belongs to, and the `stat` / `sub` shown on screen. **This is the part you edit.** |
| `src/scenes/ramadan.js` | The 3D. A plain three.js scene plus one `update(t)` function. No React, no Remotion. |
| `src/scenes/index.js` | The scene registry. Add a module here and the composition can use it. |
| `src/three/Stage.jsx` | Owns one WebGL canvas for the whole render and calls `update(t)` per frame. |
| `src/Explainer.jsx` | The composition: canvas, stat text, end card, narration, captions. |
| `src/Captions.jsx` | Word-synced captions; the active word is gold. |
| `src/data/timeline.json` | Generated. When each line starts, when each beat runs. |
| `src/data/captions.json` | Generated. Word timings. |
| `public/lines/*.mp3` | Generated. One audio file per narration line. |
| `tools/narrate.mjs` | edge-tts + measurements → timeline. |
| `tools/timings.mjs` | whisper.cpp → word timings. |

## How the pipeline works

1. **Write** the lines in `script.json`.
2. **Narrate.** Each line is synthesised separately with edge-tts (free, no key), so every line
   is also its own audio file. That means one line can be re-recorded without touching the rest.
3. **Time it.** Each line's real duration sets when the next line starts. The video is cut to the
   voice, not the other way round: `src/data/timeline.json` is the source of truth for every
   frame's timing.
4. **Transcribe.** whisper.cpp (`base.en`, installed by `tools/timings.mjs`) reads the audio back
   and gives the start and end of every word. That is what the captions use.
5. **Render.** Remotion asks for frame *n*, the scene puts the camera and every object where they
   belong at `n / 30` seconds, Chrome screenshots it, ffmpeg encodes. Every frame is a pure
   function of time, which is why there is no timeline editor and no state to get out of sync.

## Captions are optional

`npx remotion render` never needs whisper. `src/data/captions.json` is committed. If you run
`npm run narration` on a machine without cmake, the whisper step fails cleanly, falls back to
the word boundaries edge-tts already returns, says so in the terminal, and the render still
works. The captions are slightly coarser; the video is not blocked.

## Making the next one

1. Rewrite `script.json`: nine lines, one `beat` name each.
2. Write `src/scenes/<subject>.js` exporting `create<Subject>Scene({canvas, width, height, beats})`
   and returning `{update(t), render(), dispose()}`. Register it in `src/scenes/index.js`.
3. Point `src/Explainer.jsx` at the new scene name.
4. `npm run narration && npx remotion render`.

The scene contract is deliberately small: you get the beat list (which line is playing when) and
you own the camera and the objects. Nothing else in the project has to know what the subject is.

## Two things that keep it honest

**Every frame is a pure function of time.** Remotion may render frame 900 before frame 40, in a
different tab, on a different core. Any animation that accumulates state frame to frame renders
differently every time. So opacities, camera positions and reveals are all computed from `t`
alone.

**The render is checked on pixels, not on exit codes.** A render that exits 0 can still be a
black frame, a moon with no visible phase, or text over the subject. The stills in this project
were inspected at the opening, the moon close-up, the rings, the year, the gap, the markers and
the end card.

## Known gaps

- **Software WebGL.** `remotion.config.js` sets the Chromium GL renderer to `swangle`, which
  works everywhere and is slow. On a machine with a real GPU, change it to `angle` and the render
  gets much faster.
- **The moon's phases are driven by the camera sweeping around it**, not by the moon physically
  orbiting through the sun's light. It reads correctly; it is a diagram, not a simulation.
- **The orbit is compressed.** The earth is 8 moon-orbits from the sun here. The real ratio is
  about 400, which would make both objects invisible.
- **The narration voice is `en-US-AndrewNeural`.** Change `voice` in `script.json` and re-run
  `npm run narration`.
- **This video is a re-render of a rebuilt scene.** The first version of this short was built in
  a scratch workspace that did not survive. Same script beats, same end line, same pipeline;
  the pixels are new.
