// The ground, the sea and everything that grows. No lessons in here.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { C, TEX, join, mat, lathe, scatter, isCalm } from './kit.js';

export const TOP = 0.9; // height of an island's surface above the sea
export const time = { value: 0 }; // shared by every shader that moves

const noise3 = new ImprovedNoise(), noise = (x, z, k = 0) => noise3.noise(x, z, k);
const smooth = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;

/** The shape of one island. height(x, z) is in local coordinates; shore(a) is the distance to the water at an angle. */
export function islandShape(big, deep, rand) {
  const [a1, a2, a3, seed] = [rand() * 6.3, rand() * 6.3, rand() * 6.3, rand() * 90];
  const R = 6.7 * big;
  const shore = (a) => R * (1 + 0.05 * Math.sin(2 * a + a1) + 0.04 * Math.sin(3 * a + a2) + 0.025 * Math.sin(5 * a + a3));
  function height(x, z) {
    const r = Math.hypot(x, z), t = r / shore(Math.atan2(z, x)), bumps = noise(x * 0.45, z * 0.45, seed), fine = noise(x * 1.7, z * 1.7, seed);
    if (deep) { // a rocky shelf with a low cliff
      const edge = t + bumps * 0.05 + fine * 0.025;
      let h = mix(TOP, 0.2, smooth(edge, 0.86, 0.93));
      h = mix(h, -0.35, smooth(edge, 0.95, 1.06));
      h = mix(h, -3.2, smooth(edge, 1.06, 1.5));
      return h + (t > 0.84 ? (bumps * 0.22 + fine * 0.16) * smooth(t, 0.84, 0.92) : 0);
    }
    let h = mix(TOP, 0.42, smooth(t, 0.8, 0.92));
    h = mix(h, -0.42, smooth(t, 0.88, 1.12));
    h = mix(h, -3, smooth(t, 1.06, 1.62));
    return h + bumps * 0.1 * smooth(t, 0.8, 0.9);
  }
  return { shore, height, seed, R };
}

/** Ground mesh. The `mixer` attribute says how much grass, sand and rock shows at each point. */
export function ground(shape, deep) {
  const rings = 46, spokes = 112, pos = [0, TOP, 0], blend = [], index = [], reach = 1.62;
  for (let i = 1; i <= rings; i++) for (let j = 0; j < spokes; j++) {
    const a = (j / spokes) * Math.PI * 2, t = i < 14 ? (i / 14) * 0.78 : 0.78 + ((i - 14) / (rings - 14)) ** 1.35 * (reach - 0.78), r = t * shape.shore(a);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.push(x, shape.height(x, z), z);
  }
  for (let j = 0; j < spokes; j++) index.push(0, 1 + ((j + 1) % spokes), 1 + j);
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < spokes; j++) {
    const a = 1 + i * spokes + j, b = 1 + i * spokes + ((j + 1) % spokes);
    index.push(a, b, a + spokes, b, b + spokes, a + spokes);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const up = geo.attributes.normal;
  for (let i = 0; i < up.count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], r = Math.hypot(x, z), wild = noise(x * 0.8, z * 0.8, shape.seed + 5) * 0.8 + noise(x * 2.3, z * 2.3, shape.seed) * 0.4;
    const worn = smooth(3.9 + wild * 1.6 - r, 0, 1.6) * 0.75; // feet have worn the grass away in the middle
    const steep = smooth(1 - up.getY(i), deep ? 0.06 : 0.16, deep ? 0.26 : 0.4), low = smooth(0.62 + wild * 0.16 - y, 0, 0.22);
    const rock = Math.max(steep, deep ? low : 0), sand = Math.max(low, worn) * (1 - rock);
    blend.push(Math.max(0, 1 - rock - sand), sand, rock);
  }
  geo.setAttribute('mixer', new THREE.Float32BufferAttribute(blend, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(up.count * 2), 2));
  return geo;
}

