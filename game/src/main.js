import * as THREE from 'three';
import * as RAPIER from '@dimforge/rapier3d-compat';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { Player } from './player.js';
import { UI } from './ui.js';
import { SHIFTS } from './shifts.js';
import { findInteraction, dropTop, rotateNearest, tapeHere, toggleSit, startCable, plugEnd, coilCable, pickUp } from './interact.js';
import { sfx } from './audio.js';

await RAPIER.init();

const shiftId = new URLSearchParams(location.search).get('shift');
const S = SHIFTS[shiftId] || SHIFTS.tost;

const G = {
  shift: S,
  clipY: Infinity,
  video: null,
  RAPIER,
  world: new RAPIER.World({ x: 0, y: -9.81, z: 0 }),
  time: 0,
  phase: 'intro',
  setupLeft: 420,
  eventT: 0,
  back: 0,
  pulse: 10,
  pulseMax: 10,
  gaffer: 12,
  items: [],
  cables: [],
  npcs: {},
  flags: {},
  stats: { knots: 0 },
  sound: { state: 'dead' },
  soundShown: null,
  mixerMuted: false,
};
window.__G = G;

// ---------- рендер ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
// срез этажа: всё выше плоскости не рисуется, как в кукольном доме
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
renderer.clippingPlanes = [clipPlane];
document.getElementById('app').appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
Object.assign(labels.domElement.style, { position: 'fixed', top: '0', left: '0', pointerEvents: 'none' });
document.body.appendChild(labels.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d6ee);
scene.fog = new THREE.Fog(0xa9d6ee, 35, 80);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
G.scene = scene;
G.camera = camera;

scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8a7a6a, 1.5));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(12, 25, 14);
sun.target.position.set(0, 0, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// ---------- мир ----------
G.level = S.build(G);

G.floorAt = (x, z, yFrom = 10) => {
  const ray = new RAPIER.Ray({ x, y: yFrom, z }, { x: 0, y: -1, z: 0 });
  const hit = G.world.castRay(ray, 30, true, undefined, undefined, G.player?.collider);
  return hit ? yFrom - hit.timeOfImpact : 0;
};
G.inVan = (p) => {
  const z = G.level.vanZone;
  return p.x > z.minX && p.x < z.maxX && p.z > z.minZ && p.z < z.maxZ && p.y < 1;
};
G.addBack = (v) => {
  G.back = THREE.MathUtils.clamp(G.back + v, 0, 100);
  if (G.back >= 100 && G.player.hasHeavy()) {
    while (G.player.hands.length) dropTop(G);
    G.ui.toast('Спина: всё. Тяжёлое на пол.');
  }
};
G.addPulse = (v) => {
  if (G.phase === 'act' || G.phase === 'intro') return;
  G.pulse = THREE.MathUtils.clamp(G.pulse + v, 0, 100);
  G.pulseMax = Math.max(G.pulseMax, G.pulse);
  if (G.pulse >= 100) G.director.blow();
};
G.onChainChanged = () => {
  for (const c of G.cables) c.dirty = true;
  G.director.evalDepts();
  if (G.phase === 'setup') G.soundShown = null;
};
G.onShiftDone = (verdict) => {
  const done = JSON.parse(localStorage.getItem('smena.done') || '{}');
  done[S.id] = verdict;
  localStorage.setItem('smena.done', JSON.stringify(done));
};

S.spawn(G);
G.player = new Player(G, G.level.spawn);
G.player.heading = 0;
G.ui = new UI(G);
G.director = new S.Director(G);
G.onChainChanged();

// хуки для автопрогона смены из консоли
G.teleport = (x, y, z) => {
  const p = G.player;
  p.body.setTranslation({ x, y: y + 0.75, z }, true);
  p.prev.set(x, y + 0.75, z);
  p.curr.set(x, y + 0.75, z);
};
window.__api = { findInteraction, dropTop, rotateNearest, tapeHere, toggleSit, startCable, plugEnd, coilCable, pickUp };

// ---------- ввод ----------
const keys = {};
window.__keys = keys;
let yaw = Math.PI, pitch = 0.78, dist = 8.5, dragging = false, lastDrag = -10;
window.__cam = (y, p = pitch, d = dist) => { yaw = y; pitch = p; dist = d; lastDrag = G.time + 1e6; };
let eDown = false, eTime = 0, eTarget = null;

addEventListener('keydown', (e) => {
  if (G.director.desk?.open) {
    if (e.code === 'KeyF' && !e.repeat) G.director.desk.close();
    return;
  }
  keys[e.code] = true;
  if (G.phase === 'intro' || G.phase === 'act' || G.ui.dialogOpen || e.repeat) return;
  if (e.code === 'KeyE') {
    const t = findInteraction(G);
    if (!t) return;
    if (t.tap && !t.hold) { t.tap(); return; }
    eDown = true; eTime = 0; eTarget = t;
  }
  if (e.code === 'Tab') { e.preventDefault(); G.cycle = (G.cycle || 0) + 1; }
  if (e.code === 'KeyQ') dropTop(G);
  if (e.code === 'KeyR') rotateNearest(G);
  if (e.code === 'KeyG') tapeHere(G);
  if (e.code === 'KeyC') toggleSit(G);
  if (e.code === 'KeyF') {
    if (G.director.desk && G.phase === 'event') {
      if (G.director.nearDesk(G.player.feet)) G.director.desk.show();
      else G.ui.toast('Подойди к пульту и нажми F');
      return;
    }
    const m = G.director.mixer();
    const f = G.player.feet;
    if (m && m.state === 'ground' && Math.hypot(m.pos.x - f.x, m.pos.z - f.z) < 2.2) G.director.checkSound();
    else { sfx.bounce(); G.ui.toast('«Раз-раз» — у пульта'); }
  }
  if (e.code === 'Enter' && G.phase === 'setup') G.director.callGuests();
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyE' && eDown) {
    if (!G.ui.dialogOpen && !G.director.desk?.open && eTime < 0.3 && eTarget?.tap) eTarget.tap();
    eDown = false; eTarget = null;
  }
});
renderer.domElement.addEventListener('pointerdown', () => { dragging = true; sfx.unlock(); });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging || G.ui.dialogOpen || G.director.desk?.open) return;
  yaw -= e.movementX * 0.005;
  pitch = THREE.MathUtils.clamp(pitch + e.movementY * 0.004, 0.25, 1.35);
  lastDrag = G.time;
});
addEventListener('wheel', (e) => { if (G.ui.dialogOpen || G.director.desk?.open) return; dist = THREE.MathUtils.clamp(dist + e.deltaY * 0.01, 4, 16); });

