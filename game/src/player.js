import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C, part } from './toon.js';
import { signPlane } from './level.js';

const HALF = 0.75; // центр капсулы над полом

function buildSema() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.11, 0.58, 0);
    const leg = part(new RoundedBoxGeometry(0.15, 0.56, 0.17, 2, 0.04), 0x3b4a66, { line: 0.02 });
    leg.position.y = -0.27;
    const boot = part(new RoundedBoxGeometry(0.17, 0.1, 0.26, 2, 0.04), 0x2a2420, { line: 0.02 });
    boot.position.set(0, -0.54, 0.04);
    pivot.add(leg, boot);
    rig.add(pivot);
    legs.push(pivot);
  }

  const torso = new THREE.Group();
  torso.position.y = 0.6;
  rig.add(torso);
  const shirt = part(new RoundedBoxGeometry(0.5, 0.56, 0.3, 3, 0.08), 0x6a7480, { line: 0.022 });
  shirt.position.y = 0.28;
  const vest = part(new RoundedBoxGeometry(0.54, 0.44, 0.34, 3, 0.08), C.vest, { line: 0.022 });
  vest.position.y = 0.3;
  const stripe = part(new THREE.BoxGeometry(0.55, 0.05, 0.35), 0xd9d9d9, { line: 0 });
  stripe.position.y = 0.22;
  const radio = part(new RoundedBoxGeometry(0.1, 0.15, 0.05, 2, 0.015), 0x1e1e1e, { line: 0.01 });
  radio.position.set(0.13, 0.4, 0.18);
  const ant = part(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), 0x1e1e1e, { line: 0.004 });
  ant.position.set(0.16, 0.53, 0.18);
  const badge = part(new THREE.BoxGeometry(0.08, 0.1, 0.01), 0xffffff, { line: 0.006 });
  badge.position.set(-0.12, 0.38, 0.175);
  const back = signPlane('КОФР', 0.36, 0.11, { w: 384, h: 120, bg: null, border: false, font: '900 96px Arial Black, sans-serif' });
  back.position.set(0, 0.36, -0.175); back.rotation.y = Math.PI;
  torso.add(shirt, vest, stripe, radio, ant, badge, back);

  const head = new THREE.Group();
  head.position.y = 0.78;
  torso.add(head);
  const skull = part(new THREE.SphereGeometry(0.2, 20, 14), C.skin, { line: 0.02 });
  skull.position.y = 0.12;
  skull.scale.set(1, 1.05, 0.95);
  const hair = part(new THREE.SphereGeometry(0.205, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), 0x4a3426, { line: 0.015 });
  hair.position.set(0, 0.14, -0.015);
  const nose = part(new THREE.SphereGeometry(0.04, 10, 8), 0xe8a96a, { line: 0.01 });
  nose.position.set(0, 0.09, 0.2);
  const eyes = [];
  const lids = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    e.position.set(s * 0.075, 0.15, 0.178);
    const lid = part(new THREE.BoxGeometry(0.075, 0.03, 0.03), C.skin, { line: 0.004, shadow: false });
    lid.position.set(s * 0.075, 0.19, 0.18);
    head.add(e, lid);
    eyes.push(e); lids.push(lid);
  }
  head.add(skull, hair, nose);

  const arms = [];
  const gloves = [0xd9d2b0, 0x6c8c5c]; // разнопарные перчатки
  for (const [i, s] of [-1, 1].entries()) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.32, 0.5, 0);
    const arm = part(new RoundedBoxGeometry(0.13, 0.48, 0.14, 2, 0.04), 0x6a7480, { line: 0.02 });
    arm.position.y = -0.22;
    const hand = part(new THREE.SphereGeometry(0.085, 12, 10), gloves[i], { line: 0.015 });
    hand.position.y = -0.48;
    pivot.add(arm, hand);
    torso.add(pivot);
    arms.push(pivot);
  }

  return { root, rig, legs, torso, head, arms, lids };
}