const groundMats = [];
export function groundMat(deep) {
  if (groundMats[+deep]) return groundMats[+deep];
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  if (TEX.grass && TEX.sand && TEX.rock) {
    m.map = TEX.grass.map; m.normalMap = TEX.grass.normal;
    const tint = (tex, color) => { const c = new THREE.Color(color), a = TEX[tex].avg; return { value: new THREE.Vector3(c.r / a.r, c.g / a.g, c.b / a.b) }; };
    const uniforms = { sandMap: { value: TEX.sand.map }, rockMap: { value: TEX.rock.map }, sandN: { value: TEX.sand.normal }, rockN: { value: TEX.rock.normal },
      grassTint: tint('grass', deep ? '#5b7a45' : '#7c9950'), sandTint: tint('sand', deep ? '#a89a7c' : '#ecd29c'), rockTint: tint('rock', deep ? '#7d7f80' : '#a08d74'), seaTime: time };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mixer;\nvarying vec3 vMix;\nvarying vec3 vAt;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMix = mixer;\nvAt = (modelMatrix * vec4(position, 1.)).xyz;\nvMapUv = vNormalMapUv = vAt.xz * .42;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D sandMap, rockMap, sandN, rockN;
          uniform vec3 grassTint, sandTint, rockTint;
          uniform float seaTime;
          varying vec3 vMix; varying vec3 vAt;
          vec2 cliff() { return vec2((vAt.x + vAt.z) * .3, vAt.y * .5 + (vAt.x - vAt.z) * .3); }`)
        .replace('#include <map_fragment>', `
          vec3 g = texture2D(map, vMapUv).rgb * grassTint, sd = texture2D(sandMap, vMapUv * .8).rgb * sandTint, rk = texture2D(rockMap, cliff()).rgb * rockTint;
          float broad = texture2D(map, vMapUv * .13).g / .2;
          g *= mix(.8, 1.15, clamp(broad, 0., 1.));
          // the brighter grain wins at the seams, so grass breaks up into sand instead of fading
          vec3 w = max(vMix + vec3(g.g, sd.g, rk.g) * .35 * step(.001, vMix), 0.);
          w = max(w - (max(w.x, max(w.y, w.z)) - .22), 0.); w /= w.x + w.y + w.z;
          vec3 land = g * w.x + sd * w.y + rk * w.z;
          float wet = smoothstep(.16, -.02, vAt.y);
          land *= mix(1., .58, wet);
          float depth = max(0., -vAt.y);
          // sunlight focused by the ripples above
          vec2 q = vAt.xz * 1.5; float t = seaTime * .7;
          float net = abs(sin(q.x + sin(q.y * 1.3 + t)) + sin(q.y * 1.1 + sin(q.x * .9 - t * 1.2)) + sin((q.x + q.y) * .8 + t * .6)) / 3.;
          land *= 1. + pow(1. - net, 9.) * .9 * smoothstep(.02, .3, depth);
          diffuseColor.rgb *= land;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .35, wet * step(-.02, vAt.y));')
        .replace('#include <normal_fragment_maps>', `
          vec3 mapN = texture2D(normalMap, vMapUv).xyz * w.x + texture2D(sandN, vMapUv * .8).xyz * w.y + texture2D(rockN, cliff()).xyz * w.z;
          mapN = mapN * 2. - 1.;
          normal = normalize(tbn * mapN);`);
    };
  } else m.color.set(deep ? C.moss : C.grass);
  return (groundMats[+deep] = m);
}

