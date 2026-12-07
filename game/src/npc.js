import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, part } from './toon.js';

function person({ shirt = 0x8888aa, pants = 0x333344, skin = C.skin, hair = 0x3a2a20, scale = 1, wide = 1 } = {}) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.11 * wide, 0.56, 0);
    const leg = part(new RoundedBoxGeometry(0.15, 0.54, 0.16, 2, 0.04), pants, { line: 0.02 });
    leg.position.y = -0.27;
    pivot.add(leg);
    rig.add(pivot);
    legs.push(pivot);
  }
  const torso = new THREE.Group();
  torso.position.y = 0.56;
  rig.add(torso);
  const body = part(new RoundedBoxGeometry(0.5 * wide, 0.6, 0.32 * wide, 3, 0.1), shirt, { line: 0.022 });
  body.position.y = 0.3;
  torso.add(body);
  const head = new THREE.Group();
  head.position.y = 0.8;
  torso.add(head);
  const skull = part(new THREE.SphereGeometry(0.2, 18, 12), skin, { line: 0.02 });
  skull.position.y = 0.12;
  const hr = part(new THREE.SphereGeometry(0.205, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), hair, { line: 0.012 });
  hr.position.set(0, 0.14, -0.015);
  head.add(skull, hr);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    e.position.set(s * 0.07, 0.15, 0.18);
    head.add(e);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.3 * wide, 0.52, 0);
    const arm = part(new RoundedBoxGeometry(0.12, 0.46, 0.13, 2, 0.04), shirt, { line: 0.02 });
    arm.position.y = -0.22;
    const hand = part(new THREE.SphereGeometry(0.07, 10, 8), skin, { line: 0.012 });
    hand.position.y = -0.46;
    pivot.add(arm, hand);
    torso.add(pivot);
    arms.push(pivot);
  }
  root.scale.setScalar(scale);
  return { root, rig, legs, torso, head, arms, skull };
}

export class NPC {
  constructor(G, name, look, pos) {
    this.G = G;
    this.name = name;
    this.rig = person(look);
    this.pos = pos.clone();
    this.heading = 0;
    this.path = [];
    this.speed = 1.5;
    this.wait = 0;
    this.phase = Math.random() * 10;
    this.seated = false;
    G.scene.add(this.rig.root);
    const el = document.createElement('div');
    el.className = 'bubble';
    el.style.opacity = '0';
    this.bubbleEl = el;
    this.bubble = new CSS2DObject(el);
    this.bubble.position.set(0, 1.95, 0);
    this.rig.root.add(this.bubble);
    this.bubbleT = 0;
    this.prevPos = this.pos.clone();
  }

  say(text, t = 3.5) {
    this.bubbleEl.textContent = text;
    this.bubbleEl.style.opacity = '1';
    this.bubbleT = t;
  }

  goTo(points, onArrive) {
    this.path = points.map((p) => p.clone());
    this.onArrive = onArrive;
  }

  lookAt(p) { this.heading = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }

