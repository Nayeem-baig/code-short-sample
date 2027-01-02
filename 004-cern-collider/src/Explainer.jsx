import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import captions from './captions.json';
import {scenes} from './scenes';
import {ThreeStage} from './ThreeStage';
import {Captions} from './components/Captions';
import {Overlay} from './components/Overlay';

export const Explainer = () => {
  const {fps} = useVideoConfig();
  const scene = scenes[captions.scene];
  const beats = captions.lines.map((l) => ({start: l.start, end: l.end, words: l.words}));

  return (
    <AbsoluteFill style={{backgroundColor: '#05060a'}}>
      <ThreeStage scene={scene} beats={beats} total={captions.duration} />
      <Overlay beats={beats} total={captions.duration} />
      {captions.audio
        ? captions.lines.map((l) => (
            <Sequence
              key={l.index}
              from={Math.round(l.start * fps)}
              durationInFrames={Math.max(1, Math.round((l.end - l.start) * fps))}
            >
              <Audio src={staticFile(l.audio)} />
            </Sequence>
          ))
        : null}
      <Captions lines={captions.lines} />
    </AbsoluteFill>
  );
};
