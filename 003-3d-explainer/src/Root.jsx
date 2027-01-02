import {Composition} from 'remotion';
import {Explainer} from './Explainer.jsx';
import timeline from './data/timeline.json';

/**
 * One composition, sized from the timeline that tools/narrate.mjs wrote.
 * 1080x1920 at 30fps: the vertical short format.
 */
export const RemotionRoot = () => (
  <Composition
    id="Explainer"
    component={Explainer}
    durationInFrames={Math.ceil(timeline.duration * timeline.fps)}
    fps={timeline.fps}
    width={1080}
    height={1920}
  />
);
