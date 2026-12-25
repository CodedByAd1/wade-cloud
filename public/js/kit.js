import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const C = {
  ink: '#14323c', white: '#ffffff', cream: '#fff0cf', sand: '#f2d998', grass: '#93c65a', moss: '#5d9a72', wood: '#cf9558', bark: '#8d5f3a',
  gold: '#f5ac1f', blue: '#2f78c4', up: '#1d8f6a', down: '#e0563b', grey: '#8fa3ab', stone: '#d5dedd', rock: '#657a85', pale: '#d3efe9', deep: '#0b5562',
};

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const isCalm = () => calm.matches;

// Springs: to(object, 'key', target) eases any number, on meshes and plain arrays alike.
const live = new Map();
export function to(obj, key, target) {
  if (Math.abs(obj[key] - target) < 1e-4) { obj[key] = target; live.get(obj)?.delete(key); return; }
  if (!live.has(obj)) live.set(obj, new Map());
  live.get(obj).set(key, target);
}
export function tickSprings(dt) {
  if (!live.size) return false;
  const pull = isCalm() ? 1 : 1 - Math.exp(-dt * 9);
  for (const [obj, keys] of live) {
    for (const [key, target] of keys) {
      obj[key] += (target - obj[key]) * pull;
      if (Math.abs(target - obj[key]) < 0.002) { obj[key] = target; keys.delete(key); }
    }
    if (!keys.size) live.delete(obj);
  }
  return true;
}
export const settle = () => tickSprings(Infinity);

