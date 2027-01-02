import * as THREE from 'three';

/*
 * CERN / Large Hadron Collider explainer.
 *
 * One scene, seven shots, cut on the narration lines:
 *   ring      a proton doing laps of the 27 km ring
 *   collide   a second proton, head-on, the flash
 *   detector  the collision seen as an event display
 *   scale     energy buys distance: zoom from atom to quark
 *   debris    particles condensing out, the Higgs in gold
 *   hole      the theory tears open: 19 numbers, no gravity
 *   strings   two ways of filling the gap
 *
 * update(t) must be a pure function of t: Remotion seeks frames out of order.
 */

const GOLD = 0xffc24a;
const CYAN = 0x54ccff;
const STEEL = 0x5f83b8;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => {
  const p = clamp01(x);
  return p * p * (3 - 2 * p);
};
const lerp = (a, b, p) => a + (b - a) * p;
const on = (t, a, b, f = 0.4) => (t >= a && t < b ? ease((t - a) / f) : 0);

const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

// every child carries its intended opacity in userData.baseOpacity so a whole
// group can be faded as one.
function fade(group, a) {
  group.visible = a > 0.004;
  if (!group.visible) return;
  group.traverse((o) => {
    if (!o.material) return;
    const base = o.userData.baseOpacity === undefined ? 1 : o.userData.baseOpacity;
    o.material.transparent = true;
    o.material.opacity = base * a;
  });
}

function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(120,220,255,0.85)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.22, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function sprite(tex, color, scale, opacity) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    })
  );
  s.scale.setScalar(scale);
  s.userData.baseOpacity = opacity;
  return s;
}

const RING_R = 12;