G.ui.intro(SHIFTS, S);
document.getElementById('startBtn').onclick = () => {
  sfx.unlock();
  document.getElementById('intro').classList.add('hidden');
  G.ui.showHud();
  G.director.start();
};
document.getElementById('againBtn').onclick = () => location.reload();
document.getElementById('nextBtn').onclick = () => { location.search = `?shift=${S.next || S.id}`; };

const input = { move: new THREE.Vector3(), run: false };
function readInput() {
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  input.move.set(0, 0, 0);
  if (G.phase === 'intro' || G.phase === 'act' || G.ui.dialogOpen) return;
  if (keys.KeyW || keys.ArrowUp) input.move.add(fwd);
  if (keys.KeyS || keys.ArrowDown) input.move.sub(fwd);
  if (keys.KeyD || keys.ArrowRight) input.move.add(right);
  if (keys.KeyA || keys.ArrowLeft) input.move.sub(right);
  input.run = !!(keys.ShiftLeft || keys.ShiftRight);
}

// ---------- камера и вырез стен ----------
const ray = new THREE.Raycaster();
const camTarget = new THREE.Vector3();
const toCam = new THREE.Vector3();
const faded = new Set();
function updateCamera(dt) {
  const p = G.player.rig.root.position;
  camTarget.lerp(new THREE.Vector3(p.x, p.y + 1.2, p.z), Math.min(1, dt * 8));
  const onStairs = G.level.onStairs(p);
  // на лестнице камера выше и смотрит вниз: «сейчас будет трудно»
  const wantPitch = onStairs ? Math.max(pitch, 1.15) : pitch;
  const wantDist = onStairs ? Math.min(dist, 7) : dist;
  if (G.player.moving > 0.5 && G.time - lastDrag > 1.5 && input.move.lengthSq() > 0) {
    const want = G.player.heading + Math.PI;
    let d = want - yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const camFwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (camFwd.dot(input.move.clone().normalize()) > 0.3) yaw += d * Math.min(1, dt * 0.9);
  }
  updateCamera.p = THREE.MathUtils.lerp(updateCamera.p ?? wantPitch, wantPitch, Math.min(1, dt * 3));
  updateCamera.d = THREE.MathUtils.lerp(updateCamera.d ?? wantDist, wantDist, Math.min(1, dt * 3));
  const cp = updateCamera.p, cd = updateCamera.d;
  camera.position.set(
    camTarget.x + Math.sin(yaw) * Math.cos(cp) * cd,
    camTarget.y + Math.sin(cp) * cd,
    camTarget.z + Math.cos(yaw) * Math.cos(cp) * cd
  );
  camera.lookAt(camTarget);

  toCam.copy(camera.position).sub(camTarget);
  const len = toCam.length();
  ray.set(camTarget, toCam.normalize());
  ray.far = len;
  const hits = new Set(ray.intersectObjects(G.level.walls, false).map((h) => h.object));
  // стена между камерой и Сёмой становится почти прозрачной
  for (const w of G.level.walls) {
    const want = hits.has(w) ? 0.15 : 1;
    w.material.opacity += (want - w.material.opacity) * Math.min(1, dt * 10);
    w.material.depthWrite = w.material.opacity > 0.9;
    for (const c of w.children) if (c.userData.isOutline) c.visible = w.material.opacity > 0.9;
    if (want < 1) faded.add(w); else faded.delete(w);
  }
}

