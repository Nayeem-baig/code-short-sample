import * as THREE from 'three';

/*
 * MOAB / GBU-43 explainer.
 *
 * Ten shots, cut on the narration lines:
 *   island    Farsi Island in the Strait of Hormuz, before
 *   bomb      the GBU-43 itself, turning
 *   drop      a cargo plane pushes it out the back, fins steer it
 *   burst     the airburst: the shockwave runs sideways, no crater
 *   blast     top-down: a kilometre of blast over a quarter-kilometre island
 *   target    why Farsi Island: flat, small, an IRGC boat base in the strait
 *   timeline  built 2003, used 2017, used 2027
 *   deep      not a penetrator: MOAB at the surface, MOP sixty metres down
 *   scale     eleven tonnes of TNT against fifteen thousand
 *   end       after: smoke, and the point
 *
 * update(t) must be a pure function of t: Remotion seeks frames out of order.
 * Scale: on the sea shots 1 unit = 100 m, so the island is 700 m across and a
 * kilometre of blast is a radius of 10. The bomb, the plane and the
 * cross-section are their own scales; each shot is framed on its own.
 */

const GOLD = 0xffc24a;
const CYAN = 0x54ccff;
const STEEL = 0x5f83b8;
const SAND = 0x6f5f45;
const HULL = 0x2a3342;
const HULL_DARK = 0x161c26;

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

function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,190,90,0.85)') {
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

function smokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(120,124,132,0.55)');
  grad.addColorStop(0.55, 'rgba(88,92,100,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function sprite(tex, color, scale, opacity, additive = true) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      transparent: true,
    })
  );
  s.scale.setScalar(scale);
  s.userData.baseOpacity = opacity;
  return s;
}

const box = (w, h, d, color, opacity = 1) => {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({color, transparent: opacity < 1, opacity})
  );
  m.userData.baseOpacity = opacity;
  return m;
};

// an ogive nose, revolved: the MOAB's blunt round head
function ogive(radius, length, segments = 28) {
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    pts.push(new THREE.Vector2(radius * Math.sqrt(Math.max(0, 1 - u * u * 0.985)), u * length));
  }
  return new THREE.LatheGeometry(pts, segments);
}

