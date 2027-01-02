import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import timeline from './data/timeline.json';
import captions from './data/captions.json';
import {Stage} from './three/Stage.jsx';
import {Captions} from './Captions.jsx';

const CREAM = '#f4ecdc';
const GOLD = '#ffc247';
const MUTED = '#8fa0b8';
const FONT = '"Space Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

const beatAt = (t) => {
  let i = 0;
  for (let k = 0; k < timeline.beats.length; k++) if (t >= timeline.beats[k].start) i = k;
  const b = timeline.beats[i];
  return {...b, index: i, p: clamp01((t - b.start) / Math.max(0.001, b.end - b.start))};
};

export const Explainer = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  // The font has to be loaded before the first frame is screenshotted, or the
  // opening frames render in a fallback face.
  const [handle] = useState(() => delayRender('Space Grotesk'));
  useEffect(() => {
    const face = new FontFace('Space Grotesk', `url(${staticFile('fonts/space-grotesk-latin.woff2')})`, {
      weight: '300 700',
    });
    face
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
  }, [handle]);

  const beat = beatAt(t);
  const line = timeline.lines[beat.index] || timeline.lines[timeline.lines.length - 1];
  const isEnd = beat.id === 'end';

  const statIn = interpolate(t, [beat.start, beat.start + 0.5], [0, 1], {extrapolateRight: 'clamp'});
  const statOut = interpolate(t, [beat.end - 0.45, beat.end], [1, 0], {extrapolateLeft: 'clamp'});
  const statOpacity = clamp01(statIn) * clamp01(statOut);

  const endIn = isEnd ? clamp01((t - beat.start) / 1.2) : 0;

  return (
    <AbsoluteFill style={{backgroundColor: '#05070d', fontFamily: FONT}}>
      <Stage scene="ramadan" t={t} beats={timeline.beats} />

      {/* vignette: keeps the eye on the middle of a vertical frame */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(120% 80% at 50% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 100%)',
          pointerEvents: 'none',
        }}
      />

      {!isEnd && line.stat ? (
        <div style={{position: 'absolute', left: 88, bottom: 430, opacity: statOpacity}}>
          <div style={{width: 92, height: 6, background: GOLD, marginBottom: 26}} />
          <div style={{fontSize: 128, fontWeight: 700, color: CREAM, letterSpacing: -3, lineHeight: 1}}>
            {line.stat}
          </div>
          <div style={{fontSize: 40, fontWeight: 500, color: MUTED, marginTop: 18, letterSpacing: 1}}>
            {line.sub}
          </div>
        </div>
      ) : null}

      {isEnd ? (
        <AbsoluteFill
          style={{
            backgroundColor: `rgba(5,7,13,${0.9 * endIn})`,
            display: 'flex',
            justifyContent: 'center',
            padding: '0 96px',
            opacity: endIn,
          }}
        >
          <div style={{marginTop: 620}}>
            <div style={{fontSize: 30, fontWeight: 500, color: GOLD, letterSpacing: 6, marginBottom: 34}}>
              WHY RAMADAN MOVES
            </div>
            <div style={{fontSize: 86, fontWeight: 700, color: CREAM, lineHeight: 1.08, letterSpacing: -2}}>
              11 days earlier, every year.
            </div>
            <div style={{fontSize: 44, fontWeight: 500, color: MUTED, marginTop: 40}}>Same moon. Different clock.</div>
            <div style={{fontSize: 26, fontWeight: 500, color: '#5c6b84', marginTop: 120, letterSpacing: 2}}>
              SAMPLE 003 · REMOTION + THREE.JS + WHISPER.CPP
            </div>
          </div>
        </AbsoluteFill>
      ) : null}

      {isEnd ? null : <Captions t={t} words={captions.words || []} fallback={line.text} />}

      {timeline.lines.map((l) => (
        <Sequence
          key={l.id}
          from={Math.round(l.start * fps)}
          durationInFrames={Math.ceil(l.dur * fps) + 4}
          layout="none"
        >
          <Audio src={staticFile(`lines/${l.id}.mp3`)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
