#!/usr/bin/env node
/**
 * timings — word-level captions from whisper.cpp.
 *
 *   node tools/timings.mjs
 *
 * This is the optional half of the pipeline. It installs whisper.cpp and the
 * base.en model on first run (needs cmake + a C++ toolchain), transcribes each
 * narration line, and writes src/data/captions.json. The render does not need
 * whisper: if this script cannot run, captions fall back to the TTS word
 * boundaries already in timeline.json and the video still renders.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'src', 'data');
const LINES = path.join(ROOT, 'public', 'lines');
const WHISPER = path.join(ROOT, 'whisper.cpp');
const timeline = JSON.parse(fs.readFileSync(path.join(DATA, 'timeline.json'), 'utf8'));
const round = (n) => Math.round(n * 1000) / 1000;

const fallback = (why) => {
  fs.writeFileSync(
    path.join(DATA, 'captions.json'),
    JSON.stringify({source: `tts word boundaries (${why})`, words: timeline.words}, null, 2) + '\n',
  );
  console.log(`captions: fell back to TTS word boundaries — ${why}`);
};

try {
  const mod = await import('@remotion/install-whisper-cpp');
  const api = mod.default && mod.default.installWhisperCpp ? mod.default : mod;
  const {installWhisperCpp, downloadWhisperModel, transcribe} = api;
  const version = '1.5.5'; // whisper.cpp release the Remotion helpers are tested against
  await installWhisperCpp({to: WHISPER, version, printOutput: false});
  await downloadWhisperModel({model: 'base.en', folder: WHISPER, printOutput: false});

  const words = [];
  const WAV = path.join(ROOT, '.tts');
  fs.mkdirSync(WAV, {recursive: true});
  for (const line of timeline.lines) {
    // whisper.cpp only eats 16kHz mono wav
    const inputPath = path.join(WAV, `${line.id}.wav`);
    const conv = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(LINES, `${line.id}.mp3`), '-ar', '16000', '-ac', '1', inputPath]);
    if (conv.status !== 0) throw new Error(`ffmpeg could not convert ${line.id}.mp3 to wav`);
    const out = await transcribe({
      inputPath,
      whisperPath: WHISPER,
      whisperCppVersion: version,
      model: 'base.en',
      tokenLevelTimestamps: true,
      printOutput: false,
    });
    for (const item of out.transcription) {
      for (const token of item.tokens || []) {
        const text = token.text.trim();
        // whisper emits special tokens like [_BEG_] and [_TT_300]; they are
        // timestamps, not words, and must never reach a caption
        if (!text || /^\[.*\]$/.test(text)) continue;
        const start = round(line.start + token.offsets.from / 1000);
        const end = round(line.start + token.offsets.to / 1000);
        // whisper emits punctuation as its own token; glue it to the word before
        // it so captions read "next, about" and not "next , about"
        if (/^[.,!?;:'")\]]+$/.test(text) && words.length) {
          const prev = words[words.length - 1];
          prev.text += text;
          prev.end = Math.max(prev.end, end);
          continue;
        }
        words.push({text, start, end});
      }
    }
    console.log(`  ${line.id}  ${words.length} words so far`);
  }
  if (!words.length) throw new Error('whisper returned no tokens');
  fs.writeFileSync(
    path.join(DATA, 'captions.json'),
    JSON.stringify({source: `whisper.cpp ${version} base.en`, words}, null, 2) + '\n',
  );
  console.log(`captions: ${words.length} words from whisper.cpp`);
} catch (err) {
  fallback((err && err.message ? err.message : String(err)).split('\n')[0].slice(0, 160));
}