  update(dt) {
    this.prevPos.copy(this.pos);
    let moving = false;
    if (this.wait > 0) this.wait -= dt;
    else if (this.path.length) {
      const t = this.path[0];
      const dx = t.x - this.pos.x, dz = t.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const step = this.speed * dt;
      if (d <= step) {
        this.pos.x = t.x; this.pos.z = t.z; this.pos.y = t.y;
        this.path.shift();
        if (!this.path.length && this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); }
      } else {
        this.pos.x += (dx / d) * step; this.pos.z += (dz / d) * step;
        this.pos.y += (t.y - this.pos.y) * Math.min(1, dt * 4);
        this.heading = Math.atan2(dx, dz);
        moving = true;
      }
    }
    const r = this.rig;
    r.root.position.copy(this.pos);
    r.root.rotation.y = this.heading;
    this.phase += dt * (moving ? this.speed * 3.4 : 1);
    const sw = moving ? Math.sin(this.phase) : 0;
    r.legs[0].rotation.x = sw * 0.5;
    r.legs[1].rotation.x = -sw * 0.5;
    if (!this.armsBusy) { r.arms[0].rotation.x = -sw * 0.4; r.arms[1].rotation.x = sw * 0.4; }
    r.rig.position.y = moving ? Math.abs(Math.cos(this.phase)) * 0.035 : Math.sin(this.phase * 0.7) * 0.008;
    if (this.seated) {
      r.legs[0].rotation.x = r.legs[1].rotation.x = -1.45;
      r.rig.position.y = -0.12;
    }
    if (this.bubbleT > 0) {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) this.bubbleEl.style.opacity = '0';
    }
    // этаж срезан — его реплики не висят в воздухе
    const hide = this.hidden || this.pos.y + 1.6 > this.G.clipY;
    this.bubbleEl.style.visibility = hide ? 'hidden' : '';
    r.root.visible = !this.hidden;
    this.moving = moving;
  }

  remove() {
    this.bubbleEl.remove();
    this.G.scene.remove(this.rig.root);
  }
}

export function makeGalya(G, pos) {
  const n = new NPC(G, 'Галя', { shirt: 0x7b5ea7, pants: 0x4a3b5c, hair: 0x8a5a3a, wide: 1.25 }, pos);
  const apron = part(new RoundedBoxGeometry(0.5, 0.5, 0.05, 2, 0.02), 0xffffff, { line: 0.012 });
  apron.position.set(0, 0.22, 0.2);
  n.rig.torso.add(apron);
  const scarf = part(new THREE.SphereGeometry(0.215, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0xd94f5c, { line: 0.012 });
  scarf.position.set(0, 0.13, -0.01);
  n.rig.head.add(scarf);
  n.heading = Math.PI;
  return n;
}

export function makeWaiter(G, pos) {
  const n = new NPC(G, 'Официант', { shirt: 0xffffff, pants: 0x1c1c1c, hair: 0x1c1c1c }, pos);
  const vest = part(new RoundedBoxGeometry(0.52, 0.42, 0.34, 2, 0.08), 0x1c1c1c, { line: 0.015 });
  vest.position.y = 0.32;
  n.rig.torso.add(vest);
  const tray = part(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 20), 0xbdbdbd, { line: 0.01 });
  tray.position.set(0.3, 0.95, 0.2);
  const bowl = part(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xffffff, { line: 0.008 });
  bowl.position.set(0, 0.1, 0); bowl.rotation.x = Math.PI;
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), new THREE.MeshBasicMaterial({ color: 0xc0392b }));
  soup.rotation.x = -Math.PI / 2; soup.position.y = 0.1;
  tray.add(bowl, soup);
  n.rig.torso.add(tray);
  n.rig.arms[1].rotation.x = -2.6;
  n.rig.arms[1].rotation.z = -0.3;
  n.armsBusy = true;
  n.speed = 1.9;
  return n;
}

export function makeNephew(G, pos) {
  const n = new NPC(G, 'Племянник', { shirt: 0x2ec4b6, pants: 0x2b2b44, hair: 0xc9a227, scale: 0.85 }, pos);
  const badge = part(new THREE.BoxGeometry(0.12, 0.08, 0.01), 0xffffff, { line: 0.005 });
  badge.position.set(-0.1, 0.4, 0.17);
  n.rig.torso.add(badge);
  const phone = part(new THREE.BoxGeometry(0.07, 0.12, 0.015), 0x111111, { line: 0.004 });
  phone.position.set(0, -0.48, 0.06);
  n.rig.arms[0].add(phone);
  n.speed = 1.8;
  return n;
}