export const cern = {
  name: 'cern',

  acts(beats, total) {
    const b = beats;
    return {
      ring: [b[0].start, b[1].start],
      collide: [b[1].start, b[2].start],
      detector: [b[2].start, b[3].start],
      scale: [b[3].start, b[4].start],
      debris: [b[4].start, b[5].start],
      hole: [b[5].start, b[8].start],
      strings: [b[8].start, b[9].start],
      end: [b[9].start, total],
    };
  },

  setup(ctx) {
    const {scene, beats} = ctx;
    const o = ctx.objects;
    const word = (line, re) => {
      const hit = (beats[line].words || []).find((w) => re.test(w.w));
      return hit ? hit.s : beats[line].start;
    };
    o.tBoom = word(1, /boom/i);
    o.tNineteen = word(6, /nineteen/i);
    o.tStrings = word(8, /strings/i);
    o.tGravity = word(7, /gravity/i);

    // ---- stars, always on
    const stars = [];
    const r = rng(11);
    for (let i = 0; i < 900; i++) {
      const rad = 120 + r() * 320;
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      stars.push(
        rad * Math.sin(ph) * Math.cos(th),
        rad * Math.cos(ph),
        rad * Math.sin(ph) * Math.sin(th)
      );
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x9fb6d8,
      size: 1.6,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    starPoints.userData.baseOpacity = 0.55;
    scene.add(starPoints);
    o.stars = starPoints;

    // ---- ring
    const ring = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(RING_R, 0.22, 8, 260),
      new THREE.MeshBasicMaterial({color: STEEL})
    );
    torus.rotation.x = Math.PI / 2;
    torus.userData.baseOpacity = 0.95;
    ring.add(torus);

    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(RING_R - 1.1, 0.05, 6, 240),
      new THREE.MeshBasicMaterial({color: CYAN})
    );
    inner.rotation.x = Math.PI / 2;
    inner.userData.baseOpacity = 0.22;
    ring.add(inner);

    const texCyan = glowTexture();
    const texGold = glowTexture('rgba(255,255,255,1)', 'rgba(255,200,90,0.9)');

    const protonA = new THREE.Group();
    protonA.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 20, 20),
        new THREE.MeshBasicMaterial({color: 0xeaf8ff})
      )
    );
    const haloA = sprite(texCyan, 0x8fe6ff, 5.5, 0.95);
    protonA.add(haloA);

    const protonB = new THREE.Group();
    protonB.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 20, 20),
        new THREE.MeshBasicMaterial({color: 0xeaf8ff})
      )
    );
    protonB.add(sprite(texGold, 0xffd08a, 5.5, 0.95));

    ring.add(protonA, protonB);
    scene.add(ring);
    o.ring = ring;
    o.protonA = protonA;
    o.protonB = protonB;
    o.torus = torus;

    // ---- collision
    const collide = new THREE.Group();
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 24),
      new THREE.MeshBasicMaterial({color: 0xffffff, blending: THREE.AdditiveBlending})
    );
    flash.userData.baseOpacity = 1;
    const flashHalo = sprite(texGold, 0xffe6b0, 26, 1);
    const shock = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1, 96),
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    shock.userData.baseOpacity = 0.9;
    collide.add(flash, flashHalo, shock);
    collide.visible = false;
    scene.add(collide);
    o.collide = collide;
    o.flash = flash;
    o.flashHalo = flashHalo;
    o.shock = shock;

    // ---- detector: rings of a tracking chamber plus curved tracks
    const det = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const y = -18 + i * 6;
      const pts = [];
      for (let k = 0; k <= 90; k++) {
        const a = (k / 90) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * 15, y, Math.sin(a) * 15));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      const m = new THREE.LineBasicMaterial({color: STEEL});
      const line = new THREE.Line(g, m);
      line.userData.baseOpacity = 0.5;
      det.add(line);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 15, -18, Math.sin(a) * 15),
        new THREE.Vector3(Math.cos(a) * 15, 18, Math.sin(a) * 15),
      ];
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({color: STEEL})
      );
      line.userData.baseOpacity = 0.16;
      det.add(line);
    }

    const tracks = [];
    const rt = rng(5);
    for (let i = 0; i < 78; i++) {
      const a0 = rt() * Math.PI * 2;
      const curl = (rt() - 0.5) * 2.4;
      const len = 5 + rt() * 11;
      const rise = (rt() - 0.5) * 16;
      const pts = [];
      const N = 44;
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const rad = u * len;
        const ang = a0 + curl * u * u;
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * rad,
            rise * u + Math.sin(u * 3) * 0.4,
            Math.sin(ang) * rad
          )
        );
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const isGold = i === 4 || i === 31;
      const mat = new THREE.LineBasicMaterial({color: isGold ? GOLD : CYAN});
      const line = new THREE.Line(geo, mat);
      line.userData.baseOpacity = isGold ? 0.95 : 0.55;
      line.userData.n = N;
      line.userData.delay = rt() * 0.55;
      line.userData.speed = 0.55 + rt() * 0.5;
      det.add(line);
      tracks.push(line);
    }
    det.visible = false;
    scene.add(det);
    o.det = det;
    o.tracks = tracks;

    // ---- scale: nested shells, atom -> nucleus -> quark
    const scaleG = new THREE.Group();
    o.shells = [];
    const radii = [11, 4.2, 1.55];
    radii.forEach((rad, i) => {
      const geo = new THREE.IcosahedronGeometry(rad, i === 0 ? 1 : 0);
      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(geo),
        new THREE.LineBasicMaterial({color: i === 2 ? GOLD : CYAN})
      );
      wire.userData.baseOpacity = i === 2 ? 0.95 : 0.6;
      scaleG.add(wire);
      const pts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          color: i === 2 ? GOLD : 0xbfe9ff,
          size: i === 2 ? 0.34 : 0.16,
          transparent: true,
          depthWrite: false,
        })
      );
      pts.userData.baseOpacity = 0.95;
      scaleG.add(pts);
      o.shells.push(wire);
    });
    scaleG.visible = false;
    scene.add(scaleG);
    o.scaleG = scaleG;

    // ---- debris: particles condensing out of the collision
    const debris = new THREE.Group();
    o.debris = [];
    const rd = rng(23);
    for (let i = 0; i < 26; i++) {
      const gold = i === 3 || i === 17;
      const s = new THREE.Group();
      s.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(gold ? 0.22 : 0.14, 12, 12),
          new THREE.MeshBasicMaterial({color: gold ? GOLD : 0xdff3ff})
        )
      );
      s.add(sprite(gold ? texGold : texCyan, gold ? 0xffc86a : 0x8fe6ff, gold ? 2.6 : 1.5, 0.85));
      const th = rd() * Math.PI * 2;
      const ph = Math.acos(2 * rd() - 1);
      const rad = 2.2 + rd() * 7.5;
      s.userData.dir = new THREE.Vector3(
        Math.sin(ph) * Math.cos(th),
        Math.cos(ph) * 0.75,
        Math.sin(ph) * Math.sin(th)
      ).normalize();
      s.userData.rad = rad;
      s.userData.delay = rd() * 1.6;
      s.userData.gold = gold;
      debris.add(s);
      o.debris.push(s);
    }
    debris.visible = false;
    scene.add(debris);
    o.debrisG = debris;

    // ---- hole: a luminous sheet of the theory tearing apart
    const hole = new THREE.Group();
    const gx = [];
    const rg = rng(41);
    const COLS = 46;
    const ROWS = 54;
    o.gridN = COLS * ROWS;
    for (let i = 0; i < COLS; i++) {
      for (let j = 0; j < ROWS; j++) {
        gx.push(((i / (COLS - 1)) * 2 - 1) * 19, ((j / (ROWS - 1)) * 2 - 1) * 26, (rg() - 0.5) * 0.6);
      }
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gx, 3));
    const gridPts = new THREE.Points(
      gGeo,
      new THREE.PointsMaterial({
        color: 0xbfe4ff,
        size: 0.5,
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    gridPts.userData.baseOpacity = 0.8;
    hole.add(gridPts);
    o.grid = gridPts;
    o.gridBase = Float32Array.from(gx);

    const seam = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 52),
      new THREE.MeshBasicMaterial({color: GOLD, blending: THREE.AdditiveBlending})
    );
    seam.userData.baseOpacity = 0.9;
    hole.add(seam);
    o.seam = seam;
    hole.visible = false;
    scene.add(hole);
    o.hole = hole;

    // ---- strings vs mandela: the same gap, filled two ways
    const str = new THREE.Group();
    const N = 90;
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 3), 3));
    const strand = new THREE.Line(sGeo, new THREE.LineBasicMaterial({color: GOLD}));
    strand.userData.baseOpacity = 1;
    strand.position.x = -5.2;
    str.add(strand);
    o.strand = strand;
    o.strandN = N;

    const cubeGeo = new THREE.BoxGeometry(4.4, 4.4, 4.4);
    const cube = new THREE.LineSegments(
      new THREE.WireframeGeometry(cubeGeo),
      new THREE.LineBasicMaterial({color: CYAN})
    );
    cube.userData.baseOpacity = 0.75;
    cube.position.x = 5.2;
    str.add(cube);
    o.cube = cube;
    str.visible = false;
    scene.add(str);
    o.str = str;
  },

  update(t, ctx) {
    const {camera, objects: o, acts: A} = ctx;
    const q = (k) => clamp01((t - A[k][0]) / Math.max(0.001, A[k][1] - A[k][0]));

    // ---------- ring
    const ringOn = on(t, A.ring[0], A.collide[1], 0.5);
    fade(o.ring, ringOn);
    if (ringOn > 0) {
      const p = q('ring');
      const spin = ease(p) * 0.9;
      o.ring.rotation.y = -0.22 + spin * 0.18;
      o.ring.rotation.x = 0.06;
      const theta = -2.4 * Math.PI + 2.05 * Math.PI * ease(p);
      const setP = (g, th) => {
        g.position.set(Math.sin(th) * RING_R, 0, Math.cos(th) * RING_R);
      };
      if (t < A.collide[0]) {
        setP(o.protonA, theta);
        o.protonB.visible = false;
        o.protonA.visible = true;
      } else {
        const pc = clamp01((t - A.collide[0]) / Math.max(0.2, o.tBoom - A.collide[0]));
        const e = ease(pc);
        setP(o.protonA, lerp(-0.34 * Math.PI, 0, e));
        setP(o.protonB, lerp(0.34 * Math.PI, 0, e));
        o.protonB.visible = t < o.tBoom + 0.05;
        o.protonA.visible = t < o.tBoom + 0.05;
      }
    }

    // ---------- collision flash
    const flashOn = t >= o.tBoom && t < A.detector[0];
    o.collide.visible = flashOn;
    if (flashOn) {
      const u = clamp01((t - o.tBoom) / 1.1);
      const burst = ease(u);
      o.flash.scale.setScalar(0.4 + burst * 5);
      o.flash.material.opacity = (1 - u) * 0.95;
      o.flashHalo.scale.setScalar(6 + burst * 22);
      o.flashHalo.material.opacity = (1 - u) * 1;
      o.shock.scale.setScalar(0.6 + ease(clamp01(u * 1.25)) * 13);
      o.shock.material.opacity = (1 - u) * 0.85;
      o.shock.rotation.x = -Math.PI / 2;
      o.collide.position.set(Math.sin(0) * RING_R, 0, Math.cos(0) * RING_R);
      o.collide.children.forEach((c) => (c.userData.baseOpacity = c.material.opacity));
    }

    // ---------- detector
    const detOn = on(t, A.detector[0], A.scale[0], 0.5);
    fade(o.det, detOn);
    if (detOn > 0) {
      o.det.rotation.y = 0.12 * (t - A.detector[0]) * 0.3;
      const p = q('detector');
      o.tracks.forEach((line) => {
        const u = clamp01((p * 1.5 - line.userData.delay) * line.userData.speed * 2.2);
        line.geometry.setDrawRange(0, Math.floor(u * line.userData.n) + 1);
      });
    }

    // ---------- scale
    const scaleOn = on(t, A.scale[0], A.debris[0], 0.5);
    fade(o.scaleG, scaleOn);
    if (scaleOn > 0) {
      const p = q('scale');
      o.shells.forEach((w, i) => {
        w.rotation.y = 0.35 * t * (i % 2 ? -1 : 1) * 0.35;
        w.rotation.x = 0.2 * t * 0.2;
        const reveal = ease(clamp01((p - i * 0.22) / 0.4));
        w.scale.setScalar(0.92 + reveal * 0.08);
      });
    }

    // ---------- debris
    const debrisOn = on(t, A.debris[0], A.hole[0], 0.5);
    fade(o.debrisG, debrisOn);
    if (debrisOn > 0) {
      const lt = t - A.debris[0];
      o.debris.forEach((s) => {
        const u = clamp01((lt - s.userData.delay) / 0.8);
        const rad = s.userData.rad * (0.35 + 0.65 * ease(u)) + lt * 0.35;
        s.position.copy(s.userData.dir).multiplyScalar(rad);
        s.scale.setScalar(0.001 + ease(u) * 1);
        s.visible = u > 0.001;
      });
    }

    // ---------- hole
    const holeOn = on(t, A.hole[0], A.strings[0] + 0.2, 0.6);
    fade(o.hole, holeOn);
    if (holeOn > 0) {
      const lt = t - A.hole[0];
      const gap = ease(clamp01(lt / 1.8)) * 7.5;
      const pos = o.grid.geometry.attributes.position;
      const base = o.gridBase;
      for (let i = 0; i < o.gridN; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const push = Math.sign(x) * gap * (0.25 + 0.75 * Math.min(1, Math.abs(x) / 8));
        pos.setX(i, x + push);
        pos.setY(i, y * (1 + gap * 0.012));
      }
      pos.needsUpdate = true;
      o.seam.scale.x = 1 + gap * 0.06;
      o.seam.material.opacity = Math.max(0, 0.9 - gap * 0.1) * holeOn;
      o.grid.material.opacity = 0.8 * holeOn;
      o.grid.rotation.z = Math.sin(lt * 0.25) * 0.02;
    }

    // ---------- strings
    const strOn = on(t, A.strings[0], A.end[0] + 0.2, 0.5);
    fade(o.str, strOn);
    if (strOn > 0) {
      const pos = o.strand.geometry.attributes.position;
      const N = o.strandN;
      for (let i = 0; i <= N; i++) {
        const y = (i / N) * 20 - 10;
        const amp = 1.7 * Math.sin(2.1 * t + y * 0.55) * (0.6 + 0.4 * Math.sin(1.7 * t));
        pos.setXYZ(i, Math.sin(y * 0.9 + t * 3) * amp * 0.5, y, amp);
      }
      pos.needsUpdate = true;
      const j = Math.sin(t * 27) * 0.06 + Math.sin(t * 11) * 0.04;
      o.cube.position.set(5.2 + j, j * 2, 0);
      o.cube.rotation.y = t * 0.35;
      o.cube.rotation.x = t * 0.22;
    }

    // ---------- camera: one framing per shot
    const look = (x, y, z) => camera.lookAt(x, y, z);
    if (t < A.collide[0]) {
      const p = ease(q('ring'));
      camera.position.set(0, lerp(18, 14, p), lerp(56, 46, p));
      look(0, 0, 3);
    } else if (t < A.detector[0]) {
      const p = ease(q('collide'));
      camera.position.set(0, lerp(14, 8, p), lerp(52, 44, p));
      look(0, 0, 6);
    } else if (t < A.scale[0]) {
      const p = ease(q('detector'));
      camera.position.set(0, lerp(2, 0, p), lerp(30, 14, p));
      look(0, 0, 0);
    } else if (t < A.debris[0]) {
      const p = ease(q('scale'));
      camera.position.set(0, 0, lerp(40, 8, p));
      look(0, 0, 0);
    } else if (t < A.hole[0]) {
      const p = ease(q('debris'));
      camera.position.set(0, 0, lerp(26, 20, p));
      look(0, 0, 0);
    } else if (t < A.strings[0]) {
      const p = ease(q('hole'));
      camera.position.set(0, 0, lerp(70, 60, p));
      look(0, 0, 0);
    } else if (t < A.end[0]) {
      const p = ease(q('strings'));
      camera.position.set(0, 0, lerp(52, 46, p));
      look(0, 0, 0);
    } else {
      const p = ease(q('end'));
      camera.position.set(0, 0, lerp(60, 56, p));
      look(0, 0, 0);
    }
  },

  dispose(ctx) {
    ctx.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
  },
};
