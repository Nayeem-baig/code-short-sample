import React, {useEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';

// Mounts one three.js scene and keeps it a pure function of time: every frame
// calls scene.update(t), which must set all state from t alone, because
// Remotion seeks frames in parallel tabs and out of order.
//
// The renderer is created lazily on the first frame rather than on mount:
// layout effects run before the mount effect, so a still (a single frame)
// would otherwise draw once into an empty scene.
export const ThreeStage = ({scene, beats, total}) => {
  const {width, height, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const canvas = useRef(null);
  const ctx = useRef(null);
  const painted = useRef(false);
  const [handle] = useState(() => delayRender('three-stage first paint'));

  const build = () => {
    if (ctx.current) return ctx.current;
    const renderer = new THREE.WebGLRenderer({
      canvas: canvas.current,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x05060a, 1);
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 4000);
    const three = new THREE.Scene();
    const c = {THREE, renderer, camera, scene: three, width, height, beats, total, objects: {}};
    scene.setup(c);
    c.acts = scene.acts(beats, total);
    ctx.current = c;
    return c;
  };

  useEffect(() => {
    const c = build();
    scene.update(frame / fps, c);
    c.renderer.render(c.scene, c.camera);
    if (!painted.current) {
      painted.current = true;
      continueRender(handle);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame, fps]);

  useEffect(() => {
    return () => {
      if (ctx.current) {
        scene.dispose && scene.dispose(ctx.current);
        ctx.current.renderer.dispose();
        ctx.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AbsoluteFill>
      <canvas ref={canvas} style={{width: '100%', height: '100%'}} />
    </AbsoluteFill>
  );
};