/** Ripples that repeat without a seam: a sum of waves that each fit the tile a whole number of times. */
function rippleTexture(rand) {
  const N = 256, waves = Array.from({ length: 34 }, () => { const a = rand() * 6.283, f = 2 + rand() ** 1.6 * 15; return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rand() * 6.283, 1 / (1 + f * 0.7)]; });
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, p, amp] of waves) { const c = Math.cos(((kx * x + ky * y) / N) * 6.283 + p) * amp; dx += kx * c; dy += ky * c; }
    data.set([128 + dx * 11, 128 + dy * 11, 255, 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** `sites` are { x, z, shape }. A baked map of the water's depth drives colour, clearness and surf. */
export function makeSea(sites, rand) {
  const pad = 14, xs = sites.map((s) => s.x), zs = sites.map((s) => s.z), x0 = Math.min(...xs) - pad, z0 = Math.min(...zs) - pad;
  const size = Math.max(Math.max(...xs) + pad - x0, Math.max(...zs) + pad - z0), N = 1024, MAX = 3, bed = new Uint8Array(N * N).fill(255);
  for (const s of sites) {
    const reach = s.shape.R * 1.8, at = (v, o) => Math.max(0, Math.min(N, Math.round(((v - o) / size) * N)));
    for (let j = at(s.z - reach, z0); j < at(s.z + reach, z0); j++) for (let i = at(s.x - reach, x0); i < at(s.x + reach, x0); i++) {
      const x = x0 + ((i + 0.5) / N) * size - s.x, z = z0 + ((j + 0.5) / N) * size - s.z;
      if (x * x + z * z > reach * reach) continue;
      const d = Math.max(0, Math.min(1, -s.shape.height(x, z) / MAX)) * 255, k = j * N + i;
      if (d < bed[k]) bed[k] = d;
    }
  }
  const depth = new THREE.DataTexture(bed, N, N, THREE.RedFormat);
  depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.2, transparent: true, depthWrite: false });
  m.normalMap = rippleTexture(rand);
  const uniforms = { depthMap: { value: depth }, area: { value: new THREE.Vector3(x0, z0, size) }, seaTime: time };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSea;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSea = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D depthMap;\nuniform vec3 area;\nuniform float seaTime;\nvarying vec2 vSea;')
      .replace('#include <map_fragment>', `
        vec2 where = (vSea - area.xy) / area.z;
        float d = (where.x < 0. || where.y < 0. || where.x > 1. || where.y > 1.) ? 1. : texture2D(depthMap, where).r;
        float far = smoothstep(4., -85., vSea.y); // the further out, the darker
        vec3 shallow = mix(vec3(.17, .62, .58), vec3(.05, .36, .42), far), open = mix(vec3(.018, .24, .33), vec3(.006, .065, .15), far);
        vec3 water = mix(shallow, open, smoothstep(.05, .85, d));
        vec2 r1 = texture2D(normalMap, vSea * .11 + seaTime * vec2(.012, .007)).xy - .5, r2 = texture2D(normalMap, vSea.yx * .043 - seaTime * vec2(.004, .009)).xy - .5;
        vec2 r3 = texture2D(normalMap, vSea * .37 + seaTime * vec2(-.02, .025)).xy - .5;
        vec2 ripple = r1 * .8 + r2 * .8 + r3 * .6;
        water *= 1. + (r2.x + r1.y) * .35;
        // surf: a broken white line at the edge and two softer ones rolling in
        float roll = d * 22. + ripple.x * 5. + ripple.y * 4.;
        float edge = smoothstep(.055, .0, d + ripple.x * .06);
        float lines = smoothstep(.8, 1., sin(roll - seaTime * .9)) * smoothstep(.24, .03, d);
        float foam = clamp(edge + lines * .55, 0., 1.) * smoothstep(-.35, .35, ripple.y * 3. + .25);
        diffuseColor.rgb = mix(water, vec3(.93, .98, .97), foam);
        diffuseColor.a = max(mix(.18, 1., smoothstep(0., .5, d)), foam);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .8, foam);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-ripple.x * .36, 1., -ripple.y * .36)), 0.)).xyz);');
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), m);
  sea.receiveShadow = true;
  sea.renderOrder = 1;
  return sea;
}

// Plants. The higher a point is, the more the wind moves it.
export function leafMat(extra, sway, upright = false) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75, ...extra });
  m.onBeforeCompile = (s) => {
    s.uniforms.seaTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float seaTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float w = seaTime * 1.3 + instanceMatrix[3].x * .35 + instanceMatrix[3].z * .2;
          transformed.xz += vec2(sin(w), cos(w * .8)) * position.y * position.y * ${sway.toFixed(3)};
        #endif`);
  };
  if (upright) { const old = m.onBeforeCompile; m.onBeforeCompile = (s) => { old(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; } // both sides of a blade catch the sky
  m.customProgramCacheKey = () => `leaf${sway}${upright}`;
  return m;
}
export const paint = (geo, color) => { const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); return geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); };

