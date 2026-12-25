import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { C, kit, loadTextures, whenModelsArrive, to, tickSprings, settle, isCalm } from './kit.js';
import { TOP, islandShape, ground, groundMat, makeSea, plant, pier, boatModel, flagModel, buoyShape, tick } from './land.js';
import { rng } from './math.js';
import { EXHIBITS } from './exhibits.js';
import { BED, createDeep } from './deep.js';
import { play } from './sound.js';

const PIER = 0.82; // the angle, in radians, at which every island's pier points
const HOME = { target: new THREE.Vector3(2, 0, -30), dir: new THREE.Vector3(0, 1.05, 1).normalize(), wide: 86, tall: 98 };

/** `places` are lessons in order, plus the trading floor. Returns null when the browser has no WebGL. */
export async function createWorld(canvas, places, { onOpen, onPut, onTip, onChest }) {
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    document.body.classList.add('no-3d'); // lessons still work: controls and readouts do not need drawing
  }
  const sky = renderer && (await Promise.all([new HDRLoader().loadAsync('/img/sky.hdr').catch(() => null), loadTextures()]))[0];
  const scene = new THREE.Scene(), HAZE = '#b4d3df';
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 260, 700);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 2000);
  const sun = new THREE.DirectionalLight('#ffe9c9', 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#dff3ff', '#6d7a58', sky ? 0.35 : 2.4));
  if (sky) { // real sky light, which is also what gold and water reflect
    sky.mapping = THREE.EquirectangularReflectionMapping;
    const studio = new THREE.PMREMGenerator(renderer);
    scene.environment = studio.fromEquirectangular(sky).texture;
    scene.environmentIntensity = 0.75;
    studio.dispose();
    scene.background = sky;
    scene.backgroundBlurriness = 0.04;
  }
  if (renderer) {
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.02;
  }
  const base = kit(scene);
  const rand = rng(8);

  // Islands
  const sites = new Map();
  for (const place of places) {
    const big = place.id === 'floor' ? 1.45 : 1, deep = place.depth > 12, shape = islandShape(big, deep, rand);
    const land = base.sub(place.spot[0], 0, place.spot[1]);
    land.add(new THREE.Mesh(ground(shape, deep), groundMat(deep))).castShadow = deep;
    pier(land, shape, PIER);
    // A flag goes up when the lesson is finished
    const flag = land.sub(4.6 * big, TOP, 2.2 * big);
    flagModel(flag);
    flag.group.visible = false;
    land.group.traverse((o) => { o.userData.place = place.id; });

    const spec = EXHIBITS[place.id];
    const stage = land.sub(0, TOP, 0);
    const k = kit(stage.group, (key, value) => onPut(place.id, key, value));
    const exhibit = spec.build(k);
    stage.group.traverse((o) => { o.userData.place = place.id; });
    const start = { ...spec.start, ...Object.fromEntries(spec.controls.filter((c) => 'value' in c).map((c) => [c.key, c.value])) };
    exhibit.set(start);
    settle();
    exhibit.draw();
    sites.set(place.id, { place, land: land.group, stage: stage.group, exhibit, signs: k.signs, flag: flag.group, shape, x: place.spot[0], z: place.spot[1], big, deep, spec, start });
  }
  let clearView = () => {};
  if (renderer) {
    scene.add(makeSea([...sites.values()], rand));
    scene.updateMatrixWorld(true);
    clearView = plant(scene, [...sites.values()], rand);
  }

  // Buoys mark the route, and the boat marks where you are
  const buoys = base.many(buoyShape(), 400, 'china'), route = [];
  buoys.material = buoys.material.clone();
  buoys.material.vertexColors = true;
  places.slice(1).forEach((p, i) => {
    const a = new THREE.Vector2(...places[i].spot), b = new THREE.Vector2(...p.spot), gap = a.distanceTo(b);
    for (let d = 8 * sites.get(places[i].id).big; d < gap - 7.6 * sites.get(p.id).big; d += 1.4) { const v = a.clone().lerp(b, d / gap); route.push([v.x, 0.02, v.y, 0.15, 0.2, 0.15, C.white, p.id]); }
  });
  const boat = base.sub(0, 0, 0);
  boatModel(boat);
  const dock = (id) => { const s = sites.get(id); const r = s.shape.shore(PIER) * 0.9 + 2.2, a = PIER - 0.12; return [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r]; };
  [boat.group.position.x, boat.group.position.z] = dock(places[0].id);

  // Camera
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.46;
  let active = null, flight = null, moving = false, room = { left: 0, top: 0, bottom: 0 }, dirty = true, stale = false;
  const shift = { x: 0, y: 0 };
  let deep = null, under = false; // the seabed is built on the first dive

  function framing() {
    const w = innerWidth, h = innerHeight, freeW = Math.max(200, w - room.left) / h, freeH = Math.max(160, h - room.bottom - room.top) / h, half = 2 * Math.tan((camera.fov * Math.PI) / 360);
    const fit = (wide, tall) => Math.max(wide / (half * freeW), tall / (half * freeH));
    if (!active) return { target: HOME.target, pos: HOME.target.clone().addScaledVector(HOME.dir, fit(HOME.wide, HOME.tall)) };
    if (under) { const target = new THREE.Vector3(0, BED + 1.75, 0.6); return { target, pos: target.clone().addScaledVector(new THREE.Vector3(0, 0.3, 1).normalize(), fit(10.6, 7.4)) }; }
    const s = sites.get(active), target = new THREE.Vector3(s.place.spot[0], TOP + 1.5, s.place.spot[1]);
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(0.12, 0.5, 1).normalize(), fit(11.5 * s.big, 9.2 * s.big)) };
  }
  function fly(instant) {
    const goal = framing();
    controls.minDistance = active ? 7 : 30;
    // Small screens need the camera further back, so the zoom limit and haze follow the distance
    const far = goal.pos.distanceTo(goal.target);
    controls.maxDistance = far * 1.6;
    scene.fog.near = Math.max(260, far * 1.5);
    scene.fog.far = Math.max(700, far * 4);
    if (under) deep?.haze(far);
    if (instant || isCalm()) {
      camera.position.copy(goal.pos);
      controls.target.copy(goal.target);
      flight = null;
      shift.x = -room.left / 2; shift.y = (room.bottom - room.top) / 2;
    } else flight = { ...goal, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), t: 0 };
    // Keep the sharpest shadows on what the learner is looking at
    dirty = true;
    if (under) return;
    const span = active ? 9 * sites.get(active).big : 60, cam = sun.shadow.camera;
    [cam.left, cam.right, cam.top, cam.bottom, cam.near, cam.far] = [-span, span, span, -span, 1, 220];
    cam.updateProjectionMatrix();
    sun.target.position.copy(goal.target);
    sun.position.copy(goal.target).add(new THREE.Vector3(-52, 66, 34));
  }
  controls.addEventListener('start', () => { flight = null; });

  // Pointing and clicking
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let down = null;
  function hit(e) {
    mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(mouse, camera);
    const roots = under ? [deep.stage] : active ? [sites.get(active).stage] : [...sites.values()].map((s) => s.land);
    // Sprites are labels, never targets
    const found = ray.intersectObjects(roots, true).find((h) => !h.object.isSprite && (active ? h.object.userData.onClick || h.object.userData.tip : true));
    if (!found) return null;
    if (!active) return { open: found.object.userData.place };
    const { onClick, tip } = found.object.userData, point = sites.get(active).stage.worldToLocal(found.point.clone());
    return { click: onClick && (() => onClick(found.instanceId, point)), tip: tip?.(found.instanceId, point) };
  }
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; onTip(null); });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; }
    down = null;
    const h = hit(e);
    if (h?.open || h?.click) play('tap');
    if (h?.open) onOpen(h.open);
    h?.click?.();
    if (h?.tip && e.pointerType === 'touch') onTip(h.tip, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons || e.pointerType === 'touch') return;
    const h = hit(e);
    canvas.style.cursor = h?.open || h?.click ? 'pointer' : 'grab';
    onTip(h?.tip ?? null, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', () => onTip(null));

  let sharp = 2, slow = 0; // sharp: the most screen pixels drawn per page pixel
  function resize() {
    renderer?.setPixelRatio(Math.min(devicePixelRatio, sharp));
    renderer?.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    widths.clear();
    fly(true);
  }
  addEventListener('resize', resize);

  const labels = new Map(), widths = new Map(), point = new THREE.Vector3();
  const clock = new THREE.Timer();
  function frame(now) {
    clock.update(now);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsed();
    const moves = tickSprings(dt);
    if (moves && !moving && active) play('move');
    moving = moves;
    if (moves || stale) {
      stale = false;
      if (under) deep.draw(); else if (active) sites.get(active).exhibit.draw();
      dirty = true;
    }
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 1.3);
      const e = flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - (2 - 2 * flight.t) ** 3 / 2;
      camera.position.lerpVectors(flight.fromPos, flight.pos, e);
      controls.target.lerpVectors(flight.fromTarget, flight.target, e);
      if (flight.t === 1) flight = null;
    }
    shift.x += (-room.left / 2 - shift.x) * Math.min(1, dt * 5);
    shift.y += ((room.bottom - room.top) / 2 - shift.y) * Math.min(1, dt * 5);
    camera.setViewOffset(innerWidth, innerHeight, shift.x, shift.y, innerWidth, innerHeight);
    controls.update();
    tick(t);
    if (under) deep.tick(t);
    if (!isCalm()) {
      boat.group.position.y = Math.sin(t * 1.4) * 0.07;
      boat.group.rotation.z = Math.sin(t * 1.1) * 0.05;
    }
    if (!active) {
      camera.updateMatrixWorld();
      for (const [id, el] of labels) {
        const s = sites.get(id);
        point.set(s.place.spot[0], 0, s.place.spot[1] + 6.9 * s.big).project(camera);
        const half = (widths.get(el) || widths.set(el, el.offsetWidth).get(el)) / 2 + 6; // names stay on the screen and clear of the panel
        const x = Math.min(innerWidth - half, Math.max(room.left + half, ((point.x + 1) / 2) * innerWidth));
        el.style.transform = `translate(${x}px, ${((1 - point.y) / 2) * innerHeight}px) translate(-50%, 0)`;
      }
    }
    // shortcut: a computer that cannot keep up gets a softer picture until the page reloads, raise it again if people notice
    slow = dt > 1 / 40 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && renderer.getPixelRatio() > 1) {
      slow = 0;
      sharp = Math.max(1, renderer.getPixelRatio() - 0.25);
      renderer.setPixelRatio(sharp);
    }
    renderer.shadowMap.needsUpdate = dirty;
    dirty = false;
    renderer.render(under ? deep.scene : scene, camera);
  }
  if (renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    whenModelsArrive(() => { dirty = true; });
    renderer.setAnimationLoop(frame);
  }
  resize();

  /** `dive` opens the seabed under island `id` instead of the island itself. */
  function goTo(id, space, instant, dive = false) {
    if (active) { settle(); sites.get(active).exhibit.draw(); }
    const crossing = renderer && dive !== under, travels = renderer && id !== active && !instant && !isCalm();
    active = id;
    room = space;
    if (renderer) {
      under = dive;
      if (dive) { deep ??= createDeep(scene.environment, onChest); deep.mood(sites.get(id).place.depth); }
    }
    clearView(sites.get(id));
    for (const [key, s] of sites) for (const sign of s.signs) sign.visible = key === id && !sign.userData.off;
    if (id) {
      const [x, z] = dock(id), from = boat.group.position;
      boat.group.rotation.y = Math.atan2(x - from.x, z - from.z);
      to(from, 'x', x); to(from, 'z', z);
    }
    fly(instant || crossing);
    if (crossing && !instant && !isCalm()) { // sink in from above, or come up from the water
      camera.position.y += dive ? 4.5 : 7;
      camera.position.z += dive ? 5 : 9;
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' });
      play(dive ? 'dive' : 'rise');
    } else if (travels) play('sail');
  }

  return {
    labels, goTo,
    start: (id) => ({ ...sites.get(id).start }),
    /** Push control values into an exhibit. Returns its numbers and sentence for the panel. */
    set(id, values) {
      const s = sites.get(id), out = s.exhibit.set(values);
      if (!renderer) settle();
      if (id !== active) { settle(); s.exhibit.draw(); }
      for (const sign of s.signs) sign.visible = id === active && !sign.userData.off;
      stale = true;
      return out;
    },
    /** The seabed: which chest is chosen, which are open, and up to two piles [name, height, shown text, colour]. `full` is the height of a full pile. */
    chests(chosen, open) { deep?.chests(chosen, open); stale = true; },
    bars(list, full) { deep?.bars(list, full); stale = true; },
    act: (id, key, values) => sites.get(id).exhibit.act[key](values),
    room(space) { room = space; if (!flight) fly(false); },
    done(ids) {
      for (const [id, s] of sites) s.flag.visible = ids.includes(id);
      buoys.lay(route.map((r) => [...r.slice(0, 6), ids.includes(r[7]) ? C.gold : C.white]));
      dirty = true;
    },
  };
}
