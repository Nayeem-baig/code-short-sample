import React, {useEffect, useRef, useState} from 'react';
import {continueRender, delayRender, useVideoConfig} from 'remotion';
import {getScene} from '../scenes/index.js';

/**
 * Holds one WebGL canvas for the whole render and hands each frame to the
 * scene's update(t). The scene is built once, not per frame: building a
 * three.js scene 1200 times is how a render turns into an hour.
 */
export const Stage = ({scene, t, beats}) => {
  const {width, height} = useVideoConfig();
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [handle] = useState(() => delayRender('three.js scene'));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    const instance = getScene(scene)({canvas: canvasRef.current, width, height, beats});
    sceneRef.current = instance;
    setReady(true);
    return () => {
      instance.dispose();
      sceneRef.current = null;
    };
  }, [scene, width, height, beats]);

  useEffect(() => {
    if (!ready || !sceneRef.current) return;
    sceneRef.current.update(t);
    sceneRef.current.render();
    continueRender(handle);
  }, [ready, t, handle]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
    />
  );
};
