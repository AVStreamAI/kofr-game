import * as THREE from 'three';
import { C, toon } from './toon.js';
import { jackWorldPos } from './items.js';

const RADIUS = 0.035;
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

// Кабель помнит путь игрока. Конец a воткнут всегда; b — воткнут, в руке (trailing) или лежит хвостом на полу.
export class Cable {
  constructor(G, bundle, jackA) {
    this.G = G;
    this.bundle = bundle;
    this.family = bundle.def.cable.family;
    this.maxLen = bundle.def.cable.len;
    this.color = bundle.def.cable.color;
    this.name = bundle.name;
    this.a = jackA;
    this.b = null;
    this.trailing = true;
    const p = jackWorldPos(jackA, new THREE.Vector3());
    this.points = [new THREE.Vector3(p.x, G.floorAt(p.x, p.z, p.y + 0.3), p.z)];
    this.taped = new Set();
    this.mat = toon(this.color);
    this.mesh = null;
    this.tapeGroup = new THREE.Group();
    G.scene.add(this.tapeGroup);
    this.yankCooldown = 0;
    this.dirty = true;
    jackA.cable = this;
  }

  floorLength() {
    let l = 0;
    for (let i = 1; i < this.points.length; i++) l += this.points[i].distanceTo(this.points[i - 1]);
    return l;
  }

  lengthTo(pos) {
    const last = this.points[this.points.length - 1];
    return this.floorLength() + Math.hypot(pos.x - last.x, pos.z - last.z) + Math.abs(pos.y - last.y) * 0.5;
  }

  // Пока хвост в руке: точки ложатся по шагам, шаг назад — сматывает.
  trail(feet) {
    const pts = this.points;
    const last = pts[pts.length - 1];
    if (pts.length >= 2) {
      const prev = pts[pts.length - 2];
      if (Math.hypot(feet.x - prev.x, feet.z - prev.z) < 0.3 && Math.abs(feet.y - prev.y) < 0.5) {
        pts.pop();
        this.taped.delete(pts.length);
        this.dirty = true;
        return;
      }
    }
    if (Math.hypot(feet.x - last.x, feet.z - last.z) > 0.45 || Math.abs(feet.y - last.y) > 0.2) {
      pts.push(new THREE.Vector3(feet.x, feet.y, feet.z));
      this.dirty = true;
    }
  }

  plugB(jack) {
    const p = jackWorldPos(jack, tmpA);
    this.points.push(new THREE.Vector3(p.x, this.G.floorAt(p.x, p.z, p.y + 0.3), p.z));
    this.b = jack;
    jack.cable = this;
    this.trailing = false;
    this.dirty = true;
  }

  // Выдернуть конец. Свободный конец всегда становится b.
  unplug(jack) {
    if (jack === this.a) {
      this.points.reverse();
      const t = new Set();
      const n = this.points.length;
      for (const i of this.taped) t.add(n - 1 - i);
      this.taped = t;
      this.a = this.b;
      this.b = jack;
    }
    if (this.b) this.b.cable = null;
    this.b = null;
    this.trailing = false;
    // точка у гнезда исчезает: хвост лежит на полу
    if (this.points.length > 1) this.points.pop();
    this.dirty = true;
  }

  looseEnd() {
    return !this.b && !this.trailing ? this.points[this.points.length - 1] : null;
  }

  isCrossingSegment(p0, p1) {
    const pts = this.points;
    for (let i = 1; i < pts.length; i++) {
      if (this.taped.has(i) || this.taped.has(i - 1)) continue;
      const a = pts[i - 1], b = pts[i];
      if (Math.abs(a.y - p0.y) > 0.6) continue;
      if (segIntersect(p0.x, p0.z, p1.x, p1.z, a.x, a.z, b.x, b.z)) return true;
    }
    return false;
  }

  crossesPath(path) {
    for (let i = 1; i < path.length; i++) if (this.isCrossingSegment(path[i - 1], path[i])) return true;
    return false;
  }

  tapeNear(pos, radius = 1.0) {
    let added = 0;
    this.points.forEach((p, i) => {
      if (!this.taped.has(i) && Math.hypot(p.x - pos.x, p.z - pos.z) < radius && Math.abs(p.y - pos.y) < 0.6) {
        this.taped.add(i);
        added++;
      }
    });
    if (added) this.rebuildTape();
    return added;
  }

  rebuildTape() {
    for (const c of [...this.tapeGroup.children]) { c.geometry.dispose(); this.tapeGroup.remove(c); }
    const geo = new THREE.BoxGeometry(0.16, 0.012, 0.5);
    const mat = new THREE.MeshBasicMaterial({ color: C.gaffer });
    for (const i of this.taped) {
      const p = this.points[i];
      if (!p) continue;
      const q = this.points[i + 1] || this.points[i - 1];
      const m = new THREE.Mesh(geo, mat);
      m.position.set(p.x, p.y + 0.03, p.z);
      if (q) m.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
      this.tapeGroup.add(m);
    }
  }

  update(handPos) {
    if (!this.dirty && !this.trailing) return;
    this.dirty = false;
    const path = [];
    path.push(jackWorldPos(this.a, new THREE.Vector3()));
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (i === this.points.length - 1 && this.b) continue;
      path.push(new THREE.Vector3(p.x, p.y + RADIUS + 0.005, p.z));
    }
    if (this.b) path.push(jackWorldPos(this.b, new THREE.Vector3()));
    else if (this.trailing && handPos) path.push(handPos.clone());
    if (path.length < 2) path.push(path[0].clone().add(new THREE.Vector3(0, -0.05, 0)));
    // убрать почти совпадающие точки, иначе кривая даёт петли
    const clean = [path[0]];
    for (let i = 1; i < path.length; i++) if (path[i].distanceTo(clean[clean.length - 1]) > 0.05) clean.push(path[i]);
    if (clean.length < 2) clean.push(clean[0].clone().add(tmpB.set(0, -0.05, 0)));
    const curve = new THREE.CatmullRomCurve3(clean, false, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, Math.max(4, clean.length * 4), RADIUS, 6, false);
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = geo; }
    else {
      this.mesh = new THREE.Mesh(geo, this.mat);
      this.mesh.castShadow = true;
      this.G.scene.add(this.mesh);
    }
    const over = this.trailing && handPos && this.lengthTo(handPos) > this.maxLen;
    this.mat.emissive.setHex(over ? 0x880000 : 0x000000);
  }

  dispose() {
    if (this.a) this.a.cable = null;
    if (this.b) this.b.cable = null;
    if (this.mesh) { this.G.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    for (const c of this.tapeGroup.children) c.geometry.dispose();
    this.G.scene.remove(this.tapeGroup);
  }
}

function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = cross(cx, cz, dx, dz, ax, az);
  const d2 = cross(cx, cz, dx, dz, bx, bz);
  const d3 = cross(ax, az, bx, bz, cx, cz);
  const d4 = cross(ax, az, bx, bz, dx, dz);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function cross(ax, az, bx, bz, px, pz) {
  return (bx - ax) * (pz - az) - (bz - az) * (px - ax);
}

export function otherEnd(cable, jack) {
  return cable.a === jack ? cable.b : cable.b === jack ? cable.a : null;
}
