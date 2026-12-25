// Detailed models shared by the exhibits.
import * as THREE from 'three';
import { C, GEO, join, lathe } from './kit.js';

export const SKIN = ['#a86b42', '#e0aa7d', '#7a4a2c', '#c98d5e'], HAIR = ['#241a14', '#4a2f1c', '#15110f', '#6b4423'];

const capsule = (r, h, x, y, z, tiltZ = 0, tiltX = 0) => new THREE.CapsuleGeometry(r, h, 4, 10).rotateZ(tiltZ).rotateX(tiltX).translate(x, y, z);
const ball = (sx, sy, sz, x, y, z) => new THREE.SphereGeometry(1, 16, 12).scale(sx, sy, sz).translate(x, y, z);
const BODY = {
  legs: join([capsule(0.065, 0.36, -0.075, 0.27, 0), capsule(0.065, 0.36, 0.075, 0.27, 0), ball(0.06, 0.04, 0.1, -0.08, 0.035, 0.035), ball(0.06, 0.04, 0.1, 0.08, 0.035, 0.035)]),
  shirt: join([lathe([[0, 0.44], [0.145, 0.44], [0.14, 0.58], [0.175, 0.76], [0.165, 0.84], [0.07, 0.9], [0.05, 0.93]], 18).scale(1, 1, 0.66), capsule(0.043, 0.24, -0.205, 0.7, 0.015, -0.16, -0.12), capsule(0.043, 0.24, 0.205, 0.7, 0.015, 0.16, -0.12)]),
  skin: join([new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10).translate(0, 0.94, 0), ball(0.098, 0.125, 0.108, 0, 1.07, 0.008), ball(0.016, 0.022, 0.02, 0, 1.06, 0.118), ball(0.02, 0.03, 0.02, -0.098, 1.07, 0), ball(0.02, 0.03, 0.02, 0.098, 1.07, 0),
    ball(0.036, 0.05, 0.036, -0.232, 0.53, 0.05), ball(0.036, 0.05, 0.036, 0.232, 0.53, 0.05)]),
  hair: join([new THREE.SphereGeometry(1, 16, 10, 0, 6.3, 0, 1.75).scale(0.109, 0.13, 0.118).rotateX(-0.42).translate(0, 1.085, -0.006), ball(0.013, 0.013, 0.008, -0.036, 1.085, 0.112), ball(0.013, 0.013, 0.008, 0.036, 1.085, 0.112)]),
};
/** A crowd. lay([[x, y, z, size, turn, shirt colour, which face], ...]) */
export function people(k, cap) {
  const parts = Object.fromEntries(Object.entries(BODY).map(([name, geo]) => [name, k.many(geo, cap, name === 'skin' ? 'plain' : 'cloth')]));
  return {
    lay(list) {
      const color = { legs: () => '#33434e', shirt: (shirt) => shirt, skin: (_, i) => SKIN[i % 4], hair: (_, i) => HAIR[(i * 7 + 1) % 4] };
      for (const name in parts) parts[name].lay(list.map(([x, y, z, s, turn, shirt, face]) => [x, y, z, s, s, s, color[name](shirt, face), turn]));
    },
  };
}

export function teaStall(k, x, z, s = 1) {
  const st = k.sub(x, 0, z);
  st.group.scale.setScalar(s);
  st.box(3, 0.95, 0.85, C.wood, 0, 0.05, 0);
  st.box(3.1, 0.12, 0.95, C.bark, 0, 0, 0);
  for (const px of [-1.47, -0.5, 0.5, 1.47]) st.box(0.1, 0.9, 0.05, C.bark, px, 0.08, 0.44);
  st.box(3.3, 0.09, 1.15, C.cream, 0, 1, 0.02);
  for (const px of [-1.45, 1.45]) for (const pz of [-0.75, 0.55]) st.box(0.1, pz < 0 ? 2.75 : 2.42, 0.1, C.bark, px, 0, pz);
  const awning = st.sub(0, 2.56, -0.1);
  awning.group.rotation.x = 0.24;
  for (let i = 0; i < 9; i++) {
    const c = i % 2 ? C.white : C.down, px = -1.52 + i * 0.38;
    awning.box(0.38, 0.045, 1.75, c, px, 0, 0, { look: 'cloth' });
    awning.box(0.36, 0.2, 0.03, c, px, -0.18, 0.88, { look: 'cloth' });
    awning.tube(0.18, 0.03, c, px, -0.18, 0.865, { look: 'cloth' }).rotation.x = Math.PI / 2;
  }
  st.box(2.8, 0.06, 0.32, C.wood, 0, 1.72, -0.72);
  const jars = ['#b5542e', '#d9a441', '#6f8f4e', '#8a4f7d', '#c9713a', '#4f7f8a', '#b5542e'];
  jars.forEach((c, i) => { st.tube(0.11, 0.26, c, -1.15 + i * 0.38, 1.78, -0.72, { look: 'china' }); st.tube(0.085, 0.06, C.wood, -1.15 + i * 0.38, 2.04, -0.72); });
  st.plaque('Mira’s Tea', 1.7, 0.4, 0, 0.56, 0.475);
  st.prop('teaset', -0.85, 1.09, 0.12, 0.95, 0.4);
  st.prop('lantern', 1.28, 1.09, 0.2, 0.55, 0.5);
  st.prop('barrel', -2.05, 0, -0.2, 0.95, 0.4);
  st.prop('crate', 2.05, 0, -0.35, 0.8, 0.25);
  people(st, 1).lay([[0.45, 0.32, -0.45, 1.25, 0, C.up, 0]]);
  st.box(1, 0.32, 0.5, C.wood, 0.45, 0, -0.62);
  return st;
}

