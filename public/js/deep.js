// The seabed that "Go deeper" dives down to: one scene, shared by every island.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { C, GEO, isCalm, join, kit, lathe, mat, model, scatter, to } from './kit.js';
import { groundMat, leafMat, paint } from './land.js';
import { layStacks } from './parts.js';
import { rng } from './math.js';

export const BED = -4; // the ground material draws sunlight ripples on anything below the sea's surface
const TONE = { gold: C.gold, blue: C.blue, up: C.up, down: C.down };
const HIGH = 3.1; // the tallest pile

function sand() {
  const geo = new THREE.PlaneGeometry(90, 70, 150, 120).rotateX(-Math.PI / 2).translate(0, 0, -14), p = geo.attributes.position, noise = new ImprovedNoise(), blend = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), away = THREE.MathUtils.smoothstep(Math.hypot(x * 0.8, z - 1), 5, 15);
    p.setY(i, noise.noise(x * 0.5, z * 0.5, 3) * 0.1 + Math.sin(x * 2.1 + z * 4.2 + noise.noise(x * 0.4, z * 0.4, 9) * 5) * 0.022 + away * (noise.noise(x * 0.13, z * 0.13, 1) * 2.2 + Math.max(0, -z - 8) * 0.09));
  }
  geo.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { const rock = THREE.MathUtils.smoothstep(1 - geo.attributes.normal.getY(i), 0.05, 0.16); blend.push(0, 1 - rock, rock); }
  geo.setAttribute('mixer', new THREE.Float32BufferAttribute(blend, 3));
  return geo;
}