function palmShapes(rand) {
  const lean = 0.5 + rand() * 0.5, tall = 2.9 + rand() * 0.8, spine = (t) => new THREE.Vector3(lean * t * t, tall * t, 0);
  const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(spine)), trunk = new THREE.TubeGeometry(curve, 22, 1, 9);
  const p = trunk.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { // taper, a swollen foot, and a ring for every fallen leaf
    const k = Math.floor(i / 10), t = k / 22, r = 0.15 - 0.075 * t + 0.09 * Math.exp(-t * 14) + (k % 2) * 0.012;
    c.copy(curve.getPointAt(t));
    v.fromBufferAttribute(p, i).sub(c).normalize().multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const uv = trunk.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 2, uv.getX(i) * 6);
  trunk.computeVertexNormals();
  const top = spine(1), pos = [], col = [], fronds = 15, tone = new THREE.Color();
  const tri = (...pts) => { for (const q of pts) { pos.push(q.x, q.y, q.z); tone.toArray(col, col.length); } };
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * 6.283 * 2.02 + rand() * 0.3, lift = f < 6 ? 0.95 : 0.35 + rand() * 0.3, long = 1.35 + rand() * 0.4, droop = f < 6 ? 0.95 : 1.35;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-out.z, 0, out.x);
    const at = (t) => top.clone().addScaledVector(out, long * t * (1 - 0.18 * t)).add(new THREE.Vector3(0, lift * t - droop * t * t, 0));
    for (let i = 1; i <= 22; i++) {
      const t = i / 22, root = at(t), next = at(t + 0.035), len = 0.44 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86) + 0.05;
      tone.set(i % 3 ? '#5f8f3a' : '#74a344').offsetHSL(rand() * 0.02, 0, (rand() - 0.6) * 0.07 - (f >= 6 ? 0.03 : 0));
      for (const s of [-1, 1]) {
        const tip = root.clone().addScaledVector(side, s * len).addScaledVector(out, len * 0.5).add(new THREE.Vector3(0, -len * (0.32 + t * 0.35), 0));
        tri(root, next, tip);
      }
    }
    tone.set('#a3a85a');
    for (let i = 0; i < 8; i++) { const q = at(i / 8), n = at((i + 1) / 8), w = 0.022 * (1 - i / 9); tri(q.clone().addScaledVector(side, w), n, q.clone().addScaledVector(side, -w)); }
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  crown.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  crown.computeVertexNormals();
  crown.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  const nuts = join([0, 1, 2, 3].map((i) => paint(new THREE.IcosahedronGeometry(0.1, 1).translate(top.x + Math.cos(i * 1.7) * 0.15, top.y - 0.1 - (i % 2) * 0.05, Math.sin(i * 1.7) * 0.15), '#6d4a2a')));
  return { trunk, crown: join([crown, nuts]) };
}