const COLUMN = lathe([[0, 0], [1.4, 0], [1.4, 0.04], [1.15, 0.07], [1, 0.1], [0.84, 0.88], [1.05, 0.91], [1.3, 0.95], [1.3, 1], [0, 1]], 20);
export function bank(k) {
  for (let i = 0; i < 3; i++) k.box(3.3 - i * 0.24, 0.1, 2.7 - i * 0.24, C.stone, 0, i * 0.1, 0);
  k.box(2.3, 1.45, 1.55, C.cream, 0, 0.3, -0.16);
  k.box(0.62, 1.02, 0.08, C.bark, 0, 0.3, 0.63);
  k.box(0.78, 0.09, 0.14, C.stone, 0, 1.32, 0.64);
  k.ball(0.035, C.gold, 0.2, 0.8, 0.69);
  for (const x of [-0.78, 0.78]) { k.box(0.44, 0.72, 0.05, C.white, x, 0.6, 0.625); k.box(0.36, 0.64, 0.05, '#2c5568', x, 0.64, 0.635, { look: 'window' }); }
  const posts = k.many(COLUMN, 4, 'stone');
  posts.lay([-1.12, -0.42, 0.42, 1.12].map((x) => [x, 0.3, 0.96, 0.11, 1.45, 0.11, '#f4eddc']));
  k.box(2.75, 0.2, 2.42, C.stone, 0, 1.75, 0.03);
  k.box(2.95, 0.07, 2.6, C.white, 0, 1.95, 0.03);
  const prism = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.42, 0), new THREE.Vector2(1.42, 0), new THREE.Vector2(0, 0.62)]), { depth: 2.3, bevelEnabled: false }).translate(0, 0, -1.15);
  k.add(new THREE.Mesh(prism, k.colorMat(C.cream)), 0, 2.02, 0.03);
  for (const s of [-1, 1]) k.box(1.66, 0.09, 2.62, '#b9583c', s * 0.73, 2.28, 0.03, { look: 'tiles' }).rotation.z = -s * 0.411;
  const seal = k.add(new THREE.Mesh(GEO.coin, k.colorMat(C.gold)), 0, 2.24, 1.19);
  seal.scale.set(0.17, 0.05, 0.17); seal.rotation.x = Math.PI / 2;
  for (const x of [-1.95, 1.95]) k.prop('plant', x, 0, 1, 0.8);
}

export function lampPost(k, x, z) {
  const s = x < 0 ? 1 : -1; // the arm points inwards
  k.box(0.13, 2.5, 0.13, C.bark, x, 0, z);
  k.box(0.3, 0.12, 0.3, C.stone, x, 0, z);
  k.box(0.72, 0.09, 0.09, C.bark, x + s * 0.28, 2.32, z);
  k.prop('lantern', x + s * 0.5, 1.74, z, 0.58);
}