function branches(rand) { // staghorn coral
  const parts = [], up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion();
  const grow = (at, dir, len, r, depth) => {
    const end = at.clone().addScaledVector(dir, len);
    parts.push(new THREE.CylinderGeometry(r * 0.72, r, len, 7).translate(0, len / 2, 0).applyQuaternion(turn.setFromUnitVectors(up, dir)).translate(at.x, at.y, at.z), new THREE.IcosahedronGeometry(r * 0.74, 1).translate(end.x, end.y, end.z));
    if (depth) for (let i = 0; i < 3; i++) grow(at.clone().addScaledVector(dir, len * (0.55 + rand() * 0.45)), dir.clone().add(new THREE.Vector3(rand() - 0.5, rand() * 0.5, rand() - 0.5).multiplyScalar(1.7)).normalize(), len * (0.62 + rand() * 0.2), r * 0.72, depth - 1);
  };
  for (let i = 0; i < 4; i++) grow(new THREE.Vector3(), new THREE.Vector3(rand() - 0.5, 0.8, rand() - 0.5).normalize(), 0.36, 0.075, 3);
  return join(parts);
}
function brain(rand) { // brain coral
  const g = new THREE.IcosahedronGeometry(1, 24), p = g.attributes.position, noise = new ImprovedNoise(), v = new THREE.Vector3(), k = rand() * 50;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const w = noise.noise(v.x * 1.4, v.y * 1.4, v.z * 1.4 + k) * 5;
    v.multiplyScalar(0.94 + 0.05 * Math.sin(v.x * 13 + w) * Math.cos(v.z * 13 - w) + 0.02 * w * 0.2);
    p.setXYZ(i, v.x, Math.max(-0.2, v.y * 0.8), v.z);
  }
  g.computeVertexNormals();
  return g;
}
const tubes = (rand) => join(Array.from({ length: 11 }, () => { const h = 0.45 + rand() * 0.8, a = rand() * 6.283, r = rand() * 0.36; return lathe([[0, 0], [0.09, 0], [0.11, h * 0.5], [0.15, h * 0.96], [0.14, h], [0.11, h * 0.97], [0.08, h * 0.6], [0, h * 0.55]], 12).rotateZ(-Math.cos(a) * r * 0.7).rotateX(Math.sin(a) * r * 0.7).translate(Math.cos(a) * r, 0, Math.sin(a) * r); }));
function kelp(rand) {
  const parts = [], tone = new THREE.Color();
  for (let s = 0; s < 3; s++) {
    const tall = 3 + rand() * 2.4, ox = (rand() - 0.5) * 0.6, oz = (rand() - 0.5) * 0.6;
    parts.push(paint(new THREE.CylinderGeometry(0.018, 0.03, tall, 5, 8).translate(ox, tall / 2, oz), '#5a6b2c'));
    for (let i = 0; i < tall * 5; i++) {
      const y = 0.25 + i * 0.2, long = 0.62 + rand() * 0.3, leaf = new THREE.PlaneGeometry(0.17, long, 2, 6).translate(0, long / 2, 0), p = leaf.attributes.position;
      for (let j = 0; j < p.count; j++) { const t = p.getY(j) / long; p.setX(j, p.getX(j) * Math.sin(Math.min(1, t * 0.9 + 0.12) * Math.PI) * 1.15); p.setZ(j, Math.sin(t * 5 + i) * 0.045 + Math.abs(p.getX(j)) * 0.3); }
      tone.set(i % 2 ? '#8a9a3a' : '#6d8434').offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      parts.push(paint(leaf.rotateX(0.75 + rand() * 0.4).rotateY(i * 2.4).translate(ox, y, oz), `#${tone.getHexString()}`));
    }
  }
  const g = join(parts); g.computeVertexNormals();
  return g;
}
function fish(body, back, fin) {
  const b = new THREE.SphereGeometry(1, 16, 12), p = b.attributes.position, c = new THREE.Color(), rgb = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (1 - z) / 2, thick = Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI) ** 0.8;
    p.setXYZ(i, x * 0.32 * thick, y * 0.62 * thick, z);
    c.set(y > 0.15 ? back : body); if (Math.abs(((z * 2.2 + 9) % 1) - 0.5) < 0.14 && z < 0.5) c.lerp(new THREE.Color(back), 0.7); if (y < -0.3) c.lerp(new THREE.Color('#ffffff'), 0.5);
    c.toArray(rgb, i * 3);
  }
  b.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); b.computeVertexNormals();
  const flat = (...pts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pts.length) * 2), 2)); g.computeVertexNormals(); return paint(g, fin); };
  const eyes = [-1, 1].flatMap((s) => [paint(new THREE.SphereGeometry(0.1, 8, 6).translate(s * 0.17, 0.12, 0.62), '#ffffff'), paint(new THREE.SphereGeometry(0.06, 8, 6).translate(s * 0.235, 0.12, 0.64), '#101820')]);
  return join([b, ...eyes, flat([0, 0, -0.8], [0, 0.55, -1.5], [0, 0.08, -1.25]), flat([0, 0, -0.8], [0, 0.08, -1.25], [0, -0.55, -1.5]), flat([0, 0.52, 0.35], [0, 0.95, -0.25], [0, 0.4, -0.6]), flat([0.2, -0.1, 0.25], [0.62, -0.32, -0.15], [0.22, -0.28, 0]), flat([-0.2, -0.1, 0.25], [-0.22, -0.28, 0], [-0.62, -0.32, -0.15])]);
}

/** The scanned chest is one solid piece. Cut it into a box and a lid that can swing open. */
function cutChest(part) {
  const geo = part.geo.clone(), at = geo.attributes.position, ids = geo.index.array, v = new THREE.Vector3(), box = [], lid = [], SEAM = 0.36;
  const ys = Array.from({ length: at.count }, (_, i) => v.fromBufferAttribute(at, i).applyMatrix4(part.at).y);
  for (let i = 0; i < ids.length; i += 3) (ys[ids[i]] + ys[ids[i + 1]] + ys[ids[i + 2]] > SEAM * 3 ? lid : box).push(ids[i], ids[i + 1], ids[i + 2]);
  const skin = part.mat.clone(); skin.side = THREE.DoubleSide;
  return [box, lid].map((index) => { const g = new THREE.BufferGeometry(); Object.assign(g.attributes, geo.attributes); g.setIndex(index); const mesh = new THREE.Mesh(g, skin); mesh.matrixAutoUpdate = false; mesh.matrix.copy(part.at); return mesh; }).concat(SEAM);
}