/** Draws a plant onto a see-through picture. */
function cutout(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = canvas.getContext('2d');
  pen.lineCap = 'round';
  draw(pen);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function pineShapes(rand) {
  const trunk = new THREE.CylinderGeometry(0.02, 0.13, 3.3, 9, 1).translate(0, 1.65, 0), sprays = [];
  for (let k = 0; k < 13; k++) for (let i = 0; i < 7; i++) {
    const t = k / 12, y = 0.55 + t * 2.65, long = (1.12 - t * 0.98) * (0.85 + rand() * 0.3), a = (i / 7) * 6.283 + k * 0.9 + rand() * 0.3;
    const g = new THREE.PlaneGeometry(long * 0.72, long, 2, 3).rotateX(-Math.PI / 2).translate(0, 0, -long / 2), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const r = -p.getZ(j) / long; p.setY(j, -r * r * 0.34 * long + (1 - t) * 0.02 - Math.abs(p.getX(j)) * 0.35 + t * r * 0.3 * long); }
    sprays.push(g.rotateY(a).translate(0, y, 0));
  }
  const needles = join(sprays);
  needles.computeVertexNormals();
  return { trunk, needles };
}
const branchPicture = (rand) => cutout(192, 256, (pen) => {
  const stroke = (x, y, x2, y2, w, c) => { pen.strokeStyle = c; pen.lineWidth = w; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x2, y2); pen.stroke(); };
  const twig = (x, y, a, len) => {
    stroke(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 3, '#5b4630');
    for (let i = 0; i < len; i += 2.2) for (const s of [-1, 1]) {
      const n = 13 * (1 - (i / len) * 0.55), b = a + s * (0.75 + rand() * 0.3), px = x + Math.cos(a) * i, py = y + Math.sin(a) * i;
      stroke(px, py, px + Math.cos(b) * n, py + Math.sin(b) * n, 2.6, `hsl(${128 + rand() * 24} ${26 + rand() * 12}% ${20 + rand() * 17}%)`);
    }
  };
  twig(96, 254, -Math.PI / 2, 236);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) twig(96, 236 - i * 24, -Math.PI / 2 + s * 0.95, 88 * (1 - i / 11));
});
const grassPicture = (rand) => cutout(128, 128, (pen) => {
  for (let i = 0; i < 44; i++) {
    const x = 18 + rand() * 92, h = 50 + rand() * 72, bend = (rand() - 0.5) * 56, w = 2 + rand() * 2.4;
    pen.fillStyle = `hsl(${74 + rand() * 24} ${38 + rand() * 18}% ${30 + rand() * 22}%)`;
    pen.beginPath(); pen.moveTo(x - w, 128); pen.quadraticCurveTo(x - w * 0.4 + bend * 0.3, 128 - h * 0.6, x + bend, 128 - h); pen.quadraticCurveTo(x + w * 0.6 + bend * 0.3, 128 - h * 0.6, x + w, 128); pen.fill();
  }
});

