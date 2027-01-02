import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';

const GOLD = '#ffc24a';

export const Captions = ({lines}) => {
  const frame = useCurrentFrame();
  const {fps, height} = useVideoConfig();
  const t = frame / fps;
  const line = lines.find((l) => t >= l.start && t < l.end) || lines[lines.length - 1];
  if (!line) return null;

  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center'}}>
      <div
        style={{
          position: 'absolute',
          top: height * 0.76,
          width: '82%',
          textAlign: 'center',
          fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif',
          fontSize: 56,
          lineHeight: 1.28,
          fontWeight: 700,
          letterSpacing: -0.5,
        }}
      >
        {line.words.map((w, i) => {
          const on = t >= w.s && t < w.e + 0.06;
          const past = t >= w.e;
          return (
            <span
              key={i}
              style={{
                color: on ? GOLD : '#ffffff',
                opacity: on ? 1 : past ? 0.92 : 0.42,
                display: 'inline-block',
                marginRight: 14,
              }}
            >
              {w.w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
