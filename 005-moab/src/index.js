import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Explainer} from './Explainer';
import captions from './captions.json';

const FPS = 30;

const Root = () => (
  <Composition
    id="Explainer"
    component={Explainer}
    durationInFrames={Math.ceil(captions.duration * FPS)}
    fps={FPS}
    width={1080}
    height={1920}
  />
);

registerRoot(Root);
