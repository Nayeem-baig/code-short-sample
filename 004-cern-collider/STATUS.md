# Status

- Script, narration audio, word timings and the 3D scene are done.
- Full render produced: 1080x1920, 30fps, 50.4s, narration and captions included.
- It was rendered here in chunks on one CPU core with software WebGL, about 0.15 s per
  frame, then concatenated. A single pass on an M1 Pro should take about a minute.
- Reproduce: `npm install && npm run render`. The audio is committed, so the narration
  step is only needed when the script text changes.