// Координатор форума: бейдж на ленте, галстук набок, телефон в руке.
export function makeKirill(G, pos) {
  const n = new NPC(G, 'Кирилл', { shirt: 0xf4f4f8, pants: 0x2b3550, hair: 0x2a1c12 }, pos);
  const tie = part(new THREE.BoxGeometry(0.07, 0.34, 0.02), 0xc0392b, { line: 0.006 });
  tie.position.set(0.03, 0.36, 0.17); tie.rotation.z = 0.18; n.rig.torso.add(tie);
  const lanyard = part(new THREE.TorusGeometry(0.17, 0.012, 6, 18, Math.PI), 0x2f6fed, { line: 0 });
  lanyard.position.set(0, 0.56, 0.12); lanyard.rotation.set(Math.PI, 0, 0); n.rig.torso.add(lanyard);
  const badge = part(new THREE.BoxGeometry(0.12, 0.09, 0.01), 0xffffff, { line: 0.005 });
  badge.position.set(0, 0.36, 0.18); n.rig.torso.add(badge);
  const phone = part(new THREE.BoxGeometry(0.07, 0.12, 0.015), 0x111111, { line: 0.004 });
  phone.position.set(0, -0.48, 0.06); n.rig.arms[0].add(phone);
  n.speed = 2.1;
  return n;
}

export function makeGuard(G, pos) {
  const n = new NPC(G, 'Охранник', { shirt: 0x23262e, pants: 0x1a1c22, hair: 0x111111, wide: 1.2 }, pos);
  const patch = part(new THREE.BoxGeometry(0.14, 0.06, 0.01), C.vest, { line: 0.004 });
  patch.position.set(-0.12, 0.42, 0.19); n.rig.torso.add(patch);
  const cap = part(new THREE.CylinderGeometry(0.2, 0.21, 0.08, 16), 0x1a1c22, { line: 0.01 });
  cap.position.set(0, 0.3, 0); n.rig.head.add(cap);
  return n;
}

export function makeCoord(G, pos) {
  const n = new NPC(G, 'Координатор здания', { shirt: 0x8a8f7a, pants: 0x3a3a3a, hair: 0xb0b0b0 }, pos);
  const keys = part(new THREE.TorusGeometry(0.04, 0.008, 6, 12), 0xd4b44a, { line: 0 });
  keys.position.set(0, -0.5, 0.05); n.rig.arms[1].add(keys);
  return n;
}

export function makeHost(G, pos) {
  const n = new NPC(G, 'Ведущий', { shirt: 0x1f2a44, pants: 0x1f2a44, hair: 0x5a3a22 }, pos);
  const shirt = part(new THREE.BoxGeometry(0.14, 0.3, 0.02), 0xffffff, { line: 0 });
  shirt.position.set(0, 0.4, 0.165); n.rig.torso.add(shirt);
  return n;
}

export function makePhoto(G, pos) {
  const n = new NPC(G, 'Фотограф', { shirt: 0x5a6b3a, pants: 0x2a2a2a, hair: 0x111111 }, pos);
  const cam = part(new THREE.BoxGeometry(0.16, 0.1, 0.1), 0x111111, { line: 0.006 });
  cam.position.set(0, 0.85, 0.28); n.rig.torso.add(cam);
  const lens = part(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), 0x222222, { line: 0.004 });
  lens.rotation.x = Math.PI / 2; lens.position.set(0, 0, 0.09); cam.add(lens);
  n.rig.arms[0].rotation.x = n.rig.arms[1].rotation.x = -1.6;
  n.armsBusy = true;
  return n;
}

const GUEST_LOOKS = [
  { shirt: 0xb24a4a, pants: 0x2a2a3a, hair: 0x2a1a10 },
  { shirt: 0x4a7ab2, pants: 0x3a3a3a, hair: 0x7a5a3a },
  { shirt: 0xe0c050, pants: 0x4a3a2a, hair: 0x111111 },
];
export function makeGuest(G, pos, i) {
  const n = new NPC(G, 'Гость', GUEST_LOOKS[i % 3], pos);
  n.seated = true;
  return n;
}