export const moab = {
  name: 'moab',

  acts(beats, total) {
    const b = beats;
    return {
      island: [b[0].start, b[1].start],
      bomb: [b[1].start, b[2].start],
      drop: [b[2].start, b[3].start],
      burst: [b[3].start, b[4].start],
      blast: [b[4].start, b[5].start],
      target: [b[5].start, b[6].start],
      timeline: [b[6].start, b[7].start],
      deep: [b[7].start, b[8].start],
      scale: [b[8].start, b[9].start],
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
    o.tBurst = word(3, /bursts/i);
    o.tKm = word(4, /kilometre/i);
    o.tTwice = word(6, /twice/i);
    o.tNot = word(7, /not/i);
    o.tHiroshima = word(8, /hiroshima/i);
    o.tMessage = word(9, /message/i);

    const texGold = glowTexture();
    const texWhite = glowTexture('rgba(255,255,255,1)', 'rgba(210,235,255,0.9)');
    const texSmoke = smokeTexture();

    scene.add(new THREE.AmbientLight(0x5a6a80, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(6, 12, 9);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ec4ff, 1.1);
    rim.position.set(-8, -3, -6);
    scene.add(rim);

    // ---------------------------------------------------------------- sea
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshBasicMaterial({color: 0x081320})
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.08;
    scene.add(sea);
    o.sea = sea;

    // faint depth rings on the water, so the sea is not a flat sheet
    const rings = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const r = 9 + i * 7;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.06, 128),
        new THREE.MeshBasicMaterial({color: 0x122c42, transparent: true, opacity: 0.3, side: THREE.DoubleSide})
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.05;
      ring.userData.baseOpacity = 0.3;
      rings.add(ring);
    }
    scene.add(rings);
    o.rings = rings;

    // ------------------------------------------------------------- island
    const island = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.9, 0.3, 44),
      new THREE.MeshBasicMaterial({color: SAND})
    );
    base.position.y = 0.15;
    base.userData.baseOpacity = 1;
    island.add(base);

    const shelf = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 4.35, 48),
      new THREE.MeshBasicMaterial({color: 0x4d6a72, side: THREE.DoubleSide, transparent: true, opacity: 0.45})
    );
    shelf.rotation.x = -Math.PI / 2;
    shelf.position.y = 0.02;
    shelf.userData.baseOpacity = 0.45;
    island.add(shelf);

    // buildings: a tight cluster of low blocks, one big shed
    const rb = rng(77);
    o.buildings = [];
    const shed = box(0.78, 0.26, 0.44, 0x39414f);
    shed.position.set(-0.15, 0.42, 0.05);
    shed.userData.home = shed.position.clone();
    shed.userData.h = 0.26;
    island.add(shed);
    o.buildings.push(shed);

    for (let i = 0; i < 16; i++) {
      const a = rb() * Math.PI * 2;
      const rad = 0.45 + rb() * 2.4;
      const w = 0.12 + rb() * 0.26;
      const h = 0.08 + rb() * 0.18;
      const b = box(w, h, w * (0.7 + rb() * 0.6), i % 3 === 0 ? 0x49525f : 0x39424f);
      b.position.set(Math.cos(a) * rad, 0.3 + h / 2, Math.sin(a) * rad);
      b.userData.home = b.position.clone();
      b.userData.h = h;
      island.add(b);
      o.buildings.push(b);
    }

    // dock running out into the water
    const dock = box(0.16, 0.07, 1.3, 0x4c5665);
    dock.position.set(1.5, 0.33, 1.9);
    dock.rotation.y = 0.55;
    island.add(dock);

    // the lighthouse: the one vertical thing on a flat island, 23 m
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.05, 0.24, 10),
      new THREE.MeshBasicMaterial({color: 0xd8dde6})
    );
    tower.position.set(2.3, 0.42, -1.2);
    island.add(tower);
    const lamp = sprite(texWhite, 0xffffff, 0.34, 0.85);
    lamp.position.set(2.3, 0.56, -1.2);
    island.add(lamp);

    scene.add(island);
    o.island = island;

    // marker over the island
    const marker = new THREE.Group();
    const ringA = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 64),
      new THREE.MeshBasicMaterial({color: GOLD, side: THREE.DoubleSide, transparent: true, opacity: 0.9})
    );
    ringA.rotation.x = -Math.PI / 2;
    ringA.userData.baseOpacity = 0.9;
    marker.add(ringA);
    const ringB = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 64),
      new THREE.MeshBasicMaterial({color: GOLD, side: THREE.DoubleSide, transparent: true, opacity: 0.5})
    );
    ringB.rotation.x = -Math.PI / 2;
    ringB.userData.baseOpacity = 0.5;
    marker.add(ringB);
    marker.position.y = 0.34;
    marker.visible = false;
    scene.add(marker);
    o.marker = marker;
    o.markerRings = [ringA, ringB];

    // --------------------------------------------------------------- bomb
    // true proportions: 9.19 m long, 1.03 m across, then scaled for the shot
    const bomb = new THREE.Group();
    const skinB = new THREE.MeshPhongMaterial({color: 0x5b6a52, shininess: 22, specular: 0x2a2f28});
    const skinD = new THREE.MeshPhongMaterial({color: 0x39442f, shininess: 14, specular: 0x1d2119});

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.515, 6.0, 28), skinB);
    body.position.y = -0.2;
    bomb.add(body);

    const nose = new THREE.Mesh(ogive(0.515, 1.7), skinB);
    nose.position.y = 2.8;
    bomb.add(nose);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.34, 1.0, 28), skinD);
    tail.position.y = -3.6;
    bomb.add(tail);

    // four grid fins: a frame with cross bars, the MOAB's signature
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Group();
      fin.add(box(0.035, 0.96, 0.94, 0x3d4733));
      for (let k = 0; k < 3; k++) {
        const bar = box(0.04, 0.05, 0.94, 0x323a2a);
        bar.position.y = -0.32 + k * 0.32;
        fin.add(bar);
      }
      fin.add(box(0.04, 0.96, 0.05, 0x323a2a));
      fin.position.y = -3.3;
      fin.position.x = Math.cos((i / 4) * Math.PI * 2) * 0.5;
      fin.position.z = Math.sin((i / 4) * Math.PI * 2) * 0.5;
      fin.rotation.y = -(i / 4) * Math.PI * 2;
      bomb.add(fin);
    }

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.522, 0.522, 0.09, 28), new THREE.MeshBasicMaterial({color: GOLD}));
    band.position.y = 2.05;
    bomb.add(band);

    bomb.scale.setScalar(2.4);
    bomb.visible = false;
    scene.add(bomb);
    o.bomb = bomb;

    // ------------------------------------------------------------ aircraft
    const plane = new THREE.Group();
    const skin = new THREE.MeshPhongMaterial({color: 0x3c4a5e, shininess: 10});
    const skin2 = new THREE.MeshPhongMaterial({color: 0x232c3a, shininess: 8});

    const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.46, 8.6, 18), skin);
    fus.rotation.z = Math.PI / 2;
    plane.add(fus);
    const pnose = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 12), skin);
    pnose.position.x = 4.3;
    plane.add(pnose);
    const ptailUp = box(0.26, 1.5, 0.12, HULL_DARK);
    ptailUp.position.set(-4.1, 0.85, 0);
    ptailUp.rotation.z = 0.26;
    plane.add(ptailUp);
    const ptailSide = box(1.3, 0.1, 0.95, HULL_DARK);
    ptailSide.position.set(-4.3, 0.3, 0);
    plane.add(ptailSide);
    const wing = box(2.2, 0.12, 11.5, HULL);
    wing.position.set(0.3, 0.02, 0);
    plane.add(wing);
    for (const side of [-1, 1]) {
      for (const dx of [0.85, -0.85]) {
        const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.5, 12), skin2);
        nac.rotation.z = Math.PI / 2;
        nac.position.set(dx, -0.1, side * 2.9);
        plane.add(nac);
        const prop = new THREE.Mesh(
          new THREE.CircleGeometry(0.9, 24),
          new THREE.MeshBasicMaterial({color: 0x3d4a5e, transparent: true, opacity: 0.22, side: THREE.DoubleSide})
        );
        prop.rotation.y = Math.PI / 2;
        prop.position.set(dx + 0.85, -0.1, side * 2.9);
        prop.userData.baseOpacity = 0.22;
        plane.add(prop);
      }
    }
    plane.visible = false;
    scene.add(plane);
    o.plane = plane;

    // the weapon in flight: the same silhouette, sized to read
    const fall = new THREE.Group();
    const fb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.7, 16), skinB);
    fall.add(fb);
    const fn = new THREE.Mesh(ogive(0.14, 0.52), skinB);
    fn.position.y = 0.85;
    fall.add(fn);
    for (let i = 0; i < 4; i++) {
      const f = box(0.02, 0.3, 0.26, 0x3d4733);
      f.position.y = -0.78;
      f.position.x = Math.cos((i / 4) * Math.PI * 2) * 0.15;
      f.position.z = Math.sin((i / 4) * Math.PI * 2) * 0.15;
      f.rotation.y = -(i / 4) * Math.PI * 2;
      fall.add(f);
    }
    fall.visible = false;
    scene.add(fall);
    o.fall = fall;

    const trail = sprite(texWhite, 0x9fd8ff, 1, 0.0);
    trail.visible = false;
    scene.add(trail);
    o.trail = trail;

    // -------------------------------------------------------------- blast
    const blast = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 18),
      new THREE.MeshBasicMaterial({color: 0xfff2d0, blending: THREE.AdditiveBlending, transparent: true})
    );
    core.userData.baseOpacity = 1;
    blast.add(core);
    const coreHalo = sprite(texGold, 0xffcf7a, 12, 1);
    blast.add(coreHalo);

    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.84, 1, 128),
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
      })
    );
    wave.rotation.x = -Math.PI / 2;
    wave.userData.baseOpacity = 0.95;
    blast.add(wave);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffb457,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    dome.userData.baseOpacity = 0.24;
    blast.add(dome);

    o.smoke = [];
    const rsm = rng(31);
    for (let i = 0; i < 20; i++) {
      const s = sprite(texSmoke, 0xffd0a0, 1.9, 0.6, true);
      s.userData.dir = new THREE.Vector3((rsm() - 0.5) * 2.0, 0.6 + rsm() * 1.4, (rsm() - 0.5) * 2.0);
      s.userData.delay = rsm() * 0.9;
      blast.add(s);
      o.smoke.push(s);
    }
    blast.visible = false;
    scene.add(blast);
    o.blast = blast;
    o.core = core;
    o.coreHalo = coreHalo;
    o.wave = wave;
    o.dome = dome;

    const column = sprite(texSmoke, 0xffb877, 1, 0.0, true);
    column.scale.set(2.2, 9, 1);
    column.position.set(0, 5, 0);
    blast.add(column);
    o.column = column;

    // ------------------------------------------------------ blast circle
    const circle = new THREE.Group();
    const kmRing = new THREE.Mesh(
      new THREE.RingGeometry(9.9, 10, 160),
      new THREE.MeshBasicMaterial({color: GOLD, side: THREE.DoubleSide, transparent: true, opacity: 0.95})
    );
    kmRing.rotation.x = -Math.PI / 2;
    kmRing.userData.baseOpacity = 0.95;
    circle.add(kmRing);
    const kmFill = new THREE.Mesh(
      new THREE.CircleGeometry(10, 96),
      new THREE.MeshBasicMaterial({color: 0xffb457, transparent: true, opacity: 0.07, side: THREE.DoubleSide})
    );
    kmFill.rotation.x = -Math.PI / 2;
    kmFill.userData.baseOpacity = 0.07;
    circle.add(kmFill);
    circle.position.y = 0.36;
    circle.visible = false;
    scene.add(circle);
    o.circle = circle;
    o.kmRing = kmRing;
    o.kmFill = kmFill;

    // --------------------------------------------------------------- map
    // the strait, as a chart: two coasts, the lanes, one small island
    const map = new THREE.Group();
    const iran = box(52, 0.5, 11, 0x24261f);
    iran.position.set(0, 0, -15);
    iran.rotation.y = -0.05;
    map.add(iran);
    const iranEdge = box(52, 0.08, 0.16, 0x6f7a52, 0.8);
    iranEdge.position.set(0, 0.3, -9.6);
    map.add(iranEdge);
    const arabia = box(58, 0.5, 13, 0x1f241d);
    arabia.position.set(3, 0, 16);
    arabia.rotation.y = 0.04;
    map.add(arabia);
    const arabiaEdge = box(58, 0.08, 0.16, 0x6f7a52, 0.8);
    arabiaEdge.position.set(3, 0.3, 9.6);
    map.add(arabiaEdge);

    // the shipping lanes through the strait
    const laneMat = new THREE.LineDashedMaterial({color: CYAN, dashSize: 0.7, gapSize: 0.5, transparent: true, opacity: 0.55});
    [-3.2, 3.2].forEach((off) => {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-14 + off, 0.34, -9.4),
        new THREE.Vector3(13 + off, 0.34, 9.4),
      ]);
      const lane = new THREE.Line(g, laneMat.clone());
      lane.computeLineDistances();
      lane.userData.baseOpacity = 0.55;
      map.add(lane);
    });

    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 32),
      new THREE.MeshBasicMaterial({color: GOLD})
    );
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(0, 0.32, 0);
    map.add(dot);
    map.visible = false;
    scene.add(map);
    o.map = map;

    // ---------------------------------------------------------- timeline
    const line = new THREE.Group();
    const rail = box(26, 0.07, 0.07, STEEL, 0.7);
    rail.position.y = 3.5;
    line.add(rail);
    o.nodes = [];
    [-9, 0, 9].forEach((x, i) => {
      const n = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 32),
        new THREE.MeshBasicMaterial({color: i === 2 ? GOLD : 0x9fb6d8, transparent: true, opacity: 1})
      );
      n.position.set(x, 3.5, 0.1);
      n.userData.baseOpacity = 1;
      line.add(n);
      const halo = sprite(i === 2 ? texGold : texWhite, i === 2 ? 0xffc24a : 0x9fd8ff, 1.9, 0.5);
      halo.position.set(x, 3.5, 0);
      line.add(halo);
      const tick = box(0.04, 0.9, 0.04, STEEL, 0.4);
      tick.position.set(x, 3.0, 0);
      line.add(tick);
      o.nodes.push({node: n, halo});
    });
    line.visible = false;
    scene.add(line);
    o.line = line;

    // --------------------------------------------------------- cross-section
    const cut = new THREE.Group();
    const rock = box(30, 26, 6, 0x1a1e26);
    rock.position.set(0, -9, -3);
    cut.add(rock);

    for (let i = 0; i < 7; i++) {
      const s = box(30, 0.05, 0.05, 0x2b3446, 0.5);
      s.position.set(0, 1.2 - i * 3.2, 0.03);
      cut.add(s);
    }

    const surface = box(30, 0.1, 6.1, 0x59684f);
    surface.position.set(0, 4, -3);
    cut.add(surface);

    // MOAB side: it goes off at the surface, so the damage is shallow
    const crater = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 40),
      new THREE.MeshBasicMaterial({color: 0x0a0d12})
    );
    crater.rotation.x = -Math.PI / 2;
    crater.position.set(-7, 4.06, 0.4);
    cut.add(crater);
    const craterFlash = sprite(texGold, 0xffc86a, 7.5, 0.95);
    craterFlash.position.set(-7, 4.5, 0.5);
    cut.add(craterFlash);
    const craterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 64),
      new THREE.MeshBasicMaterial({color: GOLD, side: THREE.DoubleSide, transparent: true, opacity: 0.85})
    );
    craterRing.rotation.x = -Math.PI / 2;
    craterRing.position.set(-7, 4.08, 0.4);
    craterRing.userData.baseOpacity = 0.85;
    cut.add(craterRing);

    // penetrator side: one long steel dart, sixty metres down
    const mop = new THREE.Group();
    const mopBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 1.5, 16),
      new THREE.MeshPhongMaterial({color: 0xdfe9f7, shininess: 60})
    );
    mop.add(mopBody);
    const mopNose = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.42, 16),
      new THREE.MeshPhongMaterial({color: 0xdfe9f7, shininess: 60})
    );
    mopNose.position.y = -0.94;
    mopNose.rotation.x = Math.PI;
    mop.add(mopNose);
    const mopFin = box(0.02, 0.46, 0.54, 0x9fb0c8);
    mopFin.position.y = 0.68;
    mop.add(mopFin);
    mop.visible = false;
    cut.add(mop);
    const mopTip = sprite(texGold, 0xffc86a, 1.7, 0.95);
    mopTip.visible = false;
    cut.add(mopTip);

    // depth ruler on the right: a tick every 15 m
    for (let i = 0; i <= 4; i++) {
      const tick = box(i === 0 ? 1.3 : 0.85, 0.06, 0.06, STEEL, 0.75);
      tick.position.set(12.4, 4 - i * 3, 0.06);
      cut.add(tick);
    }
    const stem = box(0.05, 12, 0.05, STEEL, 0.35);
    stem.position.set(13, -2, 0.06);
    cut.add(stem);

    cut.visible = false;
    scene.add(cut);
    o.cut = cut;
    o.crater = crater;
    o.craterFlash = craterFlash;
    o.craterRing = craterRing;
    o.mop = mop;
    o.mopTip = mopTip;

    // ------------------------------------------------------------- scale
    const bars = new THREE.Group();
    const floor = box(16, 0.1, 1.2, STEEL, 0.55);
    bars.add(floor);
    const barA = box(1.2, 1, 1.2, GOLD);
    barA.position.set(-5, 0.5, 0);
    bars.add(barA);
    const barB = box(0.7, 1, 0.7, 0xdfe9f7);
    barB.position.set(3.4, 0.5, 0);
    bars.add(barB);
    bars.visible = false;
    scene.add(bars);
    o.bars = bars;
    o.barA = barA;
    o.barB = barB;

    scene.fog = new THREE.Fog(0x05070c, 120, 320);
  },

  update(t, ctx) {
    const {camera, objects: o, acts: A} = ctx;
    const q = (k) => clamp01((t - A[k][0]) / Math.max(0.001, A[k][1] - A[k][0]));

    // the sea only belongs to the island, blast, target and end shots
    const seaOn =
      t < A.bomb[0] || (t >= A.burst[0] && t < A.timeline[0]) || t >= A.end[0] ? 1 : 0;
    fade(o.sea, seaOn);
    fade(o.rings, seaOn);

    const islandOn =
      t < A.bomb[0] || (t >= A.burst[0] && t < A.timeline[0]) || t >= A.end[0] ? 1 : 0;
    fade(o.island, islandOn);

    // marker rings on the opening and target shots
    const markerOn = on(t, A.island[0] + 0.2, A.island[1], 0.6) || on(t, A.target[0] + 0.2, A.timeline[0], 0.6);
    o.marker.visible = markerOn > 0;
    if (markerOn > 0) {
      const p = (t * 0.55) % 1;
      o.markerRings[0].scale.setScalar(1.9 + p * 3.6);
      o.markerRings[0].material.opacity = (1 - p) * 0.9;
      o.markerRings[1].scale.setScalar(1.9 + ((p + 0.5) % 1) * 3.6);
      o.markerRings[1].material.opacity = (1 - ((p + 0.5) % 1)) * 0.5;
    }

    // buildings flatten once the blast shot has run, and stay flat
    const flat = t >= A.blast[0] + 0.5;
    o.buildings.forEach((b) => {
      const h = b.userData.h;
      b.scale.y = flat ? 0.2 : 1;
      b.position.y = flat ? 0.3 + h * 0.1 : b.userData.home.y;
    });

    // -------------------------------------------------------------- bomb
    const bombOn = on(t, A.bomb[0], A.drop[0], 0.5);
    fade(o.bomb, bombOn);
    if (bombOn > 0) {
      const p = q('bomb');
      o.bomb.rotation.y = -0.55 + p * 1.9;
      o.bomb.rotation.z = 0.13;
      o.bomb.rotation.x = 0.06;
      o.bomb.position.set(0, 0, 0);
    }

    // ------------------------------------------------------------- drop
    const dropOn = on(t, A.drop[0], A.burst[0], 0.5);
    fade(o.plane, dropOn);
    if (dropOn > 0) {
      const p = q('drop');
      o.plane.position.set(lerp(-3.4, -1.0, p), 9.6, -2);
      o.plane.scale.setScalar(1.0);
      o.plane.rotation.z = -0.07;
      o.plane.rotation.y = 0.62;
      const release = 0.14;
      const f = clamp01((p - release) / (1 - release));
      o.fall.visible = true;
      o.fall.position.set(lerp(-3.2, -0.6, f), lerp(8.2, -9.0, f * f), -0.4);
      o.fall.rotation.z = f * 0.35;
      o.fall.rotation.x = f * 0.2;
      o.fall.scale.setScalar(2.6);
      o.trail.visible = f > 0.02;
      o.trail.position.set(lerp(-3.2, -0.6, f), lerp(8.2, -9.0, f * f) + 1.6, -0.4);
      o.trail.material.opacity = 0.5 * dropOn;
      o.trail.scale.set(0.18, 1 + f * 5, 0.18);
    }

    // ------------------------------------------------------------ burst
    const burstOn = on(t, A.burst[0], A.blast[0], 0.45);
    fade(o.blast, burstOn);
    if (burstOn > 0) {
      const lt = t - A.burst[0];
      if (t < o.tBurst) {
        o.fall.visible = true;
        const p = clamp01((t - A.burst[0]) / Math.max(0.2, o.tBurst - A.burst[0]));
        o.fall.position.set(lerp(1.6, 0.2, p), lerp(17, 2.2, p * p), 0.4);
        o.fall.rotation.z = 0.1;
        o.fall.rotation.x = 0.05;
        o.fall.scale.setScalar(1.5);
        o.blast.visible = false;
      } else {
        o.fall.visible = false;
        o.blast.visible = true;
        const u = clamp01((t - o.tBurst) / 3.4);
        const e = ease(u);
        o.blast.position.set(0, 0.6, 0);
        o.core.scale.setScalar(0.5 + e * 4.0);
        o.core.material.opacity = Math.max(0, 1 - u * 1.5);
        o.core.userData.baseOpacity = 1;
        o.coreHalo.scale.setScalar(6 + e * 22);
        o.coreHalo.material.opacity = Math.max(0, 1 - u * 1.2);
        o.wave.scale.setScalar(0.5 + ease(clamp01(u * 1.1)) * 6.5);
        o.wave.material.opacity = Math.max(0, 0.95 - u * 0.7);
        o.dome.visible = false;
        o.column.scale.set(1.6 + e * 3.4, 3 + e * 9, 1);
        o.column.position.set(0, 1.4 + e * 4.4, 0);
        o.column.material.opacity = Math.max(0, 0.5 - u * 0.32);
        o.smoke.forEach((s) => {
          const su = clamp01((u - s.userData.delay) / (1 - s.userData.delay + 0.001));
          const d = s.userData.dir;
          s.position.set(d.x * su * 5, 0.4 + d.y * su * 4.5, d.z * su * 5);
          s.scale.setScalar(0.8 + su * 3.0);
          s.material.opacity = Math.max(0, 0.45 - su * 0.4);
        });
      }
    } else if (t < A.end[0]) {
      o.blast.visible = false;
      o.fall.visible = false;
    }

    // ------------------------------------------------------------ blast
    const circOn = on(t, A.blast[0], A.target[0], 0.45);
    fade(o.circle, circOn);
    if (circOn > 0) {
      const p = ease(q('blast'));
      o.circle.scale.setScalar(0.05 + p * 1.02);
    }

    // ----------------------------------------------------------- target
    const mapOn = on(t, A.target[0], A.timeline[0], 0.45);
    fade(o.map, mapOn);
    if (mapOn > 0) {
      o.map.rotation.y = -0.03 + q('target') * 0.05;
    }

    // --------------------------------------------------------- timeline
    const lineOn = on(t, A.timeline[0], A.deep[0], 0.4);
    fade(o.line, lineOn);
    if (lineOn > 0) {
      const lt = t - A.timeline[0];
      o.nodes.forEach((n, i) => {
        const lit = lt > 0.2 + i * 0.85;
        n.node.scale.setScalar(lit ? 1 + 0.1 * Math.sin(lt * 5 + i) : 0.55);
        n.halo.material.opacity = (lit ? 0.5 : 0.1) * lineOn;
      });
    }

    // ------------------------------------------------------------- deep
    const cutOn = on(t, A.deep[0], A.scale[0], 0.45);
    fade(o.cut, cutOn);
    if (cutOn > 0) {
      const lt = t - A.deep[0];
      const p = clamp01(lt / 6.5);
      const hit = clamp01(p / 0.32);
      const dive = ease(clamp01((p - 0.42) / 0.45)) * 12;
      o.crater.scale.setScalar(0.25 + hit * 0.9);
      o.craterRing.scale.setScalar(0.2 + hit * 2.6);
      o.craterRing.material.opacity = Math.max(0, 0.85 - hit * 0.75) * cutOn;
      o.craterFlash.material.opacity = Math.max(0.4, 0.95 - hit * 0.7) * cutOn;
      o.craterFlash.scale.setScalar(2.4 + hit * 4);
      o.mop.visible = p > 0.42;
      o.mop.position.set(7, 4 - dive, 0.9);
      o.mopTip.position.set(7, 4 - dive - 1.5, 0.9);
      o.mopTip.visible = p > 0.42;
      o.mopTip.material.opacity = 0.9 * cutOn;
    }

    // ------------------------------------------------------------ scale
    const barsOn = on(t, A.scale[0], A.end[0], 0.4);
    fade(o.bars, barsOn);
    if (barsOn > 0) {
      const lt = t - A.scale[0];
      const aH = Math.max(0.001, ease(clamp01(lt / 0.4)) * 1.0);
      o.barA.scale.y = aH;
      o.barA.position.y = aH / 2;
      const bH = Math.max(0.001, ease(clamp01((lt - 0.3) / 1.5)) * 90);
      o.barB.scale.y = bH;
      o.barB.position.y = bH / 2;
    }

    // -------------------------------------------------------------- end
    if (t >= A.end[0]) {
      const lt = t - A.end[0];
      o.blast.visible = true;
      o.core.visible = false;
      o.coreHalo.visible = false;
      o.wave.visible = false;
      o.dome.visible = false;
      o.column.visible = false;
      o.smoke.forEach((s, i) => {
        const d = s.userData.dir;
        const rise = clamp01((lt - s.userData.delay * 0.25) / 4.5);
        const tier = i / 20;
        s.position.set(
          d.x * 0.9 + Math.sin(lt * 0.6 + i) * 0.1,
          0.35 + rise * (0.8 + d.y * 2.2) + tier * 2.4 * rise,
          d.z * 0.9
        );
        s.scale.setScalar(0.9 + rise * (1.6 + tier * 1.8));
        s.material.opacity = 0.4 * (1 - rise * 0.2);
      });
    } else if (t >= A.burst[0]) {
      o.core.visible = true;
      o.coreHalo.visible = true;
      o.wave.visible = true;
      o.dome.visible = true;
    }

    // ----------------------------------------------------------- camera
    const look = (x, y, z) => camera.lookAt(x, y, z);
    if (t < A.bomb[0]) {
      const p = ease(q('island'));
      camera.position.set(lerp(7.5, 5.6, p), lerp(11.5, 9.0, p), lerp(19, 15.5, p));
      look(0, 0.2, 0);
    } else if (t < A.drop[0]) {
      const p = ease(q('bomb'));
      camera.position.set(Math.sin(t * 0.2) * 1.6, 0.2, lerp(50, 46, p));
      look(0, -0.6, 0);
    } else if (t < A.burst[0]) {
      const p = ease(q('drop'));
      camera.position.set(lerp(-1.5, 0.5, p), lerp(6.0, 4.4, p), lerp(30, 27, p));
      look(-0.4, lerp(4.2, 2.2, p), -0.4);
    } else if (t < A.blast[0]) {
      const p = ease(q('burst'));
      camera.position.set(lerp(11, 9, p), lerp(9.5, 8.0, p), lerp(58, 52, p));
      look(0, 2.0, 0);
    } else if (t < A.target[0]) {
      const p = ease(q('blast'));
      camera.position.set(0, lerp(32, 35, p), lerp(0.8, 1.6, p));
      look(0, 0, 0);
    } else if (t < A.timeline[0]) {
      const p = ease(q('target'));
      camera.position.set(lerp(-2.5, 1.5, p), lerp(24, 21, p), lerp(25, 23, p));
      look(0, 0.4, 0);
    } else if (t < A.deep[0]) {
      const p = ease(q('timeline'));
      camera.position.set(lerp(-1.5, 1.5, p), 3.5, lerp(41, 38, p));
      look(0, 3.5, 0);
    } else if (t < A.scale[0]) {
      const p = ease(q('deep'));
      camera.position.set(0, -2, lerp(62, 58, p));
      look(0, -3, 0);
    } else if (t < A.end[0]) {
      const p = ease(q('scale'));
      camera.position.set(0, lerp(6, 13, p), lerp(40, 44, p));
      look(0, lerp(3.4, 9.5, p), 0);
    } else {
      const p = ease(q('end'));
      camera.position.set(lerp(6.4, 7.6, p), lerp(9.6, 8.6, p), lerp(18, 16.5, p));
      look(0, 0.4, 0);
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