/** A hot-air balloon with a basket, standing on y = 0 of its own group. */
export function balloon(k) {
  const outline = [[0.16, 0], [0.3, 0.16], [0.62, 0.55], [0.86, 0.95], [0.93, 1.25], [0.86, 1.6], [0.62, 1.92], [0.3, 2.08], [0, 2.12]];
  const curve = new THREE.SplineCurve(outline.map((p) => new THREE.Vector2(...p))), n = 16, pts = curve.getPoints(26);
  const skins = [[], []];
  for (let g = 0; g < n; g++) { // each cloth panel bulges between its seams
    const geo = new THREE.LatheGeometry(pts, 5, (g / n) * 6.2832, 6.2832 / n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (!r) continue; const a = Math.atan2(p.getX(i), p.getZ(i)) - (g / n) * 6.2832, f = 1 + 0.07 * Math.sin(((((a % 6.2832) + 6.2832) % 6.2832) / (6.2832 / n)) * Math.PI); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    geo.computeVertexNormals();
    skins[g % 2].push(geo);
  }
  [C.gold, '#fff4dc'].forEach((c, i) => k.add(new THREE.Mesh(join(skins[i]), k.colorMat(c, { look: 'cloth', side: THREE.DoubleSide })), 0, 0.35, 0));
  k.box(0.44, 0.34, 0.44, C.wood, 0, -0.42, 0);
  k.box(0.5, 0.06, 0.5, C.bark, 0, -0.1, 0);
  for (const x of [-0.21, 0.21]) for (const z of [-0.21, 0.21]) { const r = k.tube(0.012, 0.62, C.bark, x, -0.08, z, { look: 'plain' }); r.rotation.set(z * -0.25, 0, x * 0.25); }
}

/** A flower bed's worth of leaves on short stems, one unit tall. */
export const leafy = (() => {
  const list = [];
  for (let i = 0; i < 17; i++) {
    const g = new THREE.PlaneGeometry(0.34, 0.62, 2, 4).translate(0, 0.31, 0), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const t = p.getY(j) / 0.62, x = p.getX(j) * Math.sin(Math.min(1, t * 0.9 + 0.12) * Math.PI) * 1.05; p.setXYZ(j, x, t * 0.6 - t * t * 0.14, t * t * 0.3 + Math.abs(x) * 0.35); }
    g.computeVertexNormals();
    list.push(g.rotateX(0.25 + (i % 3) * 0.3).rotateY(i * 2.4).translate(0, (i / 17) * 0.5, 0));
  }
  return join(list);
})();

export const jar = lathe([[0, 0], [0.92, 0], [1, 0.05], [1, 0.72], [0.74, 0.86], [0.74, 0.96], [0.8, 0.97], [0.8, 1], [0.7, 1]], 32);
export const bowl = lathe([[0, 0], [0.55, 0], [0.62, 0.12], [1, 1], [0.93, 1], [0.55, 0.3], [0, 0.26]], 32);

/** A three-sided roof, one unit in every direction, standing on y = 0. */
export const roof = (() => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  g.attributes.uv.array.fill(0);
  return g;
})();
export function house(k, x, z, { s = 1, turn = 0, tiles = '#b9583c' } = {}) {
  const h = k.sub(x, 0, z);
  h.group.rotation.y = turn;
  h.group.scale.setScalar(s);
  h.box(2.1, 0.12, 1.7, C.stone, 0, 0, 0);
  h.box(1.9, 1.1, 1.4, '#f3e6cf', 0, 0.12, 0, { look: 'stone' });
  const gable = h.add(new THREE.Mesh(roof, k.colorMat('#f3e6cf', { look: 'cloth' })), 0, 1.22, 0);
  gable.scale.set(1.9, 0.72, 1.38);
  for (const side of [-1, 1]) h.box(1.32, 0.09, 1.72, tiles, side * 0.53, 1.55, 0, { look: 'tiles' }).rotation.z = -side * 0.647;
  h.box(0.26, 0.7, 0.26, '#a85c45', 0.55, 1.6, -0.3, { look: 'stone' });
  h.box(0.4, 0.78, 0.06, C.bark, 0, 0.12, 0.71);
  h.ball(0.025, C.gold, 0.13, 0.5, 0.755);
  for (const wx of [-0.62, 0.62]) { h.box(0.44, 0.44, 0.05, C.white, wx, 0.5, 0.7); h.box(0.35, 0.35, 0.05, '#5b8aa6', wx, 0.545, 0.715, { look: 'window' }); h.box(0.5, 0.05, 0.12, C.wood, wx, 0.46, 0.74); }
  return h;
}

export const sack = join([lathe([[0, 0], [0.62, 0], [0.86, 0.12], [0.92, 0.42], [0.78, 0.74], [0.32, 0.9], [0.24, 0.95], [0.42, 1.12], [0.3, 1.1], [0, 1]], 14).scale(1, 1, 0.78)]);

/** A counter with an awning and somebody behind it. */
export function booth(k, x, z, color, shirt = C.blue) {
  const b = k.sub(x, 0, z);
  b.box(3.4, 1, 0.8, C.wood, 0, 0, 0);
  b.box(3.6, 0.08, 1, C.cream, 0, 1, 0);
  for (const px of [-1.65, 1.65]) b.box(0.1, 2.5, 0.1, C.bark, px, 0, -0.3);
  for (let i = 0; i < 9; i++) { b.box(0.4, 0.045, 1.5, i % 2 ? C.white : color, -1.6 + i * 0.4, 2.48, 0.05, { look: 'cloth' }).rotation.x = 0.24; b.box(0.38, 0.17, 0.03, i % 2 ? C.white : color, -1.6 + i * 0.4, 2.14, 0.78, { look: 'cloth' }); }
  people(b, 1).lay([[0, 0.3, -0.62, 1.2, 0, shirt, 1]]);
  return b;
}
