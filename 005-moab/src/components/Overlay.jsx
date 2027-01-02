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

const Top = ({children, top = 0.115}) => (
  <div style={{position: 'absolute', top: `calc(${top * 100}% )`, width: '100%', textAlign: 'center'}}>
    {children}
  </div>
);

export const Overlay = ({beats, total}) => {
  const frame = useCurrentFrame();
  const {fps, height} = useVideoConfig();
  const t = frame / fps;

  const b = beats;
  const inAct = (i) => t >= b[i].start - 0.02 && t < b[i].end;

  const tBurst = wordTime(b[3], /bursts/i, b[3].start + 1.2);
  const tKm = wordTime(b[4], /kilometre/i, b[4].start + 1.4);
  const tTwice = wordTime(b[6], /twice/i, b[6].start + 2.2);
  const tNot = wordTime(b[7], /not/i, b[7].start + 0.6);
  const tHiroshima = wordTime(b[8], /hiroshima/i, b[8].start + 1.8);
  const tMessage = wordTime(b[9], /message/i, b[9].start + 2.4);

  const appear = (at, dur = 0.45) => Math.min(1, Math.max(0, (t - at) / dur));

  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      {/* 0 · island */}
      {inAct(0) && (
        <Top>
          <Label>01 Jan 2027 · Strait of Hormuz</Label>
        </Top>
      )}

      {/* 1 · the bomb */}
      {inAct(1) && (
        <Top top={0.075}>
          <div style={{fontSize: 52, fontWeight: 800, color: '#eaf4ff', letterSpacing: -1}}>
            GBU-43/B
          </div>
          <Label style={{marginTop: 6, color: GOLD}}>MOAB</Label>
          <div style={{marginTop: 16, fontSize: 24, fontWeight: 600, color: MUTED, letterSpacing: 1}}>
            9,850 kg · 8,500 kg of H-6
          </div>
        </Top>
      )}

      {/* 2 · the drop */}
      {inAct(2) && (
        <Top>
          <Label>MC-130J · airdrop</Label>
        </Top>
      )}

      {/* 3 · airburst */}
      {inAct(3) && (
        <Top>
          <div
            style={{
              fontSize: 52,
              fontWeight: 800,
              color: '#eaf4ff',
              letterSpacing: -0.5,
              opacity: t < tBurst ? 0.35 : 1,
            }}
          >
            AIRBURST
          </div>
          <Label style={{marginTop: 12, color: GOLD, opacity: t < tBurst ? 0 : 1}}>
            not a crater
          </Label>
        </Top>
      )}

      {/* 4 · a kilometre */}
      {inAct(4) && (
        <Top>
          <div style={{fontSize: 54, fontWeight: 800, color: GOLD, letterSpacing: -1}}>
            {t < tKm ? 'radius' : '≈ 1 km'}
          </div>
          <Label style={{marginTop: 12}}>everything above ground</Label>
        </Top>
      )}

      {/* 5 · farsi island */}
      {inAct(5) && (
        <>
          <Top>
            <div style={{fontSize: 46, fontWeight: 800, color: '#eaf4ff', letterSpacing: -0.5}}>
              Farsi Island
            </div>
            <Label style={{marginTop: 10, color: GOLD}}>IRGC naval outpost</Label>
          </Top>
          <div
            style={{
              position: 'absolute',
              top: '62%',
              width: '100%',
              textAlign: 'center',
            }}
          >
            <Label>0.25 km² · flat · 4 m high</Label>
          </div>
        </>
      )}

      {/* 6 · two uses */}
      {inAct(6) && (
        <div style={{position: 'absolute', top: '40%', width: '100%'}}>
          {[
            {x: 14, year: '2003', what: 'built', lit: true},
            {x: 50, year: '2017', what: 'Afghanistan', lit: t > tTwice - 0.9},
            {x: 86, year: '2027', what: 'Iran', lit: t > tTwice - 0.1},
          ].map((m) => (
            <div
              key={m.year}
              style={{
                position: 'absolute',
                left: `${m.x}%`,
                transform: 'translateX(-50%)',
                textAlign: 'center',
                opacity: m.lit ? 1 : 0.3,
              }}
            >
              <div
                style={{
                  fontSize: 44,
                  fontWeight: 800,
                  color: m.year === '2027' ? GOLD : '#eaf4ff',
                  letterSpacing: -0.5,
                }}
              >
                {m.year}
              </div>
              <Label style={{marginTop: 6, fontSize: 19}}>{m.what}</Label>
            </div>
          ))}
        </div>
      )}

      {/* 7 · not a penetrator */}
      {inAct(7) && (
        <>
          <div
            style={{
              position: 'absolute',
              top: '30%',
              left: '4%',
              width: '40%',
              textAlign: 'center',
              opacity: t < tNot ? 0.4 : 1,
            }}
          >
            <div style={{fontSize: 30, fontWeight: 800, color: GOLD, letterSpacing: -0.5}}>MOAB</div>
            <Label style={{marginTop: 6, fontSize: 18}}>surface blast</Label>
          </div>
          <div
            style={{
              position: 'absolute',
              top: '30%',
              right: '4%',
              width: '40%',
              textAlign: 'center',
              opacity: t < tNot ? 0.15 : 1,
            }}
          >
            <div style={{fontSize: 30, fontWeight: 800, color: '#dfe9f7', letterSpacing: -0.5}}>
              GBU-57
            </div>
            <Label style={{marginTop: 6, fontSize: 18}}>60 m into rock</Label>
          </div>
          {[
            {t: '43%', label: '0'},
            {t: '56%', label: '30 m'},
            {t: '69%', label: '60 m'},
          ].map((m) => (
            <div
              key={m.label}
              style={{
                position: 'absolute',
                top: m.t,
                right: '4%',
                transform: 'translateY(-50%)',
                fontSize: 19,
                fontWeight: 700,
                color: MUTED,
                letterSpacing: 1,
              }}
            >
              {m.label}
            </div>
          ))}

        </>
      )}

      {/* 8 · the scale */}
      {inAct(8) && (
        <>
          <div
            style={{
              position: 'absolute',
              top: '55%',
              left: '14%',
              textAlign: 'left',
              transform: 'translateY(-100%)',
            }}
          >
            <div style={{fontSize: 38, fontWeight: 800, color: GOLD}}>11 t</div>
            <Label style={{marginTop: 2, fontSize: 17}}>MOAB</Label>
          </div>
          <div
            style={{
              position: 'absolute',
              top: '18%',
              right: '6%',
              textAlign: 'right',
              opacity: t < tHiroshima ? 0.2 : 1,
            }}
          >
            <div style={{fontSize: 38, fontWeight: 800, color: '#dfe9f7'}}>15,000 t</div>
            <Label style={{marginTop: 2, fontSize: 17}}>Hiroshima · ×1,360</Label>
          </div>
        </>
      )}

      {/* 9 · end */}
      {inAct(9) && (
        <Top top={0.13}>
          <div
            style={{
              fontSize: 62,
              fontWeight: 800,
              color: '#ffffff',
              letterSpacing: -1.5,
              lineHeight: 1.1,
              opacity: appear(b[9].start, 0.5),
            }}
          >
            The blast
            <br />
            <span style={{color: GOLD, opacity: appear(b[9].start + 1.0, 0.6)}}>is the message.</span>
          </div>
        </Top>
      )}
    </AbsoluteFill>
  );
};
