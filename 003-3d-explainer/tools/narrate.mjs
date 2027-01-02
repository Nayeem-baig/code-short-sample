#!/usr/bin/env node
/**
 * narration — voice, timings, and the timeline the video is cut to.
 *
 *   node tools/narrate.mjs            # synthesise any line that has no audio yet
 *   node tools/narrate.mjs --force    # re-synthesise everything
 *
 * Free TTS: edge-tts (Microsoft Edge's neural voices, no key, no account).
 * Needs python3 + `pip install edge-tts`. ffprobe (ffmpeg) is used to measure
 * each line; without it the word timings from edge-tts stand in.
 *
 * Writes:
 *   public/lines/<id>.mp3      one file per narration line
 *   src/data/timeline.json     when each line starts, and when each beat runs
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'script.json'), 'utf8'));
const TMP = path.join(ROOT, '.tts');
const LINES = path.join(ROOT, 'public', 'lines');
const DATA = path.join(ROOT, 'src', 'data');
fs.mkdirSync(TMP, {recursive: true});
fs.mkdirSync(LINES, {recursive: true});
fs.mkdirSync(DATA, {recursive: true});

const force = process.argv.includes('--force');
const run = (cmd, args) => spawnSync(cmd, args, {encoding: 'utf8'});
const has = (cmd) => run('sh', ['-c', `command -v ${cmd}`]).status === 0;

const duration = (file) => {
  if (!has('ffprobe')) return 0;
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  const d = Number((r.stdout || '').trim());
  return Number.isFinite(d) ? d : 0;
};

const stamp = (s) => {
  const [hh, mm, rest] = s.trim().split(':');
  return Number(hh) * 3600 + Number(mm) * 60 + Number(rest.replace(',', '.'));
};

/** edge-tts writes one WebVTT cue per word: that is our fallback timing. */
const readVtt = (file) => {
  if (!fs.existsSync(file)) return [];
  const out = [];
  const blocks = fs.readFileSync(file, 'utf8').split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim() && l.trim() !== 'WEBVTT');
    const cue = lines.find((l) => l.includes('-->'));
    if (!cue) continue;
    const [from, to] = cue.split('-->');
    const text = lines.filter((l) => !l.includes('-->') && !/^\d+$/.test(l.trim())).join(' ').trim();
    if (!text) continue;
    const start = stamp(from);
    const end = stamp(to);
    const words = text.split(/\s+/);
    const step = (end - start) / words.length;
    words.forEach((w, i) => out.push({text: w, start: start + i * step, end: start + (i + 1) * step}));
  }
  return out;
};

const round = (n) => Math.round(n * 1000) / 1000;

let clock = 0;
const lines = [];
const beats = [];
const words = [];

for (const [i, line] of script.lines.entries()) {
  const mp3 = path.join(LINES, `${line.id}.mp3`);
  const vtt = path.join(TMP, `${line.id}.vtt`);
  const txt = path.join(TMP, `${line.id}.txt`);

  const missing = force || !fs.existsSync(mp3) || fs.statSync(mp3).size < 1024;
  if (missing) {
    if (!has('python3')) {
      throw new Error('python3 is needed for edge-tts. Install it, then: pip install edge-tts');
    }
    fs.writeFileSync(txt, line.text, 'utf8');
    let ok = false;
    for (let attempt = 1; attempt <= 4 && !ok; attempt++) {
      const r = run('python3', [
        '-m', 'edge_tts',
        '--voice', script.voice,
        `--rate=${script.rate}`,
        '--file', txt,
        '--write-media', mp3,
        '--write-subtitles', vtt,
      ]);
      ok = r.status === 0 && fs.existsSync(mp3) && fs.statSync(mp3).size > 1024;
      if (!ok) {
        const why = ((r.stderr || r.stdout || '').trim().split('\n').pop() || 'no audio').slice(0, 120);
        console.warn(`  ${line.id} attempt ${attempt} failed: ${why}`);
        run('sleep', [String(attempt * 2)]);
      }
    }
    if (!ok) throw new Error(`edge-tts failed on line ${line.id}. Check your network, or try another voice in script.json.`);
    console.log(`  ${line.id}  ${line.text.slice(0, 48)}…`);
  }

  const local = readVtt(vtt);
  let dur = duration(mp3);
  if (!dur) dur = local.length ? local[local.length - 1].end + 0.45 : 3;
  if (!fs.existsSync(mp3)) throw new Error(`missing audio for ${line.id}: run node tools/narrate.mjs`);

  lines.push({id: line.id, beat: line.beat, text: line.text, stat: line.stat || '', sub: line.sub || '', start: round(clock), dur: round(dur)});
  beats.push({id: line.beat, start: round(clock), end: round(clock + dur + script.gap)});
  for (const w of local) words.push({text: w.text, start: round(clock + w.start), end: round(clock + w.end)});
  clock += dur + script.gap;
}

const total = round(clock - script.gap + script.tail);
const timeline = {
  title: script.title,
  fps: 30,
  duration: total,
  voice: script.voice,
  lines,
  beats,
  words,
};
fs.writeFileSync(path.join(DATA, 'timeline.json'), JSON.stringify(timeline, null, 2) + '\n');
console.log(`timeline: ${total}s, ${lines.length} lines, ${beats.length} beats`);
console.log('next: node tools/timings.mjs   (whisper word timings; optional)');