// Photo textures. `avg` is each photo's average colour, so a material can be tinted to exactly the colour asked for.
export const TEX = {};
export async function loadTextures() {
  const loader = new THREE.TextureLoader(), pen = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d', { willReadFrequently: true });
  await Promise.allSettled(['sand', 'grass', 'rock', 'planks', 'bark', 'plaster', 'tiles'].map(async (name) => {
    const [map, normal] = await Promise.all([loader.loadAsync(`/img/${name}.jpg`), loader.loadAsync(`/img/${name}-n.jpg`)]);
    for (const t of [map, normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    map.colorSpace = THREE.SRGBColorSpace;
    pen.drawImage(map.image, 0, 0, 16, 16);
    const px = pen.getImageData(0, 0, 16, 16).data, mean = (c) => { let n = 0; for (let i = c; i < px.length; i += 4) n += px[i]; return n / 256 / 255; };
    TEX[name] = { map, normal, avg: new THREE.Color().setRGB(mean(0), mean(1), mean(2), THREE.SRGBColorSpace) };
  }));
  // A crate face: five boards, a frame and nails, in greys so that any colour can be laid over it
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), ink = c.getContext('2d');
  const plank = (x, y, w, h, light) => {
    ink.fillStyle = `hsl(35 12% ${light}%)`; ink.fillRect(x, y, w, h);
    ink.fillStyle = '#0000000f'; for (let i = 0; i < 7; i++) w > h ? ink.fillRect(x, y + ((i * 37) % h), w, 1) : ink.fillRect(x + ((i * 37) % w), y, 1, h);
    ink.strokeStyle = '#0000008c'; ink.lineWidth = 2; ink.strokeRect(x, y, w, h);
  };
  for (let i = 0; i < 5; i++) plank(0, i * 25.6, 128, 25.6, 74 + ((i * 5) % 9));
  for (const a of [0, 108]) { plank(a, 0, 20, 128, 88); plank(0, a, 128, 20, 92); }
  ink.fillStyle = '#00000099'; for (const x of [10, 118]) for (const y of [10, 118]) { ink.beginPath(); ink.arc(x, y, 2.4, 0, 7); ink.fill(); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  TEX.crate = { map, normal: null, avg: new THREE.Color('#c9c3b8') };
}

// What things are made of. `tile` is how many times the photo repeats per unit of length.
const LOOKS = {
  paint: { tex: 'plaster', tile: 0.6, bump: 0.5, roughness: 0.62 },
  stone: { tex: 'plaster', tile: 0.4, bump: 1, roughness: 0.85 },
  wood: { tex: 'planks', tile: 0.8, bump: 1, roughness: 0.78 },
  rock: { tex: 'rock', tile: 0.4, bump: 1, roughness: 0.92 },
  tiles: { tex: 'tiles', tile: 0.6, bump: 1.2, roughness: 0.75 },
  bark: { tex: 'bark', tile: 0.7, bump: 1, roughness: 0.95 },
  metal: { metalness: 0.55, roughness: 0.34, envMapIntensity: 1.5 },
  china: { roughness: 0.16 },
  cloth: { roughness: 0.95 },
  crate: { tex: 'crate', roughness: 0.8 },
  window: { metalness: 0.85, roughness: 0.1 },
  leaf: { roughness: 0.6, side: THREE.DoubleSide },
  glass: { roughness: 0.04, transparent: true, opacity: 0.24, depthWrite: false },
  plain: { roughness: 0.7 },
};
const LOOK_OF = { [C.wood]: 'wood', [C.bark]: 'wood', [C.gold]: 'metal', [C.grey]: 'metal', [C.stone]: 'stone', [C.cream]: 'stone', [C.white]: 'paint', [C.rock]: 'rock' };

/** Shapes are unit sized and scaled, so the shader works in real sizes: photos never stretch, and every box gets the same small rounded edge. */
function trueSize(shader, tile) {
  shader.uniforms.tile = { value: tile };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float tile;')
    .replace('#include <uv_vertex>', `#include <uv_vertex>
      vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
      vec2 slide = vec2(0.);
      #ifdef USE_INSTANCING
        sc *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        slide = fract(float(gl_InstanceID) * vec2(.754877, .56984));
      #endif
      sc = max(sc, vec3(1e-4));
      bool boxy = uv.x > 5.;
      vec3 shaped = position;
      if (boxy) {
        vec3 rim = vec3(min(.028, .3 * min(sc.x, min(sc.y, sc.z)))) / sc, mid = position - vec3(0., .5, 0.);
        shaped = sign(mid) * (.5 - rim) + normal * rim + vec3(0., .5, 0.);
      }
      vec3 real = shaped * sc;
      vec2 at = normal.y > .9 ? real.xz : vec2(uv.x * 6.283 * sc.x, real.y);
      if (boxy) {
        vec2 size = sc.xy; at = real.xy;
        if (uv.x < 20.5) { at = real.zy; size = sc.zy; } else if (uv.x < 21.5) { at = real.xz; size = sc.xz; }
        if (size.x > size.y) at = at.yx; // wood grain runs the long way
      }
      at = uv.x < 0. ? uv + vec2(2., 0.) : at * tile + slide; // negative: a picture that fits the face exactly
      #ifdef USE_MAP
        vMapUv = at;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv = at;
      #endif`)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (boxy) objectNormal = normal * sc;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = shaped;');
}

const mats = new Map(), colors = new Map();
export function mat(color, { look = LOOK_OF[color] ?? 'paint', ...extra } = {}) {
  const key = color + look + JSON.stringify(extra);
  if (!mats.has(key)) {
    const { tex, tile = 1, bump, ...base } = LOOKS[look], photo = TEX[tex], m = new THREE.MeshStandardMaterial({ ...base, ...extra });
    m.color.set(color);
    if (photo) {
      Object.assign(m, { map: photo.map, normalMap: photo.normal });
      if (bump) m.normalScale.setScalar(bump);
      m.color.setRGB(m.color.r / photo.avg.r, m.color.g / photo.avg.g, m.color.b / photo.avg.b);
    }
    m.onBeforeCompile = (shader) => trueSize(shader, tile);
    m.customProgramCacheKey = () => 'true-size';
    mats.set(key, m);
  }
  return mats.get(key);
}
const colorOf = (hex) => colors.get(hex) ?? colors.set(hex, new THREE.Color(hex)).get(hex);

/** Spin a [radius, height] outline into a round shape. */
export const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** Join shapes into one, for props that are drawn many times. */
export const join = (list) => mergeGeometries(list.map((g) => { const flat = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) flat.deleteAttribute(a); return flat; }));

function boxGeometry() { // uv.x carries a flag and the face's axis for trueSize()
  const geo = new RoundedBoxGeometry(1, 1, 1, 1, 0.001).translate(0, 0.5, 0), uv = geo.attributes.uv, face = uv.count / 6;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 20 + Math.floor(i / face / 2), 0);
  return geo;
}

function crateGeometry() {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) - 2);
  return geo;
}

// Every shape sits on y = 0, so scale.y grows it upwards.
export const GEO = {
  box: boxGeometry(),
  crate: crateGeometry(),
  tube: new THREE.CylinderGeometry(1, 1, 1, 28).translate(0, 0.5, 0),
  cone: new THREE.ConeGeometry(1, 1, 24).translate(0, 0.5, 0),
  ball: new THREE.IcosahedronGeometry(1, 3),
  coin: lathe([[0, 0], [0.94, 0], [1, 0.14], [1, 0.86], [0.94, 1], [0.82, 1], [0.78, 0.86], [0, 0.86]], 20),
  cup: join([lathe([[0, 0], [0.55, 0], [0.62, 0.06], [0.9, 0.55], [1, 1], [0.94, 1], [0.84, 0.55], [0.5, 0.12], [0, 0.12]]), new THREE.TorusGeometry(0.3, 0.075, 8, 14, Math.PI * 1.15).rotateZ(-Math.PI * 0.57).translate(0.9, 0.56, 0)]),
  pot: lathe([[0, 0], [0.68, 0], [0.9, 0.78], [1.04, 0.78], [1.06, 1], [0.94, 1], [0.9, 0.86], [0, 0.86]]),
};