// ---------- цикл ----------
const FIXED = 1 / 60;
G.world.timestep = FIXED;
let acc = 0;
const timer = new THREE.Timer();
timer.connect(document);

renderer.setAnimationLoop((t) => {
  timer.update(t);
  const dt = Math.min(timer.getDelta(), 0.1);
  if (G.ui.dialogOpen || G.director.desk?.open) {
    dragging = eDown = false;
    eTarget = null;
  }
  if (G.ui.dialogOpen) { G.ui.updateDialog(dt); return; }
  readInput();
  if (G.phase !== 'intro' && G.phase !== 'act') {
    G.time += dt;
    acc += dt;
    while (acc >= FIXED) {
      G.player.fixedStep(FIXED, input);
      G.world.step();
      acc -= FIXED;
    }
    G.director.evalDepts();
    if (G.phase === 'event' || G.phase === 'teardown') G.soundShown = G.sound.state;
    G.director.update(dt);
  }
  const alpha = acc / FIXED;
  G.player.render(alpha, G.time);
  for (const n of Object.values(G.npcs)) n.update(dt);
  for (const g of G.director.guests) g.update(dt);
  for (const c of G.cables) c.update(G.player.trailing === c ? G.player.handPos : null);

  // честная розетка светится тёпло, когда рядом силовой хвост или Галя подсказала
  for (const s of G.level.sockets) {
    const near = (G.player.trailing?.family === 'power' || G.player.hands.some((h) => h.defId === 'reel')) && G.player.pos.distanceTo(s.mesh.position) < 3;
    s.lamp.material.color.setHex(s.powered && (near || G.flags.socketHint) ? 0xffc46b : 0x555555);
  }

  if (G.phase !== 'intro' && G.phase !== 'act') {
    if (eDown) {
      eTime += dt;
      if (eTarget?.hold && eTime >= eTarget.hold.time) { eTarget.hold.fn(); eDown = false; eTarget = null; }
    }
    const it = eDown ? eTarget : findInteraction(G);
    G.ui.prompt(it ? it.text : '', eDown && eTarget?.hold ? Math.min(1, eTime / eTarget.hold.time) : null);
    G.ui.update();
  }

  updateCamera(dt);
  const feetY = G.player.rig.root.position.y;
  const want = G.level.clipFor ? G.level.clipFor(feetY) : Infinity;
  G.clipY = want;
  clipPlane.constant = Number.isFinite(want) ? want : 1e6;
  renderer.render(scene, camera);
  labels.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labels.setSize(innerWidth, innerHeight);
});
