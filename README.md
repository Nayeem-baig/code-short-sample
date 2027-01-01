# code-short-sample

One question, one short, rendered from code.

Sample 001 — **why 0.1 + 0.2 isn't 0.3**. `sample.mp4` is the output: 1080x1920, 40 seconds, 30fps.

```
index.html    the whole video: the words, the layout, the timing
render.mjs    screenshots it frame by frame, hands the frames to ffmpeg
sample.mp4    what came out
```

## How it works

`index.html` is a 1080x1920 stage with six scenes. It exposes `window.seek(t)`, which sets the state of every element for time `t` in seconds. The renderer calls `seek(t)`, screenshots, and moves on.

Every frame is a pure function of time, which buys three things:

- **No timeline to keep in sync.** Change a sentence, re-render, done. There is no keyframe graph drifting out of step with the DOM.
- **Any frame on demand.** `--stills 15` gives you scene 3 without rendering 40 seconds of video to look at it.
- **Layout bugs fail the build.** Before rendering, `render.mjs` seeks to five points in the video and checks every visible element against the 1080x1920 frame. Anything off-frame or overflowing is printed and the render exits non-zero.

## Run it

```bash
npm install
node render.mjs                        # -> output/sample.mp4
node render.mjs --stills 2.8,15,31     # PNG stills, one per scene
node render.mjs --from 9 --to 18 --out output/scene-3.mp4
node render.mjs --fps 60
```

Needs Chrome (defaults to `/usr/bin/google-chrome`, override with `CHROME_PATH`) and `ffmpeg` on PATH. Rendering is about 50ms per frame, so a 40-second short takes under a minute.

## Make the next one

1. **One question with a real answer.** Not a topic — a question someone would type into a search box.
2. **Six beats, about six seconds each:** the hook, the denial ("this is not a bug"), the mechanism, the mechanism landing, the payoff, the rule that follows.
3. **Rewrite the six `<section class="scene">` blocks** and the matching block in `seek()`. `DURATION` is at the top of the script.
4. **Check stills at each beat** before rendering the whole thing. Text that fits at 1080 wide still fails on a phone if it sits under the UI.

The writing is the load-bearing part. The renderer is a weekend. One question per video, real facts, and a look you own are also what separate the channels that survive YouTube's repetitive-content policy from the ones that get demonetised for it.

## Known gaps

- **No audio.** There is no soundtrack or voice track yet; audio is a separate pass.
- **2D only.** HTML and CSS gets you kinetic type, diagrams and charts. It does not get you 3D.
- **No auto-captions.** YouTube's auto-captions will read the on-screen text poorly; burn in captions if the format needs them.

## Fonts

Space Grotesk and JetBrains Mono, both SIL Open Font License 1.1, included as woff2 so the render looks the same on any machine.