// Scanned models, shrunk to one unit across and standing on y = 0. They arrive after the page is usable.
const models = new Map(), loader = new GLTFLoader();
let onModel = () => {};
export const whenModelsArrive = (fn) => { onModel = fn; };
export function model(name) {
  if (!models.has(name)) models.set(name, loader.loadAsync(`/models/${name}.glb`).then(({ scene }) => {
    const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const fit = new THREE.Matrix4().makeScale(...Array(3).fill(1 / Math.max(size.x, size.y, size.z))).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z));
    const parts = [];
    scene.traverse((o) => { if (o.isMesh) parts.push({ geo: o.geometry, mat: o.material, at: fit.clone().multiply(o.matrixWorld) }); });
    return parts;
  }));
  return models.get(name);
}
/** Stand many copies of a scanned model in `group`. list: [[x, y, z, size, turn], ...] */
export function scatter(group, name, list) {
  model(name).then((parts) => {
    for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.geo, p.mat, list.length);
      list.forEach(([x, y, z, size, turn = 0], i) => {
        dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(size); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix.multiply(p.at));
      });
      dummy.rotation.set(0, 0, 0);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = () => {}; // scenery is never a click target
      group.add(mesh);
    }
    onModel();
  }, (err) => console.warn(`The ${name} model did not load, so it is left out.`, err));
}

const dummy = new THREE.Object3D();

/** Drawing helpers that add straight into `group`. `put(key, value)` lets a clicked object move a control. */
export function kit(group, put = () => {}, signs = []) {
  const add = (mesh, x = 0, y = 0, z = 0) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const part = (geo, sx, sy, sz, color, x, y, z, extra) => {
    const mesh = add(new THREE.Mesh(geo, mat(color, extra)), x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };
  return {
    group, put, signs, add, colorMat: mat,
    sub(x = 0, y = 0, z = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      group.add(g);
      return kit(g, put, signs);
    },
    /** Scenery from public/models: one copy, `size` units across. */
    prop: (name, x, y, z, size, turn) => scatter(group, name, [[x, y, z, size, turn]]),
    box: (w, h, d, color, x, y, z, extra) => part(GEO.box, w, h, d, color, x, y, z, extra),
    tube: (r, h, color, x, y, z, extra) => part(GEO.tube, r, h, r, color, x, y, z, extra),
    cone: (r, h, color, x, y, z, extra) => part(GEO.cone, r, h, r, color, x, y, z, extra),
    ball: (r, color, x, y, z, extra) => part(GEO.ball, r, r, r, color, x, y, z, extra),

    /** Many copies of one shape. lay([[x, y, z, sx, sy, sz, color, turn], ...]) redraws them all. */
    many(geo, cap, look = 'paint') {
      const mesh = add(new THREE.InstancedMesh(geo, mat(C.white, { look }), cap));
      mesh.count = 0;
      mesh.lay = (list) => {
        mesh.count = Math.min(cap, list.length);
        for (let i = 0; i < mesh.count; i++) {
          const [x, y, z, sx, sy, sz, color, turn = 0] = list[i];
          dummy.position.set(x, y, z);
          dummy.rotation.y = turn;
          dummy.scale.set(sx, Math.max(sy, 1e-4), sz);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          mesh.setColorAt(i, colorOf(color));
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      };
      return mesh;
    },

    /** Text painted onto a flat board in the scene. */
    plaque(text, w, h, x, y, z, { color = C.white, bg = C.ink } = {}) {
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.round((w / h) * 160), height: 160 }), pen = canvas.getContext('2d');
      pen.fillStyle = bg; pen.fillRect(0, 0, canvas.width, 160);
      pen.fillStyle = color; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '600 92px "Gabarito Variable", sans-serif';
      pen.fillText(text, canvas.width / 2, 86, canvas.width - 32);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      return add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.6 })), x, y, z);
    },

    /** Text that always faces the viewer. */
    sign(text, x, y, z, { h = 0.42, color = C.ink, bg = C.white } = {}) {
      const canvas = document.createElement('canvas');
      const pen = canvas.getContext('2d');
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false }));
      sprite.renderOrder = 10;
      sprite.position.set(x, y, z);
      let shown;
      sprite.write = (next) => {
        if (next === shown) return;
        shown = next;
        const font = '600 56px "Gabarito Variable", sans-serif';
        pen.font = font;
        canvas.width = Math.ceil(pen.measureText(next).width) + 48;
        canvas.height = 88;
        pen.font = font;
        pen.textBaseline = 'middle';
        if (bg) { pen.fillStyle = bg; pen.beginPath(); pen.roundRect(0, 0, canvas.width, 88, 24); pen.fill(); }
        pen.fillStyle = color;
        pen.fillText(next, 24, 47);
        sprite.material.map?.dispose(); // a new size needs a new texture
        sprite.material.map = new THREE.CanvasTexture(canvas);
        sprite.material.map.colorSpace = THREE.SRGBColorSpace;
        sprite.material.needsUpdate = true;
        sprite.scale.set((h * canvas.width) / 88, h, 1);
      };
      sprite.write(text);
      group.add(sprite);
      signs.push(sprite);
      return sprite;
    },
  };
}
