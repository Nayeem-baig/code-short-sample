/**
 * The worked example: "Why Ramadan moves 11 days earlier every year".
 *
 * A scene module is a plain three.js scene plus one function, update(t), that
 * puts every object and the camera where they belong at second t. Nothing here
 * knows about React or Remotion, which is what makes it reusable: to explain
 * something else, write another module with the same shape and register it in
 * src/scenes/index.js.
 */
import * as THREE from 'three';

const GOLD = 0xffc247;
const ORBIT_R = 26;      // earth's distance from the sun, in scene units
const MOON_ORBIT = 3.2;  // moon's distance from the earth
const MOON_R = 0.42;
const MOON_PERIOD = 11;  // seconds for one lunar month on screen
const TILT = 0.34;       // tilt of the moon's orbital plane, so it reads 3D
const DAYS_LUNAR = 354;
const DAYS_SOLAR = 365;
const GAP_DAYS = DAYS_SOLAR - DAYS_LUNAR;
const YEARS_TO_RESET = 33;

const makeRand = (seed) => {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};

const paint = (w, h, draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const earthTexture = () => paint(512, 256, (ctx, w, h) => {
  const rnd = makeRand(7);
  ctx.fillStyle = '#12375f';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2f6f4e';
  for (let i = 0; i < 24; i++) {
    const cx = rnd() * w;
    const cy = 42 + rnd() * (h - 84);
    const r = 14 + rnd() * 30;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.35) {
      const rr = r * (0.55 + rnd() * 0.75);
      const x = cx + Math.cos(a) * rr * 1.7;
      const y = cy + Math.sin(a) * rr * 0.8;
      if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Polar caps, kept low contrast on purpose: a blown-out white blob is the
  // first thing that looks wrong on a lit sphere.
  const cap = (y0, y1) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(214,232,242,0.55)');
    g.addColorStop(1, 'rgba(214,232,242,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
  };
  cap(0, 30);
  cap(h, h - 30);
});

const moonTexture = () => paint(512, 256, (ctx, w, h) => {
  const rnd = makeRand(19);
  ctx.fillStyle = '#b9bcc4';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 2 + rnd() * 11;
    ctx.fillStyle = `rgba(120,124,136,${0.18 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
});

const glowTexture = () => paint(256, 256, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,236,190,1)');
  g.addColorStop(0.25, 'rgba(255,206,110,0.55)');
  g.addColorStop(0.6, 'rgba(255,176,60,0.14)');
  g.addColorStop(1, 'rgba(255,160,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});

const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function createRamadanScene({canvas, width, height, beats}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,          // software GL: antialiasing costs frames
    preserveDrawingBuffer: true, // Remotion screenshots the canvas
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 600);
  camera.position.set(10, 12, 30);

  // ---- light: one sun, and enough ambient that the dark limb is not a hole --
  const sunLight = new THREE.PointLight(0xfff2d8, 3.4, 0, 0);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x2a3348, 1.1));

  // ---- the sun ---------------------------------------------------------------
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 32, 24),
    new THREE.MeshBasicMaterial({color: 0xffd98a}),
  );
  scene.add(sun);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  }));
  glow.scale.setScalar(15);
  scene.add(glow);

  // ---- stars -----------------------------------------------------------------
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  const rndStars = makeRand(101);
  for (let i = 0; i < starCount; i++) {
    const u = rndStars() * 2 - 1;
    const phi = rndStars() * Math.PI * 2;
    const r = 150 + rndStars() * 120;
    const s = Math.sqrt(1 - u * u);
    starPos[i * 3] = Math.cos(phi) * s * r;
    starPos[i * 3 + 1] = u * r;
    starPos[i * 3 + 2] = Math.sin(phi) * s * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0x9fb2cc, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85,
  })));

  // ---- earth -----------------------------------------------------------------
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.MeshLambertMaterial({map: earthTexture()}),
  );
  earth.position.set(ORBIT_R, 0, 0);
  scene.add(earth);

  // ---- moon ------------------------------------------------------------------
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(MOON_R, 40, 28),
    new THREE.MeshLambertMaterial({
      map: moonTexture(),
      emissive: 0x141c28,   // earthshine: the unlit limb stays readable
      emissiveIntensity: 1,
    }),
  );
  scene.add(moon);

  // the moon's orbital plane, tilted so the orbit reads as a ring in 3D
  const moonPlane = new THREE.Group();
  moonPlane.position.copy(earth.position);
  moonPlane.rotation.x = TILT;
  scene.add(moonPlane);

  const moonOrbitRing = new THREE.Mesh(
    new THREE.RingGeometry(MOON_ORBIT - 0.008, MOON_ORBIT + 0.008, 160),
    new THREE.MeshBasicMaterial({color: 0x6f7d99, transparent: true, opacity: 0.35, side: THREE.DoubleSide}),
  );
  moonOrbitRing.rotation.x = -Math.PI / 2;
  moonPlane.add(moonOrbitRing);

  // ---- twelve lunar months, stacking around the earth ------------------------
  const rings = [];
  for (let i = 0; i < 12; i++) {
    const radius = 1.55 + i * 0.13;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 0.022, 120),
      new THREE.MeshBasicMaterial({color: GOLD, transparent: true, opacity: 0, side: THREE.DoubleSide}),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = (i - 5.5) * 0.055;
    moonPlane.add(ring);
    rings.push(ring);
  }

  // ---- 365 day ticks around the solar orbit ---------------------------------
  const tickGeo = new THREE.BufferGeometry();
  const tickVerts = new Float32Array(DAYS_SOLAR * 2 * 3);
  const tickColors = new Float32Array(DAYS_SOLAR * 2 * 3);
  for (let d = 0; d < DAYS_SOLAR; d++) {
    const a = (d / DAYS_SOLAR) * Math.PI * 2;
    const x = Math.cos(a);
    const z = Math.sin(a);
    tickVerts[d * 6 + 0] = x * (ORBIT_R + 0.9);
    tickVerts[d * 6 + 1] = 0;
    tickVerts[d * 6 + 2] = z * (ORBIT_R + 0.9);
    tickVerts[d * 6 + 3] = x * (ORBIT_R + (d % 5 === 0 ? 1.9 : 1.4));
    tickVerts[d * 6 + 4] = 0;
    tickVerts[d * 6 + 5] = z * (ORBIT_R + (d % 5 === 0 ? 1.9 : 1.4));
  }
  tickGeo.setAttribute('position', new THREE.BufferAttribute(tickVerts, 3));
  tickGeo.setAttribute('color', new THREE.BufferAttribute(tickColors, 3));
  const ticks = new THREE.LineSegments(tickGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0,
  }));
  scene.add(ticks);

  // ---- the 11-day gap, glowing -------------------------------------------------
  const gapStart = -((GAP_DAYS / DAYS_SOLAR) * Math.PI * 2);
  const gap = new THREE.Mesh(
    new THREE.RingGeometry(ORBIT_R - 0.25, ORBIT_R + 0.75, 16, 1, gapStart, Math.abs(gapStart)),
    new THREE.MeshBasicMaterial({
      color: GOLD, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  gap.rotation.x = -Math.PI / 2;
  scene.add(gap);

  // ---- 33 years of Ramadan, walking backwards around the orbit ----------------
  const markers = [];
  for (let k = 0; k < YEARS_TO_RESET; k++) {
    const a = -((k * GAP_DAYS) / DAYS_SOLAR) * Math.PI * 2;
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 10),
      new THREE.MeshBasicMaterial({color: GOLD, transparent: true, opacity: 0}),
    );
    marker.position.set(Math.cos(a) * ORBIT_R, 0, Math.sin(a) * ORBIT_R);
    scene.add(marker);
    markers.push(marker);
  }

  // ---- shots -------------------------------------------------------------------
  const earthPos = earth.position.clone();
  const tmp = new THREE.Vector3();
  const beatIndex = (id) => beats.findIndex((b) => b.id === id);
  const phaseStart = beats[beatIndex('phase')] ? beats[beatIndex('phase')].start : 6;
  const driftStart = beats[beatIndex('drift')] ? beats[beatIndex('drift')].start : 24;
  const driftEnd = beats[beatIndex('drift')] ? beats[beatIndex('drift')].end : 30;

  const moonAngleAt = (t) => Math.PI / 9 + ((t - phaseStart) / MOON_PERIOD) * Math.PI * 2;

  const moonLocalPos = (t) => {
    const a = moonAngleAt(t);
    return new THREE.Vector3(Math.cos(a) * MOON_ORBIT, 0, Math.sin(a) * MOON_ORBIT)
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT);
  };

  const look = new THREE.Vector3();
  const shot = (id, p, t) => {
    const e = easeInOut(p);
    const moonPos = earthPos.clone().add(moonLocalPos(t));
    switch (id) {
      case 'space':
        camera.position.copy(earthPos).add(tmp.set(-4 + e * 1.5, 14 - e * 1.0, 19 - e * 1.5));
        look.copy(earthPos).add(tmp.set(0, -2.4, 0));
        break;
      case 'orbit':
        // edge-on, so the moon's orbit crosses the frame instead of reading as a circle
        camera.position.copy(earthPos).add(tmp.set(0.5 - e * 0.8, 3.5 + e * 0.8, 22 - e * 1.5));
        look.copy(earthPos).add(tmp.set(0, -1.0, 0));
        break;
      case 'phase': {
        // Stand off to the side of the earth-moon line and sweep from crescent
        // to gibbous. Keeping the camera perpendicular to the earth-moon line
        // is what keeps the earth out of the shot.
        const away = moonPos.clone().sub(earthPos).normalize();   // earth -> moon
        const sunDir = moonPos.clone().negate().normalize();      // moon -> sun
        const sPerp = sunDir.clone().sub(away.clone().multiplyScalar(sunDir.dot(away))).normalize();
        const u = new THREE.Vector3().crossVectors(away, sPerp).normalize();
        const alpha = THREE.MathUtils.degToRad(132 - 112 * p);
        const dir = sPerp.clone().multiplyScalar(Math.cos(alpha)).add(u.multiplyScalar(Math.sin(alpha)));
        camera.position.copy(moonPos).add(dir.multiplyScalar(4.2)).add(tmp.set(0, 0.4, 0));
        look.copy(moonPos).add(tmp.set(0, -0.55, 0));
        break;
      }
      case 'rings':
        camera.position.copy(earthPos).add(tmp.set(4 - e * 1, 15 - e * 1.5, 18 - e * 1.5));
        look.copy(earthPos).add(tmp.set(0, -1.0, 0));
        break;
      case 'year':
        camera.position.set(16 - e * 1, 72 + e * 4, 94 + e * 5);
        look.set(16, 0, 0);
        break;
      case 'gap': {
        // low angle: the 11-day band lies in the orbital plane, so seen from
        // near that plane it foreshortens into a short gold sliver instead of
        // a slab across the frame
        camera.position.copy(earthPos).add(tmp.set(2.5 - e * 0.6, 6.5 - e * 1.0, 21 - e * 1.5));
        look.copy(earthPos).add(tmp.set(-0.2, 0.2, -2.0));
        break;
      }
      case 'drift':
        camera.position.set(13, 62 + e * 5, 82 + e * 6);
        look.set(13, 0, 0);
        break;
      case 'cycle':
        camera.position.set(13, 66 + e * 5, 86 + e * 6);
        look.set(13, 0, 0);
        break;
      default: // end
        camera.position.set(13, 70 + e * 8, 90 + e * 10);
        look.set(13, 0, 0);
    }
    camera.lookAt(look);
  };

  const beatAt = (t) => {
    let i = 0;
    for (let k = 0; k < beats.length; k++) if (t >= beats[k].start) i = k;
    const b = beats[i];
    const p = b ? clamp01((t - b.start) / Math.max(0.001, b.end - b.start)) : 0;
    return {id: b ? b.id : 'end', index: i, p, start: b ? b.start : 0, end: b ? b.end : 1};
  };

  // Every value below is computed from t alone, never accumulated frame to
  // frame: Remotion may render any frame in any tab, in any order, so an
  // animation that depends on the previous frame is an animation that breaks.
  const ringsBeat = beats[beatIndex('rings')] || {start: 0, end: 0};
  const ringsEnd = ringsBeat.end;
  const yearStart = beats[beatIndex('year')] ? beats[beatIndex('year')].start : 0;

  const update = (t) => {
    const beat = beatAt(t);
    const p = beat.p;

    // the moon: one lunar month per MOON_PERIOD, phased so the close-up opens
    // on a crescent and closes near full
    moon.position.copy(earthPos).add(moonLocalPos(t));
    moon.rotation.y = -moonAngleAt(t) + Math.PI / 2;
    earth.rotation.y = t * 0.05;

    shot(beat.id, p, t);
    moonOrbitRing.material.opacity = beat.id === 'phase' ? 0 : 0.35;

    // twelve lunar months, one ring per month
    const ringsFade = t < ringsBeat.start ? 0 : beat.id === 'rings' ? 1 : clamp01(1 - (t - ringsEnd) / 0.4);
    rings.forEach((ring, i) => {
      const appear = beat.id === 'rings' ? clamp01((p * 12 - i) / 1.2) : 1;
      ring.material.opacity = appear * ringsFade * 0.85;
    });

    // 365 day ticks
    const ticksOn = beat.index >= beatIndex('year');
    ticks.material.opacity = ticksOn ? 0.9 : 0;
    if (ticksOn) {
      const reveal = beat.id === 'year' ? clamp01(((t - yearStart) / 1.4)) : 1;
      const col = new THREE.Color();
      for (let d = 0; d < DAYS_SOLAR; d++) {
        const on = d / DAYS_SOLAR <= reveal;
        col.set(on ? GOLD : 0x2a3550).multiplyScalar(on ? 1 : 0.55);
        tickColors[d * 6 + 0] = col.r; tickColors[d * 6 + 1] = col.g; tickColors[d * 6 + 2] = col.b;
        tickColors[d * 6 + 3] = col.r; tickColors[d * 6 + 4] = col.g; tickColors[d * 6 + 5] = col.b;
      }
      tickGeo.attributes.color.needsUpdate = true;
    }

    // the 11-day gap
    const gapOn = beat.index >= beatIndex('gap');
    gap.material.opacity = gapOn ? 0.85 + 0.15 * Math.sin(t * 3.4) : 0;

    // 33 markers, one per year, walking backwards around the orbit
    const driftOn = beat.index >= beatIndex('drift');
    const perYear = Math.max(0.05, (driftEnd - driftStart) / (YEARS_TO_RESET + 2));
    markers.forEach((m, k) => {
      let o = 0;
      if (driftOn) {
        o = beat.id === 'drift' ? clamp01((t - driftStart - k * perYear) / 0.3) : 1;
      }
      m.material.opacity = o * 0.95;
      m.scale.setScalar(0.55 + 0.45 * o);
    });
  };

  return {
    update,
    render: () => renderer.render(scene, camera),
    dispose: () => {
      renderer.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
