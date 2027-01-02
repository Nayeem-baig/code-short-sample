# Status

- Script, narration audio, word timings and the 3D scene are done.
- Verified frame by frame at 1080x1920 with `remotion still` on all seven shots.
- Full render not yet produced on this machine (1 CPU core, software WebGL). It renders
  about 1.5 s per frame here; on an M1 Pro it should be under a minute.
- Reproduce: `npm install && npm run narration && npm run render`.
