#!/usr/bin/env python3
"""
Turn src/narration.txt into audio + word timings.

  pip3 install edge-tts
  npm run narration

Writes public/audio/line-NN.mp3 (one file per line, played back in order by the
composition) and src/captions.json (line and word timings, in seconds).

Captions are committed to the repo, so rendering never needs this step. Only run
it when the script text changes.
"""
import asyncio, json, os, sys
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts is not installed. Run: pip3 install edge-tts")

SCENE = os.environ.get("SCENE", "moab")   # must match a key in src/scenes/index.js
VOICE = os.environ.get("VOICE", "en-US-AndrewNeural")
RATE = os.environ.get("RATE", "-4%")
PAD = 0.45          # seconds of silence held after the last word of a line
TICK = 10_000_000   # edge-tts reports offsets in 100ns units

ROOT = Path(__file__).resolve().parent.parent
TEXT = ROOT / "src" / "narration.txt"
AUDIO = ROOT / "public" / "audio"
OUT = ROOT / "src" / "captions.json"


def spread(text, start, end):
    """Fallback: spread a sentence across its words by character weight."""
    words = text.split()
    total = sum(len(w) + 1 for w in words)
    out, cursor = [], start
    for w in words:
        share = (len(w) + 1) / total
        out.append({"w": w, "s": round(cursor, 3), "e": round(cursor + share * (end - start), 3)})
        cursor += share * (end - start)
    return out


async def speak(text, path):
    comm = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words, chunks, sentence = [], [], None
    async for part in comm.stream():
        if part["type"] == "audio":
            chunks.append(part["data"])
        elif part["type"] == "WordBoundary":
            start = part["offset"] / TICK
            words.append({
                "w": part["text"],
                "s": round(start, 3),
                "e": round(start + part["duration"] / TICK, 3),
            })
        elif part["type"] == "SentenceBoundary":
            start = part["offset"] / TICK
            sentence = (start, start + part["duration"] / TICK)
    path.write_bytes(b"".join(chunks))
    if not words and sentence:
        words = spread(text, *sentence)
    return words


async def main():
    lines = [l.strip() for l in TEXT.read_text().splitlines() if l.strip()]
    AUDIO.mkdir(parents=True, exist_ok=True)
    for old in AUDIO.glob("line-*.mp3"):
        old.unlink()

    clock, out = 0.0, []
    for i, text in enumerate(lines, 1):
        path = AUDIO / f"line-{i:02d}.mp3"
        words = None
        for attempt in range(5):
            try:
                words = await speak(text, path)
                break
            except Exception as e:
                wait = 1.5 * (attempt + 1)
                print(f"  line {i:02d} attempt {attempt + 1} failed ({type(e).__name__}), retry in {wait:.1f}s")
                await asyncio.sleep(wait)
        if words is None:
            sys.exit(f"narration failed for line {i}: {text}")
        tokens = text.split()
        if len(tokens) == len(words):
            for tok, w in zip(tokens, words):
                w["w"] = tok
        if not words:
            sys.exit(f"no word timings came back for line {i}: {text}")
        start, end = clock, clock + words[-1]["e"] + PAD
        for w in words:
            w["s"] = round(w["s"] + start, 3)
            w["e"] = round(w["e"] + start, 3)
        out.append({
            "index": i,
            "text": text,
            "audio": f"audio/line-{i:02d}.mp3",
            "start": round(start, 3),
            "end": round(end, 3),
            "words": words,
        })
        clock = end
        print(f"  line {i:02d}  {start:5.2f} - {end:5.2f}  {len(words):2d} words")

    data = {
        "scene": SCENE,
        "audio": True,
        "voice": VOICE,
        "rate": RATE,
        "fps": 30,
        "duration": round(clock, 3),
        "lines": out,
    }
    OUT.write_text(json.dumps(data, indent=2) + "\n")
    print(f"\ntotal {clock:.2f}s -> {OUT.relative_to(ROOT)}")


asyncio.run(main())
