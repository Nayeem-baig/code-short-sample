import React, {useMemo} from 'react';

const CREAM = '#f4ecdc';
const GOLD = '#ffc247';

/**
 * Word-synced captions. The words come from captions.json (whisper.cpp), and
 * if that file only has TTS boundaries the caption still works: the words are
 * the same, only the timing is coarser.
 */
export const Captions = ({t, words, fallback}) => {
  const chunks = useMemo(() => {
    const out = [];
    let cur = [];
    for (const w of words) {
      if (cur.length && (w.end - cur[0].start > 2.4 || cur.length >= 5)) {
        out.push(cur);
        cur = [];
      }
      cur.push(w);
    }
    if (cur.length) out.push(cur);
    return out.map((ws) => ({words: ws, start: ws[0].start, end: ws[ws.length - 1].end}));
  }, [words]);

  if (!words.length) {
    if (!fallback) return null;
    return (
      <div style={box}>
        <div style={{fontSize: 48, fontWeight: 700, color: CREAM, textAlign: 'center'}}>{fallback}</div>
      </div>
    );
  }

  const chunk = chunks.find((c) => t >= c.start - 0.06 && t <= c.end + 0.34);
  if (!chunk) return null;

  return (
    <div style={box}>
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 2}}>
        {chunk.words.map((w, i) => {
          const on = t >= w.start && t < w.end;
          return (
            <span
              key={i}
              style={{
                fontSize: 50,
                fontWeight: 700,
                lineHeight: 1.25,
                color: on ? GOLD : CREAM,
                opacity: on ? 1 : 0.82,
                textShadow: '0 2px 20px rgba(0,0,0,0.85)',
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const box = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 190,
  padding: '0 90px',
  display: 'flex',
  justifyContent: 'center',
};
