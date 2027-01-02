# Status

Done: script, narration, captions, scene, render, mp4 verified.

- 59.41s, 1080x1920, 30fps, h264 + aac. Audio measured: mean -20.9 dB, peak -3.9 dB.
- Frames checked from the final mp4 (not only from stills) at 3s, 22s, 31s, 44s, 57s.
- Rendered from this tree with `npx remotion render src/index.js Explainer out/seq --sequence`,
  then encoded with ffmpeg against public/narration.mp3.

Known soft spots, none blocking:
1. The map shot (act 6) is schematic: two flat coast bands and dashed lanes, not a
   real coastline. It reads as a chart, not a map.
2. The debris/smoke in the burst shot is soft glow rather than hard particulate.
3. The Hiroshima bar runs off the top of the frame by design; the "x1,360" label
   carries the number.
