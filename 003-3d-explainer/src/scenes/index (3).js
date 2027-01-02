/**
 * The scene registry. Add a module here and it becomes available to the video:
 * a scene module exports create<Name>Scene({canvas, width, height, beats}) and
 * returns {update(t), render(), dispose()}.
 */
import {createRamadanScene} from './ramadan.js';

export const scenes = {
  ramadan: createRamadanScene,
};

export const getScene = (name) => {
  const make = scenes[name];
  if (!make) throw new Error(`unknown scene "${name}" — add it to src/scenes/index.js`);
  return make;
};
