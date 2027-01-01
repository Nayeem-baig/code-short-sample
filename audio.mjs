#!/usr/bin/env node
/**
 * audio.mjs — narration for the short, and the timings that come out of it.
 *
 * Free TTS: edge-tts (Microsoft Edge's neural voices, no API key, no account).
 * Every line is synthesised separately, measured with ffprobe, and then the
 * scene lengths are recomputed to fit the voice instead of the other way round.
 * The result is written where the page and the renderer both read it:
 *
 *   audio/timings.js   window.SCRIPT + window.TIMINGS (scene starts, captions)
 *   audio/narration.wav  one mono track, each line at its exact offset
 *
 *   node audio.mjs                # synthesise everything
 *   node audio.mjs --voice en-US-ChristopherNeural
 *   node audio.mjs --force        # re-synthesise lines that already exist
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);

const script = JSON.parse(fs.readFileSync(path.join(HERE, 'script.json'), 'utf8'));
const VOICE = arg('voice', script.voice || 'en-US-GuyNeural');
const RATE = arg('rate', script.rate || '+8%');
const TAIL = Number(script.tail ?? 0.55);
const AUDIO = HERE;                       // flat repo: timings.js, narration.wav, line mp3s at the root
const TMP = path.join(AUDIO, '.tts');
fs.mkdirSync(TMP, { recursive: true });

/** Voice rotation: if one voice fails at the service, fall back down the list. */
const VOICES = [VOICE, 'en-US-GuyNeural', 'en-US-ChristopherNeural', 'en-US-EricNeural', 'en-GB-RyanNeural', 'en-US-AvaNeural'];

const dur = (file) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const d = Number((r.stdout || '').trim());
  return Number.isFinite(d) && d > 0 ? d : 0;
};

function synth(text, out) {
  const txt = path.join(TMP, path.basename(out) + '.txt');
  fs.writeFileSync(txt, text, 'utf8');
  for (const voice of VOICES) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = spawnSync('python3', ['-m', 'edge_tts', '--voice', voice, `--rate=${RATE}`, '--file', txt, '--write-media', out], { encoding: 'utf8' });
      const d = dur(out);
      if (r.status === 0 && d > 0.2) return { voice, dur: d };
      const why = (r.stderr || '').split('\n').filter((l) => l.trim()).slice(-1)[0] || 'no audio';
      console.warn(`  ${voice} attempt ${attempt} failed: ${why}`);
      spawnSync('sleep', ['1']);
    }
  }
  throw new Error(`TTS failed for: ${text.slice(0, 60)}…`);
}

// ---- 1. synthesise every line ------------------------------------------------
const scenes = script.scenes;
let n = 0;
const measured = [];
for (const [si, scene] of scenes.entries()) {
  const lines = scene.lines || [];
  for (const [li, line] of lines.entries()) {
    const file = path.join(AUDIO, `line-${String(si).padStart(2, '0')}-${li}.mp3`);
    let d = dur(file);
    if (has('force') || !d) {
      const r = synth(line.text, file);
      d = r.dur;
      n++;
      console.log(`  ${path.basename(file)}  ${d.toFixed(2)}s  ${r.voice}`);
    }
    measured.push({ si, li, file, dur: d, at: line.at ?? 0.4 });
  }
}

// ---- 2. re-time the scenes so the voice fits ---------------------------------
let clock = 0;
const timeline = [];
for (const [si, scene] of scenes.entries()) {
  const lines = measured.filter((m) => m.si === si);
  const need = lines.length ? Math.max(...lines.map((m) => m.at + m.dur)) + TAIL : scene.min;
  const d = Math.max(scene.min ?? 6, need);
  timeline.push({ id: scene.id, start: +clock.toFixed(3), dur: +d.toFixed(3) });
  clock += d;
}
const total = +clock.toFixed(3);

// ---- 3. captions, absolute on the timeline -----------------------------------
const caps = [];
for (const [si, scene] of scenes.entries()) {
  const base = timeline[si].start;
  for (const c of scene.caps || []) caps.push({ t: +(base + c.at).toFixed(2), text: c.text });
}

// ---- 4. one narration track, lines at exact offsets --------------------------
// No silent base track: an infinite anullsrc source makes amix run forever and
// loudnorm then measures the whole of it. Mix the lines, then pad to length.
const args = ['-y', '-loglevel', 'error'];
for (const m of measured) args.push('-i', m.file);
const chains = measured.map((m, i) => {
  const ms = Math.round((timeline[m.si].start + m.at) * 1000);
  return `[${i}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono,adelay=${ms}:all=1[a${i}]`;
});
const mixIn = measured.map((_, i) => `[a${i}]`).join('');
const filter = `${chains.join(';')};${mixIn}amix=inputs=${measured.length}:normalize=0:duration=longest,`
  + `apad=whole_dur=${total},loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${(total - 0.6).toFixed(2)}:d=0.6[a]`;
const wav = path.join(AUDIO, 'narration.wav');
const ff = spawnSync('ffmpeg', [...args, '-filter_complex', filter, '-map', '[a]', '-c:a', 'pcm_s16le', wav], { encoding: 'utf8' });
if (ff.status !== 0) { console.error(ff.stderr); process.exit(1); }

// ---- 5. hand it to the page --------------------------------------------------
fs.writeFileSync(path.join(AUDIO, 'timings.js'),
  `// generated by audio.mjs — do not edit by hand\nwindow.SCRIPT = ${JSON.stringify(script)};\nwindow.TIMINGS = ${JSON.stringify({ duration: total, scenes: timeline, caps }) };\n`);

console.log(`\n${n} lines synthesised, ${measured.length} total`);
console.log(timeline.map((s) => `${s.id.padEnd(9)} ${s.start.toFixed(2)}s +${s.dur.toFixed(2)}s`).join('\n'));
console.log(`duration ${total.toFixed(2)}s -> audio/timings.js, audio/narration.wav`);
