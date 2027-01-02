import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';

const GOLD = '#ffc24a';
const MUTED = 'rgba(214,228,246,0.62)';
const FONT = 'Helvetica Neue, Helvetica, Arial, sans-serif';

const wordTime = (beat, re, fallback) => {
  const hit = (beat.words || []).find((w) => re.test(w.w));
  return hit ? hit.s : fallback;
};

const Label = ({children, style}) => (
  <div
    style={{
      fontFamily: FONT,
      fontWeight: 700,
      letterSpacing: 4,
      textTransform: 'uppercase',
      fontSize: 24,
      color: MUTED,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Overlay = ({beats, total}) => {
  const frame = useCurrentFrame();
  const {fps, height, width} = useVideoConfig();
  const t = frame / fps;

  const b = beats;
  const inAct = (i, fade = 0.45) => t >= b[i].start - 0.05 && t < b[i].end;

  const tNineteen = wordTime(b[6], /nineteen/i, b[6].start);
  const tGravity = wordTime(b[7], /gravity/i, b[7].start);
  const count = Math.min(19, Math.max(0, Math.floor((t - tNineteen) / 0.085)));
  const counted = t >= tNineteen && count === 19;

  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      {/* ring */}
      {inAct(0) && (
        <div style={{position: 'absolute', top: height * 0.13, width: '100%', textAlign: 'center'}}>
          <Label>Large Hadron Collider · 27 km</Label>
        </div>
      )}

      {/* collide */}
      {inAct(1) && (
        <div style={{position: 'absolute', top: height * 0.13, width: '100%', textAlign: 'center'}}>
          <Label>13.6 TeV · head-on</Label>
        </div>
      )}

      {/* detector */}
      {inAct(2) && (
        <div style={{position: 'absolute', top: height * 0.13, width: '100%', textAlign: 'center'}}>
          <Label>event display · 40 MHz</Label>
        </div>
      )}

      {/* scale */}
      {inAct(3) && (
        <div
          style={{
            position: 'absolute',
            top: height * 0.13,
            width: '100%',
            textAlign: 'center',
            fontWeight: 700,
            fontSize: 64,
            color: '#eaf4ff',
            letterSpacing: -1,
          }}
        >
          {t < b[3].start + 2.4 ? '10\u207b\u00b9\u2070 m' : '10\u207b\u00b9\u2079 m'}
        </div>
      )}

      {/* debris */}
      {inAct(4) && (
        <div style={{position: 'absolute', top: height * 0.13, width: '100%', textAlign: 'center'}}>
          <Label style={{color: GOLD, opacity: 0.9}}>2012 · the Higgs</Label>
        </div>
      )}

      {/* hole */}
      {t >= b[5].start && t < b[8].start && (
        <div style={{position: 'absolute', top: height * 0.1, width: '100%', textAlign: 'center'}}>
          {t < b[7].start - 0.1 ? (
            <>
              <div
                style={{
                  fontSize: 190,
                  fontWeight: 800,
                  color: GOLD,
                  letterSpacing: -8,
                  lineHeight: 1,
                  opacity: counted ? 1 : 0.9,
                }}
              >
                {count}
              </div>
              <Label style={{marginTop: 18}}>numbers nobody can derive</Label>
            </>
          ) : (
            <div
              style={{
                fontSize: 54,
                fontWeight: 700,
                color: '#eaf4ff',
                opacity: t >= tGravity ? 1 : 0.25,
              }}
            >
              gravity: not in the theory
            </div>
          )}
        </div>
      )}

      {/* strings */}
      {inAct(8) && (
        <div
          style={{
            position: 'absolute',
            top: height * 0.14,
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            padding: '0 7%',
            boxSizing: 'border-box',
          }}
        >
          <Label style={{color: GOLD, opacity: t >= wordTime(b[8], /strings/i, b[8].start) ? 1 : 0.2}}>
            string theory
          </Label>
          <Label style={{opacity: t >= wordTime(b[8], /mandela/i, b[8].start) ? 1 : 0.2}}>
            mandela effects
          </Label>
        </div>
      )}

      {/* end card */}
      {t >= b[9].start && (
        <div
          style={{
            position: 'absolute',
            top: height * 0.12,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: 66,
              fontWeight: 800,
              color: '#ffffff',
              letterSpacing: -1.5,
              lineHeight: 1.1,
              opacity: Math.min(1, (t - b[9].start) / 0.5),
            }}
          >
            Same gap.
            <br />
            <span style={{color: GOLD}}>Different filling.</span>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
