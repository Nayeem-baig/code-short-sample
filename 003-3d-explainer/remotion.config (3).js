import {Config} from '@remotion/cli/config';

// Software WebGL. It is slower than a GPU but it renders the same everywhere,
// including headless Linux boxes and laptops with no usable GL driver.
// If you have a real GPU and want speed, try Config.setChromiumOpenGlRenderer('angle').
Config.setChromiumOpenGlRenderer('swangle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