export class Player {
  constructor(G, spawn) {
    this.G = G;
    const { world, RAPIER } = G;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y, spawn.z));
    this.collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.3), this.body);
    this.cc = world.createCharacterController(0.02);
    this.cc.setUp({ x: 0, y: 1, z: 0 });
    this.cc.setMaxSlopeClimbAngle(THREE.MathUtils.degToRad(50));
    this.cc.setMinSlopeSlideAngle(THREE.MathUtils.degToRad(60));
    this.cc.enableAutostep(0.32, 0.12, false);
    this.cc.enableSnapToGround(0.4);

    this.prev = spawn.clone();
    this.curr = spawn.clone();
    this.vy = 0;
    this.grounded = false;
    this.heading = Math.PI;
    this.moving = 0;
    this.walkPhase = 0;
    this.hands = [];
    this.trailing = null;
    this.sitting = null;
    this.frozen = false;
    this.running = false;
    this.climbed = 0;

    this.rig = buildSema();
    G.scene.add(this.rig.root);
    this.desired = new THREE.Vector3();
    this.handPos = new THREE.Vector3();
  }

  get feet() { return new THREE.Vector3(this.curr.x, this.curr.y - HALF, this.curr.z); }
  get pos() { return this.curr; }

  load() {
    let kg = 0;
    for (const it of this.hands) kg += it.kg;
    if (this.trailing) kg += this.trailing.bundle.kg;
    return kg;
  }

  hasHeavy() { return this.hands.some((i) => i.heavy); }

  canTake(item) {
    if (this.hasHeavy()) return 'руки заняты тяжёлым';
    if (item.heavy && (this.hands.length || this.trailing)) return 'тяжёлое — только пустыми руками';
    if (item.heavy) return null;
    if (this.hands.length >= 3) return 'больше в руки не влезет';
    if (this.load() + item.kg > 10) return 'перебор по весу';
    return null;
  }

  forward(out = new THREE.Vector3()) { return out.set(Math.sin(this.heading), 0, Math.cos(this.heading)); }

  fixedStep(dt, input) {
    const G = this.G;
    const d = this.desired.set(0, 0, 0);
    if (!this.frozen) d.copy(input.move);
    if (d.lengthSq() > 0 && this.sitting) this.standUp();
    const heavy = this.hasHeavy();
    const load = this.load();
    let speed = heavy ? 2.3 : 3.4;
    this.running = input.run && !heavy && load <= 6 && d.lengthSq() > 0;
    if (this.running) speed *= 1.7;
    if (G.back > 80) speed *= 0.7;
    if (this.sitting) speed = 0;
    if (d.lengthSq() > 0) {
      d.normalize();
      const target = Math.atan2(d.x, d.z);
      let diff = target - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.heading += diff * Math.min(1, dt * 12);
    }
    d.multiplyScalar(speed * dt);
    this.vy = this.grounded && this.vy <= 0 ? -1 : this.vy - 20 * dt;
    d.y = this.vy * dt;

    this.cc.computeColliderMovement(this.collider, d);
    const m = this.cc.computedMovement();
    this.grounded = this.cc.computedGrounded();
    const t = this.body.translation();
    this.prev.copy(this.curr);
    this.curr.set(t.x + m.x, t.y + m.y, t.z + m.z);
    if (this.curr.y < -5) this.curr.copy(G.level.spawn);
    this.body.setNextKinematicTranslation(this.curr);

    const flat = Math.hypot(this.curr.x - this.prev.x, this.curr.z - this.prev.z);
    const dy = this.curr.y - this.prev.y;
    this.moving = flat / dt;

    // Спина: пролёт 3 м с грузом = kg × 0.35 (03-механики.md). Ровный пол — чуть-чуть.
    if (load > 0) {
      G.addBack(load * 0.0035 * flat * (this.running ? 2.5 : 1));
      if (dy > 0.001 && this.grounded) {
        G.addBack((load * 0.35 * dy) / 3);
        this.climbed += dy;
      }
    }
    if (this.sitting) G.addBack(-1.0 * dt);

    if (this.trailing) this.trailing.trail(this.feet);
  }

  sitOn(item) {
    this.sitting = item;
    this.curr.set(item.pos.x, this.curr.y, item.pos.z);
  }

  standUp() { this.sitting = null; }

  render(alpha, time) {
    const r = this.rig;
    const p = new THREE.Vector3().lerpVectors(this.prev, this.curr, alpha);
    r.root.position.set(p.x, p.y - HALF, p.z);
    r.root.rotation.y = this.heading;
    const back = this.G.back / 100;
    const walking = this.moving > 0.3;
    this.walkPhase += (walking ? this.moving * 0.11 * (1 - back * 0.4) : 0) * 1;
    const sw = walking ? Math.sin(this.walkPhase * 3.2) : 0;
    const stride = 0.55 * (1 - back * 0.5);
    r.legs[0].rotation.x = sw * stride;
    r.legs[1].rotation.x = -sw * stride;
    r.rig.position.y = walking ? Math.abs(Math.cos(this.walkPhase * 3.2)) * 0.04 : 0;

    const load = this.load();
    r.torso.rotation.x = back * 0.28 + (this.hasHeavy() ? 0.08 : 0) + load * 0.004;
    r.head.rotation.x = -r.torso.rotation.x * 0.6;
    const lidY = 0.19 - Math.max(0, back - 0.6) * 0.1;
    for (const l of r.lids) l.position.y = lidY;

    const carrying = this.hands.length > 0;
    for (const [i, a] of r.arms.entries()) {
      if (this.hasHeavy()) { a.rotation.x = -1.05; a.rotation.z = (i ? -1 : 1) * 0.12; }
      else if (carrying) { a.rotation.x = i ? -1.25 : -1.15; a.rotation.z = 0; }
      else if (this.trailing && i === 1) { a.rotation.x = -0.7; a.rotation.z = 0; }
      else { a.rotation.x = (i ? -sw : sw) * 0.5 * stride; a.rotation.z = (i ? -1 : 1) * (0.06 + back * 0.08); }
    }

    if (this.sitting) {
      r.rig.position.y = -0.18;
      r.legs[0].rotation.x = r.legs[1].rotation.x = -1.4;
      r.torso.rotation.x = 0.35;
    }

    // руки → позиция груза
    const fwd = this.forward();
    this.handPos.set(p.x + fwd.x * 0.42, p.y - HALF + 0.95, p.z + fwd.z * 0.42);
    let stack = 0;
    for (const it of this.hands) {
      if (it.def.carry === 'shoulder') {
        // тубус на плече вдоль хода: на площадке он упирается в стены
        it.mesh.position.set(p.x + fwd.x * 0.15 + fwd.z * 0.18, p.y - HALF + 1.32, p.z + fwd.z * 0.15 - fwd.x * 0.18);
        it.mesh.rotation.y = this.heading;
        it.mesh.rotation.z = 0;
        continue;
      }
      const base = it.heavy ? 0.28 : 0.82;
      it.mesh.position.set(p.x + fwd.x * (it.heavy ? 0.5 : 0.45), p.y - HALF + base + stack, p.z + fwd.z * (it.heavy ? 0.5 : 0.45));
      it.mesh.rotation.y = this.heading + (it.defId === 'speaker' ? Math.PI : 0);
      if (it.defId === 'stand') { it.mesh.rotation.z = 1.2; it.mesh.position.y = p.y - HALF + 0.9 + stack; }
      else it.mesh.rotation.z = 0;
      stack += it.heavy ? 0 : 0.18;
    }
  }
}
