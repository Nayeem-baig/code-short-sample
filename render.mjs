#!/usr/bin/env node
/**
 * render.mjs — turn index.html into an mp4.
 *
 * The page exposes window.seek(t) (seconds) and window.DURATION, so every
 * frame is a pure function of time. That is what makes a code-rendered video
 * cheap to iterate on: change a string, re-render, no timeline editor.
 *
 *   node render.mjs                          # full render -> output/sample.mp4
 *   node render.mjs --fps 60 --out out/x.mp4
 *   node render.mjs --from 9 --to 18         # render one scene only
 *   node render.mjs --stills 2,14,25,37      # single PNG stills, no video
 */
import puppeteer from 'puppeteer-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = HERE;

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const WIDTH = Number(arg('width', 1080));
const HEIGHT = Number(arg('height', 1920));
const FPS = Number(arg('fps', 30));
const OUT = path.resolve(ROOT, arg('out', 'output/sample.mp4'));
const FRAMES = path.resolve(ROOT, arg('frames', 'output/.frames'));
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const stills = arg('stills', '');
const has = (n) => argv.includes(`--${n}`);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    '--font-render-hinting=none',
    '--disable-lcd-text',
    `--window-size=${WIDTH},${HEIGHT}`,
  ],
});

const page = await browser.newPage();
await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
page.on('console', (m) => {
  if (m.type() === 'error') console.error('[page]', m.text());
});
await page.goto('file://' + path.join(ROOT, 'index.html'), { waitUntil: 'load' });
await page.evaluate(() => window.ready);
const duration = await page.evaluate(() => window.DURATION);

/**
 * Fail loudly if any element spills outside the frame or overflows its box.
 * Elements marked .deco (rain, crystals, flowing water) are free to fly off the
 * edge on purpose, and scenes that are not on screen are skipped.
 */
async function layoutCheck() {
  const bad = await page.evaluate((d) => {
    const out = [];
    const W = 1080, H = 1920;
    const probe = [0, d * 0.25, d * 0.5, d * 0.75, d - 0.05];
    for (const t of probe) {
      window.seek(t);
      for (const el of document.querySelectorAll('#stage *')) {
        const cs = getComputedStyle(el);
        if (cs.opacity === '0' || cs.display === 'none') continue;
        // free-floating art is allowed to leave the frame; text and layout are not
        if (el.closest('.deco')) continue;
        const scene = el.closest('.scene');
        if (scene && !scene.classList.contains('on')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) {
          out.push({ t, what: el.id || el.className || el.tagName, edge: 'off-frame', box: [r.left | 0, r.top | 0, r.right | 0, r.bottom | 0] });
        }
        if (el.scrollWidth > el.clientWidth + 2 && cs.overflow !== 'visible') {
          out.push({ t, what: el.id || el.className, edge: 'overflow', sw: el.scrollWidth, cw: el.clientWidth });
        }
      }
    }
    return out;
  }, duration);
  if (bad.length) {
    console.error('layout problems:', JSON.stringify(bad.slice(0, 20), null, 1));
    process.exitCode = 1;
  } else {
    console.log('layout ok');
  }
}

await layoutCheck();

if (stills) {
  fs.mkdirSync(path.resolve(ROOT, 'output'), { recursive: true });
  for (const s of stills.split(',')) {
    const t = Number(s);
    await page.evaluate((tt) => window.seek(tt), t);
    const file = path.resolve(ROOT, `output/still-${String(t).replace('.', '_')}.png`);
    await page.screenshot({ path: file });
    console.log('still', file);
  }
  await browser.close();
  process.exit(process.exitCode || 0);
}

const from = Number(arg('from', 0));
const to = Number(arg('to', duration));
const total = Math.max(1, Math.round((to - from) * FPS));

if (!has('keep')) fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

const started = Date.now();
for (let i = 0; i < total; i++) {
  const t = from + i / FPS;
  await page.evaluate((tt) => window.seek(tt), t);
  await page.screenshot({
    path: path.join(FRAMES, `${String(Math.round(t * FPS)).padStart(5, '0')}.jpg`),
    type: 'jpeg',
    quality: 94,
    optimizeForSpeed: true,
  });
  if (i % 150 === 0) {
    const per = (Date.now() - started) / (i + 1);
    console.log(`frame ${i}/${total}  ${per.toFixed(0)}ms/frame`);
  }
}
await browser.close();

if (has('frames-only')) {
  console.log(`frames ${from}s..${to}s written to ${FRAMES}`);
  process.exit(process.exitCode || 0);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const ff = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-framerate', String(FPS),
  '-i', path.join(FRAMES, '%05d.jpg'),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  '-vf', 'scale=in_range=full:out_range=tv',
  OUT,
], { stdio: 'inherit' });

if (ff.status !== 0) {
  console.error('ffmpeg failed');
  process.exit(1);
}
const bytes = fs.statSync(OUT).size;
console.log(`done ${OUT}  ${(bytes / 1048576).toFixed(1)} MB  ${total} frames @ ${FPS}fps`);