export function createDeep(environment, onChest) {
  const scene = new THREE.Scene(), rand = rng(21), stage = new THREE.Group(), k = kit(stage), TAU = Math.PI * 2;
  scene.environment = environment;
  scene.environmentIntensity = 0.32;
  scene.fog = new THREE.Fog('#17808c', 14, 48);
  scene.background = new THREE.Color();
  stage.position.y = BED;
  const sun = new THREE.DirectionalLight('#fff3dc', 2.6), glow = new THREE.HemisphereLight('#8fe6e6', '#3b5a4c', 1.5);
  sun.position.set(-5, 16, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  sun.target.position.set(0, BED, 0);
  scene.add(sun, sun.target, glow, stage);

  const bed = k.add(new THREE.Mesh(sand(), groundMat(false)));
  bed.castShadow = false;
  const height = (() => { const ray = new THREE.Raycaster(); bed.updateMatrixWorld(true); return (x, z) => { ray.set(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0)); return (ray.intersectObject(bed)[0]?.point.y ?? BED) - BED; }; })();
  stage.updateMatrixWorld(true);

  // Things that grow, kept to the sides and the back
  const place = (n, near, far, size) => Array.from({ length: n }, () => {
    for (;;) { const a = Math.PI * (0.92 + rand() * 1.16), r = near + rand() * (far - near), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.9 + 0.5; if (Math.abs(x) > 5.2 || z < -4) return [x, height(x, z) - 0.05, z, size * (0.7 + rand() * 0.6), rand() * TAU]; }
  });
  const d = new THREE.Object3D();
  const grow = (geo, material, list, tones) => {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([x, y, z, s, turn], i) => { d.position.set(x, y, z); d.rotation.set(0, turn, 0); d.scale.setScalar(s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); if (tones) mesh.setColorAt(i, new THREE.Color(tones[i % tones.length])); });
    mesh.castShadow = mesh.receiveShadow = true;
    stage.add(mesh);
  };
  const coral = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  for (const tones of [['#f0705e', '#f3a13e', '#e25a86'], ['#f6c453', '#e8705f', '#b96ad0']]) grow(branches(rand), coral, place(7, 6, 15, 1.35), tones);
  grow(brain(rand), coral, place(9, 5.6, 15, 0.75), ['#d78fa0', '#c9b26a', '#8fb36b', '#d98a5b']);
  grow(tubes(rand), new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), place(9, 6, 14, 1.1), ['#9a63c9', '#e3b23c', '#e0607a']);
  const weed = leafMat({ vertexColors: true }, 0.012);
  for (let i = 0; i < 2; i++) grow(kelp(rand), weed, place(11, 8, 19, 1.15));
  for (const [name, n, size] of [['boulder', 6, 2.6], ['mossrocks', 5, 3.4], ['boulder2', 7, 1.5]]) scatter(stage, name, place(n, 6.5, 18, size));
  scatter(stage, 'shell', Array.from({ length: 8 }, () => { const x = (rand() - 0.5) * 13, z = 3 + rand() * 2.6; return [x, height(x, z), z, 0.26, rand() * TAU]; }));

  // Shafts of light, brightest at the surface
  const beam = Object.assign(document.createElement('canvas'), { width: 64, height: 128 }), pen = beam.getContext('2d'), fade = pen.createLinearGradient(0, 0, 0, 128), side = pen.createLinearGradient(0, 0, 64, 0);
  fade.addColorStop(0, '#ffffff'); fade.addColorStop(1, '#ffffff00'); pen.fillStyle = fade; pen.fillRect(0, 0, 64, 128);
  side.addColorStop(0, '#000'); side.addColorStop(0.5, '#0000'); side.addColorStop(1, '#000'); pen.globalCompositeOperation = 'destination-out'; pen.fillStyle = side; pen.fillRect(0, 0, 64, 128);
  const light = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(beam), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, color: '#bff5ea' });
  const shafts = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + rand() * 2.6, 17), light); m.position.set((i - 4) * 3.1 + rand() * 2, 7.4, -4 - rand() * 9); m.rotation.z = -0.24; stage.add(m); return m; });

  // Three shoals and the bubbles
  const shoals = [[fish('#ffb13d', '#e2662c', '#ffd27a'), 9, 0.2], [fish('#6fc6e8', '#2a6fb0', '#d9f1ff'), 14, 0.14], [fish('#f4e27a', '#3a4a5e', '#f4e27a'), 6, 0.3]].map(([geo, n, size], s) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }), n);
    mesh.frustumCulled = false;
    stage.add(mesh);
    return { mesh, n, size, way: s % 2 ? -1 : 1, speed: 0.1 + s * 0.035, x: [2, -3, 1][s], y: [3.9, 5, 3.2][s], z: [-6, -8, -5.5][s], wide: [8, 9, 10][s], deep: [3, 3.5, 2.6][s], own: Array.from({ length: n }, () => [rand() * 0.9, (rand() - 0.5) * 1.3, (rand() - 0.5) * 1.6, rand() * TAU]) };
  });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#dffcff', transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.2, depthWrite: false }), 54), rise = Array.from({ length: 54 }, (_, i) => { const from = i % 3; return [[-6.4, 6.6, 1.6][from] + (rand() - 0.5) * 0.5, [-3, -2.4, -6.5][from] + (rand() - 0.5) * 0.5, rand() * 11, 0.03 + rand() * 0.07, 0.9 + rand() * 0.8]; });
  bubbles.frustumCulled = false;
  stage.add(bubbles);

  // Chests
  const X = [-3.3, 0, 3.3], lift = [0, 0, 0], chests = X.map((x, i) => {
    const g = k.sub(x, 0, 2.5), hinge = new THREE.Group();
    g.group.rotation.y = [0.3, 0, -0.3][i];
    g.group.add(hinge);
    g.group.scale.setScalar(1.5);
    g.group.traverse((o) => { o.userData.onClick = () => onChest(i); });
    const loot = g.many(GEO.coin, 40, 'metal'), glint = new THREE.PointLight('#ffcf6b', 0, 4, 1.6);
    loot.visible = false;
    loot.lay(Array.from({ length: 40 }, (_, j) => { const r = Math.sqrt(rand()); const a = rand() * TAU; return [Math.cos(a) * r * 0.34, 0.2 + (1 - r) * 0.2 + rand() * 0.04, Math.sin(a) * r * 0.16, 0.075, 0.022, 0.075, j % 5 ? C.gold : '#ffd879', a]; }));
    glint.position.set(0, 0.55, 0.1);
    g.group.add(glint);
    const catcher = g.add(new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ visible: false })));
    catcher.scale.set(1.05, 0.7, 0.7); catcher.castShadow = false; catcher.userData.onClick = () => onChest(i);
    return { g, hinge, loot, glint };
  });
  model('chest').then(([part]) => {
    for (const c of chests) {
      const [box, lid, seam] = cutChest(part), depth = 0.27;
      c.hinge.position.set(0, seam, -depth);
      lid.matrix.premultiply(new THREE.Matrix4().makeTranslation(0, -seam, depth));
      box.castShadow = lid.castShadow = box.receiveShadow = true;
      c.g.group.add(box); c.hinge.add(lid);
    }
  }, (err) => console.warn('The chest model did not load.', err));
  const pointer = k.cone(0.2, 0.36, C.gold, 0, 0, 2.5, { emissive: '#a86a00' });
  pointer.rotation.x = Math.PI; pointer.castShadow = false;

  // Piles of coins that show the numbers
  const slabs = [0, 1].map((i) => k.box(2.1, 0.12, 1.9, C.stone, i ? 2 : -2, 0.02, -1.4));
  const pile = k.many(GEO.coin, 700, 'metal'), tall = [0, 0], tone = [C.gold, C.gold], tags = [0, 1].map((i) => k.sign(' ', i ? 2 : -2, 1, -1.4, { h: 0.46 }));
  pile.position.y = 0.14;
  let current = 0;

  return {
    scene, stage,
    /** The deeper the island, the darker its water. */
    mood(depth) {
      const t = Math.min(1, depth / 40), water = new THREE.Color('#2a9ca3').lerp(new THREE.Color('#0a3350'), t);
      scene.fog.color.copy(water); scene.background.copy(water);
      sun.intensity = 2.8 - t * 1.5; glow.intensity = 1.6 - t * 0.75; light.opacity = 0.17 - t * 0.1;
    },
    haze(dist) { scene.fog.near = dist * 0.85; scene.fog.far = dist * 2.5; },
    chests(active, open) {
      current = active;
      chests.forEach((c, i) => { to(c.hinge.rotation, 'x', open[i] ? -1.75 : 0); c.loot.visible = open[i]; to(c.glint, 'intensity', open[i] ? 5 : 0); to(lift, i, i === active ? 1 : 0); });
      to(pointer.position, 'x', X[active]);
    },
    bars(list, full = 1e-9) {
      const top = Math.max(full, ...list.map((b) => Math.abs(b[1])));
      [0, 1].forEach((i) => {
        const b = list[i];
        slabs[i].visible = tags[i].visible = Boolean(b);
        to(tall, i, b ? (Math.abs(b[1]) / top) * HIGH : 0);
        if (b) { tone[i] = TONE[b[3]]; tags[i].write(`${b[0]} ${b[2]}`); }
      });
      slabs[0].position.x = tags[0].position.x = list.length > 1 ? -2 : 0;
    },
    draw() {
      const at = [slabs[0].position.x, 2];
      layStacks(pile, at.flatMap((x, i) => Array.from({ length: 7 }, (_, j) => ({ x: x + (j ? Math.cos((j / 6) * TAU) * 0.6 : 0), z: -1.4 + (j ? Math.sin((j / 6) * TAU) * 0.6 : 0), layers: [[tall[i], tone[i]]] }))), 0.27);
      tags.forEach((t, i) => { t.position.y = tall[i] + 0.62; });
    },
    tick(t) {
      const s = isCalm() ? 4 : t;
      for (const f of shoals) {
        f.own.forEach(([lag, dy, dr, w], i) => {
          const a = f.way * (s * f.speed + lag), r = 1 + dr * 0.12, wag = Math.sin(s * 7 + w) * 0.16;
          d.position.set(f.x + Math.cos(a) * f.wide * r, f.y + dy + Math.sin(s * 0.7 + w) * 0.14, f.z + Math.sin(a) * f.deep * r + dr);
          d.rotation.set(0, Math.atan2(-Math.sin(a) * f.wide * f.way, Math.cos(a) * f.deep * f.way) + wag, 0);
          d.scale.setScalar(f.size * (0.85 + lag * 0.3));
          d.updateMatrix();
          f.mesh.setMatrixAt(i, d.matrix);
        });
        f.mesh.instanceMatrix.needsUpdate = true;
      }
      rise.forEach(([x, z, from, r, v], i) => {
        const y = (from + s * v) % 11;
        d.position.set(x + Math.sin(y * 1.9 + i) * 0.13, y, z + Math.cos(y * 1.6 + i) * 0.1); d.rotation.set(0, 0, 0); d.scale.setScalar(r * (0.6 + y * 0.07)); d.updateMatrix();
        bubbles.setMatrixAt(i, d.matrix);
      });
      bubbles.instanceMatrix.needsUpdate = true;
      shafts.forEach((m, i) => { m.rotation.z = -0.24 + Math.sin(s * 0.25 + i) * 0.03; });
      pointer.position.y = 1.95 + Math.sin(s * 2.4) * 0.08;
    },
  };
}