/** Trees, grass, stones and shells for every island at once, so each kind is one drawing call. */
export function plant(scene, sites, rand) {
  const tall = [];
  const trees = { palm: [[], []], pine: [[], []] }, tufts = [], props = {}, prop = (name, ...at) => (props[name] ??= []).push(at);
  const TAU = Math.PI * 2;
  for (const { x, z, big, deep, shape, stage } of sites) {
    const feet = stage.children.filter((o) => !o.isSprite).map((o) => new THREE.Box3().setFromObject(o)).filter((b) => b.min.y < TOP + 0.4); // no grass through the furniture
    const free = ([px, , pz]) => !feet.some((b) => px > b.min.x - 0.25 && px < b.max.x + 0.25 && pz > b.min.z - 0.25 && pz < b.max.z + 0.25);
    const spot = (a, t) => { const r = shape.shore(a) * t, px = Math.cos(a) * r, pz = Math.sin(a) * r; return [x + px, shape.height(px, pz), z + pz]; };
    // Trees stand behind the model, so they frame it and never hide it
    const count = deep ? 7 : 4;
    for (let i = 0; i < count; i++) {
      const a = Math.PI * (1.08 + (i / (count - 1)) * 0.84) + (rand() - 0.5) * 0.12, [px, py, pz] = spot(a, 0.8 + rand() * 0.05);
      trees[deep ? 'pine' : 'palm'][i % 2].push([px, py - 0.06, pz, (deep ? 0.55 + rand() * 0.5 : 0.78 + rand() * 0.3) * Math.sqrt(big), rand() * TAU]);
    }
    for (let i = 0; i < 150 * big; i++) {
      const a = rand() * TAU, t = 0.6 + rand() * 0.24, at = spot(a, t);
      if (at[1] > 0.6 && free(at)) tufts.push([...at, 0.2 + rand() * 0.2, rand() * TAU]);
    }
    for (let i = 0; i < 5; i++) { const a = rand() * TAU, at = spot(a, 0.93 + rand() * 0.16); prop(deep ? 'mossrocks' : i % 2 ? 'boulder' : 'boulder2', at[0], at[1] - 0.12, at[2], (deep ? 1 : 0.5) + rand() * 0.9, rand() * TAU); }
    for (let i = 0; i < 3; i++) { const at = spot(Math.PI * (1.05 + rand() * 0.9), 0.76 + rand() * 0.08); prop(deep || i % 2 ? 'fern' : 'shrub', ...at, 0.55 + rand() * 0.35, rand() * TAU); }
    if (deep) prop('stump', ...spot(Math.PI * 0.9 + rand() * 0.2, 0.78), 0.8, rand() * TAU);
    else {
      for (let i = 0; i < 3; i++) prop('shell', ...spot(rand() * Math.PI, 0.94), 0.22, rand() * TAU);
    }
  }
  const d = new THREE.Object3D();
  const plantAll = (geo, material, list, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    mesh.lay = (inTheWay = () => false) => {
      list.forEach(([x, y, z, s, turn], i) => { d.position.set(x, y, z); d.rotation.y = turn; d.scale.setScalar(inTheWay(x, z) ? 1e-5 : s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    };
    mesh.lay();
    if (shadow) tall.push(mesh);
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const bark = new THREE.MeshStandardMaterial({ map: TEX.bark?.map ?? null, normalMap: TEX.bark?.normal ?? null, color: TEX.bark ? '#c9ad8c' : C.bark, roughness: 0.95 });
  const palmLeaf = leafMat({ vertexColors: true }, 0.004), needleMat = leafMat({ map: branchPicture(rand), alphaTest: 0.42 }, 0.003);
  for (const i of [0, 1]) {
    if (trees.palm[i].length) { const { trunk, crown } = palmShapes(rand); plantAll(trunk, bark, trees.palm[i]); plantAll(crown, palmLeaf, trees.palm[i]); }
    if (trees.pine[i].length) { const { trunk, needles } = pineShapes(rand); plantAll(trunk, bark, trees.pine[i]); plantAll(needles, needleMat, trees.pine[i]); }
  }
  const blade = join([0, 1, 2].map((i) => new THREE.PlaneGeometry(1.2, 1).translate(0, 0.46, 0).rotateY((i * Math.PI) / 3)));
  blade.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; }); // lit like the ground it grows from
  plantAll(blade, leafMat({ map: grassPicture(rand), alphaTest: 0.4 }, 0.12, true), tufts, false);
  for (const [name, list] of Object.entries(props)) scatter(scene, name, list);
  /** Hide the trees that would stand between the camera and island `s`. */
  return (s) => { for (const mesh of tall) mesh.lay(s && ((x, z) => z > s.z + 5 && z < s.z + 24 && Math.abs(x - s.x) < 13)); };
}

/** A wooden pier from the beach out to where the boat waits. */
export function pier(k, shape, angle) {
  const from = shape.shore(angle) * 0.9, g = k.sub();
  g.group.rotation.y = -angle;
  for (let i = 0; i < 9; i++) g.box(0.27, 0.07, 1.05 + (i % 3) * 0.05, C.wood, from + i * 0.3, 0.5, 0);
  for (const z of [-0.4, 0.4]) g.box(2.6, 0.09, 0.09, C.bark, from + 1.2, 0.41, z);
  for (const x of [0.5, 1.5, 2.35]) for (const z of [-0.5, 0.5]) g.tube(0.07, x > 2 ? 2.1 : 1.7, C.bark, from + x, -1.2, z, { look: 'bark' });
}

export function boatModel(k) {
  // Hull: slide a rib along the keel, narrowing to a point at the bow
  const L = 22, S = 10, pos = [], uv = [], index = [];
  for (let i = 0; i <= L; i++) for (let j = 0; j <= S; j++) {
    const t = i / L, u = t * 2 - 1, half = 0.5 * (1 - Math.max(0, u) ** 2.4) * (1 - 0.3 * Math.max(0, -u) ** 3) + 0.004, a = (j / S) * Math.PI, sheer = 0.44 + 0.2 * u * u + (u > 0 ? 0.07 * u : 0);
    pos.push(-Math.cos(a) * half, sheer - Math.sin(a) ** 0.75 * (sheer + 0.13 - 0.12 * Math.max(0, u) ** 3), u * 1.15); // open at the top
    uv.push((j / S) * 0.9, t * 1.4);
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hull.setIndex(index); hull.computeVertexNormals();
  const wood = TEX.planks, red = new THREE.Color(C.down);
  const hullMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, map: wood?.map ?? null, normalMap: wood?.normal ?? null, color: red });
  if (wood) hullMat.color.setRGB(red.r / wood.avg.r, red.g / wood.avg.g, red.b / wood.avg.b);
  k.add(new THREE.Mesh(hull, hullMat));
  const rim = (s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: L + 1 }, (_, i) => new THREE.Vector3().fromArray(pos, (i * (S + 1) + (s > 0 ? S : 0)) * 3))), 40, 0.028, 6);
  for (const s of [-1, 1]) k.add(new THREE.Mesh(rim(s), mat(C.white)));
  for (const z of [-0.65, 0.05]) k.box(0.86, 0.05, 0.22, C.wood, 0, 0.3, z);
  k.box(0.05, 0.42, 0.24, C.bark, 0, 0, -1.22);
  k.tube(0.035, 2.6, C.wood, 0, 0.1, 0.2);
  const boom = k.tube(0.022, 1.25, C.wood, 0, 0.75, 0.2); boom.rotation.x = -Math.PI / 2;
  const cloth = new THREE.PlaneGeometry(1, 1, 10, 14), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, u = (p.getX(i) + 0.5) * (1 - v * 0.97); p.setXYZ(i, Math.sin(u * 2.9) * 0.26 * (1 - v * 0.6), 0.8 + v * 1.82, 0.18 - u * 1.18); }
  cloth.computeVertexNormals();
  const sail = cutout(128, 128, (pen) => { pen.fillStyle = '#fbf6ea'; pen.fillRect(0, 0, 128, 128); pen.fillStyle = C.gold; pen.fillRect(0, 74, 128, 14); pen.strokeStyle = '#0000001c'; for (let y = 16; y < 128; y += 18) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(128, y); pen.stroke(); } });
  k.add(new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map: sail, side: THREE.DoubleSide, roughness: 0.95 })));
}

export function flagModel(k) {
  k.tube(0.045, 2.1, C.white, 0, 0, 0);
  k.ball(0.08, C.gold, 0, 2.13, 0);
  const g = new THREE.PlaneGeometry(0.95, 0.55, 14, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.475; p.setXYZ(i, u, p.getY(i) - u * 0.07, Math.sin(u * 7) * 0.09 * u); }
  g.computeVertexNormals();
  k.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: C.gold, side: THREE.DoubleSide, roughness: 0.9 })), 0.04, 1.78, 0);
}

export const buoyShape = () => join([paint(lathe([[0, -0.5], [0.8, -0.4], [1, 0], [0.9, 0.35], [0.45, 0.9], [0.32, 1.5], [0, 1.55]], 14), '#ffffff'), paint(new THREE.TorusGeometry(0.99, 0.1, 6, 18).rotateX(Math.PI / 2), '#3c5058')]);
export const tick = (t) => { if (!isCalm()) time.value = t; };
