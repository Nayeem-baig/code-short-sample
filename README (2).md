# code-short-sample

A code-rendered explainer short: **"Why is the sea salty?"** — 63 seconds, vertical,
a character called a raindrop, narrated, no timeline editor anywhere.

**Watch it:** [`sample.mp4`](sample.mp4) · **The whole short is** [`index.html`](index.html)

This is sample 002. Sample 001 (why 0.1 + 0.2 isn't 0.3) is [`001-floating-point.mp4`](001-floating-point.mp4).

**Sample 003 is the 3D one:** [`003-3d-explainer/`](003-3d-explainer) — Remotion + three.js + whisper.cpp,
"why Ramadan moves 11 days earlier every year", 39 seconds. It is a starter, not a one-off: `npm install`,
`npx remotion studio` to preview, `npx remotion render` to make the mp4. Watch it:
[`003-3d-explainer/explainer.mp4`](003-3d-explainer/explainer.mp4).

## How it works

Four pieces, no framework, no build step, no editor:

| File | What it is |
| --- | --- |
| `script.json` | The writing. Scenes, narration lines, on-screen captions, headlines, minimum scene lengths. **This is the part you edit.** |
| `audio.mjs` | Free TTS (edge-tts) turns each narration line into an mp3, measures it with ffprobe, then re-times every scene to fit the voice and mixes one narration track. |
| `index.html` | The video. One HTML file: SVG art, a character rig, and `window.seek(t)` — every frame is a pure function of time. |
| `render.mjs` | Screenshots each frame in headless Chrome, then ffmpeg encodes the mp4 and muxes the narration. |

```
npm install
node audio.mjs        # narration + timings  (writes timings.js, narration.wav)
node render.mjs       # frames + mp4         (writes output/sample.mp4)
```

`node render.mjs --stills 4,12,30,47` renders single frames while you are designing a scene.
`node render.mjs --from 0 --to 32 --frames-only` renders half the video, so a long render
can be split across runs.

## The character

One rig, reused in every scene: a teardrop body, two eyes that blink and look, brows that
tilt, a mouth that changes shape, two arms that rotate from the shoulder. `charAt(cx, cy,
scale, tilt)` places him, `face({mouth, brow, look, blink})` sets the expression, `arms(a)`
raises or drops the arms. He is the through-line: the same drop falls, dissolves rock, rides
a river, evaporates and comes back as rain.

## Two things that keep it honest

**Layout is checked, not eyeballed.** Before rendering, `render.mjs` probes five points in
the video and fails the build if any text sits off-frame or overflows its box. Elements
marked `.deco` (rain, salt crystals, flowing water) are allowed to leave the frame on
purpose.

**The facts were checked before they went on screen.** Seawater averages 35 parts per
thousand (NOAA); rivers carry roughly four billion tonnes of dissolved salts to the sea each
year and about the same is removed as sediment, which is why salinity holds near 3.5% rather
than climbing (NOAA); unpolluted rain sits near pH 5.6 because it picks up CO2 and forms
carbonic acid (USGS).

## Known gaps

- No music. A bed would help a lot and is a licensing decision, not a technical one.
- The narrator is `en-US-GuyNeural` at +8%. Swap `voice` in `script.json` and re-run
  `node audio.mjs --force`.
- Captions are line-level, not word-level. Word timing would need the TTS word boundaries
  that edge-tts already returns.
- The art is flat vector. It will not look like a 3D channel, and that is the trade for
  rendering a whole short from one HTML file.
