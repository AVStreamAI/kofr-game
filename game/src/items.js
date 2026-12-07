import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C, part, toon } from './toon.js';

const FAMILY_COLOR = { power: C.power, xlr: C.mic, speakon: C.speakon, hdmi: C.video, usbc: 0xbfc4cc };
export const FAMILY_NAME = { power: 'силовой', xlr: 'микрофонный (чёрный)', speakon: 'спикон (синий)', hdmi: 'видео (жёлтый)', usbc: 'USB-C, нужен переходник' };

function jackMesh(family) {
  const g = new THREE.Group();
  const ring = part(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), FAMILY_COLOR[family], { line: 0.008, shadow: false });
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.032, 8), new THREE.MeshBasicMaterial({ color: 0x0b0b0b }));
  hole.rotation.x = Math.PI / 2;
  g.add(hole);
  return g;
}

function corners(g, w, h, d, y0 = 0) {
  const geo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
  for (const x of [-w / 2, w / 2]) for (const y of [y0, y0 + h]) for (const z of [-d / 2, d / 2]) {
    const c = part(geo, C.corner, { line: 0.006, shadow: false });
    c.position.set(x, y, z);
    g.add(c);
  }
}

function buildSpeaker() {
  const g = new THREE.Group();
  const body = part(new THREE.CylinderGeometry(0.29, 0.36, 0.95, 4, 1), 0x2b2b30, { line: 0.03 });
  body.rotation.y = Math.PI / 4;
  body.position.y = 0.475;
  g.add(body);
  // гриль-«лицо»: спокойное, не маска
  const grill = part(new THREE.CircleGeometry(0.19, 24), 0x55555e, { line: 0 });
  grill.position.set(0, 0.6, 0.252); grill.rotation.x = -0.075; g.add(grill);
  const cone = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshBasicMaterial({ color: 0x18181c }));
  cone.position.set(0, 0.6, 0.256); cone.rotation.x = -0.075; g.add(cone);
  const tw = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), new THREE.MeshBasicMaterial({ color: 0x18181c }));
  tw.position.set(0, 0.86, 0.24); tw.rotation.x = -0.075; g.add(tw);
  const handle = part(new THREE.BoxGeometry(0.2, 0.04, 0.06), 0x111111, { line: 0.006 });
  handle.position.set(0, 0.96, 0); g.add(handle);
  return g;
}

function buildMixer() {
  const g = new THREE.Group();
  const w = 0.72, h = 0.32, d = 0.5;
  const box = part(new RoundedBoxGeometry(w, h, d, 2, 0.03), C.plywood, { line: 0.025 });
  box.position.y = h / 2; g.add(box);
  corners(g, w, h, d, 0.02);
  const panel = part(new THREE.BoxGeometry(w - 0.1, 0.02, d - 0.12), 0x333338, { line: 0.006 });
  panel.position.set(0, h + 0.005, -0.02); g.add(panel);
  for (let i = 0; i < 6; i++) {
    const f = part(new THREE.BoxGeometry(0.03, 0.03, 0.06), i === 5 ? 0xe85d4a : 0xeeeeee, { line: 0.004, shadow: false });
    f.position.set(-0.26 + i * 0.1, h + 0.03, 0.05); g.add(f);
  }
  const handle = part(new THREE.BoxGeometry(0.22, 0.04, 0.05), 0x111111, { line: 0.006 });
  handle.position.set(0, h / 2, -d / 2 - 0.03); g.add(handle);
  return g;
}

function buildStand() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const leg = part(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), 0x222222, { line: 0.006 });
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.15, 0.1, Math.sin(a) * 0.15);
    leg.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
    g.add(leg);
  }
  const pole = part(new THREE.CylinderGeometry(0.016, 0.016, 1.35, 8), 0x2a2a2a, { line: 0.008 });
  pole.position.y = 0.8; g.add(pole);
  const mic = part(new THREE.CapsuleGeometry(0.03, 0.14, 4, 10), 0x1b1b1b, { line: 0.008 });
  mic.rotation.x = Math.PI / 2 - 0.3; mic.position.set(0, 1.48, 0.06); g.add(mic);
  const head = part(new THREE.SphereGeometry(0.045, 12, 8), 0x9a9aa0, { line: 0.008 });
  head.position.set(0, 1.5, 0.14); g.add(head);
  const flag = part(new THREE.BoxGeometry(0.06, 0.04, 0.005), 0xffffff, { line: 0.003, shadow: false });
  flag.position.set(0.05, 1.3, 0); g.add(flag);
  return g;
}

function buildSpareMic() {
  const g = new THREE.Group();
  const mic = part(new THREE.CapsuleGeometry(0.03, 0.16, 4, 10), 0x1b1b1b, { line: 0.008 });
  mic.rotation.x = Math.PI / 2; mic.position.set(0, 0.04, 0); g.add(mic);
  const head = part(new THREE.SphereGeometry(0.045, 12, 8), 0x9a9aa0, { line: 0.008 });
  head.position.set(0, 0.045, 0.12); g.add(head);
  return g;
}

function buildReel() {
  const g = new THREE.Group();
  const drum = part(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 18), C.power, { line: 0.02 });
  drum.rotation.z = Math.PI / 2; drum.position.y = 0.3; g.add(drum);
  for (const s of [-1, 1]) {
    const side = part(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20), 0x2b2b2b, { line: 0.012 });
    side.rotation.z = Math.PI / 2; side.position.set(s * 0.14, 0.3, 0); g.add(side);
  }
  const handle = part(new THREE.BoxGeometry(0.34, 0.04, 0.04), 0x111111, { line: 0.006 });
  handle.position.set(0, 0.62, 0); g.add(handle);
  return g;
}

function buildCoil(color) {
  return () => {
    const g = new THREE.Group();
    const t = part(new THREE.TorusGeometry(0.17, 0.05, 10, 22), color, { line: color === C.mic ? 0.012 : 0 });
    t.rotation.x = Math.PI / 2; t.position.y = 0.05; g.add(t);
    const t2 = part(new THREE.TorusGeometry(0.15, 0.045, 10, 22), color, { line: 0 });
    t2.rotation.x = Math.PI / 2; t2.position.y = 0.13; g.add(t2);
    return g;
  };
}

function buildProjector() {
  const g = new THREE.Group();
  const body = part(new RoundedBoxGeometry(0.42, 0.16, 0.34, 2, 0.04), 0xeeeeee, { line: 0.02 });
  body.position.y = 0.08; g.add(body);
  const lens = part(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 16), 0x333338, { line: 0.01 });
  lens.rotation.x = Math.PI / 2; lens.position.set(0.1, 0.09, 0.18); g.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.045, 14), new THREE.MeshBasicMaterial({ color: 0x9fd3ff }));
  glass.position.set(0.1, 0.09, 0.211); g.add(glass);
  return g;
}

function buildTube() {
  const g = new THREE.Group();
  const t = part(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 14), 0x2b2b30, { line: 0.02 });
  t.rotation.x = Math.PI / 2; t.position.y = 0.09; g.add(t);
  for (const s of [-1, 1]) {
    const cap = part(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14), C.corner, { line: 0.01 });
    cap.rotation.x = Math.PI / 2; cap.position.set(0, 0.09, s * 1.2); g.add(cap);
  }
  const strap = part(new THREE.TorusGeometry(0.1, 0.015, 6, 16), C.vest, { line: 0 });
  strap.position.set(0, 0.09, 0.3); g.add(strap);
  return g;
}

function buildCase(color, w, h, d, extra) {
  return () => {
    const g = new THREE.Group();
    const box = part(new RoundedBoxGeometry(w, h, d, 2, 0.03), color, { line: 0.022 });
    box.position.y = h / 2; g.add(box);
    corners(g, w, h, d, 0.02);
    const handle = part(new THREE.BoxGeometry(0.2, 0.04, 0.05), 0x111111, { line: 0.006 });
    handle.position.set(0, h + 0.02, 0); g.add(handle);
    if (extra) extra(g, w, h, d);
    return g;
  };
}

function buildSmall(color, w, h, d, dot) {
  return () => {
    const g = new THREE.Group();
    const b = part(new THREE.BoxGeometry(w, h, d), color, { line: 0.008 });
    b.position.y = h / 2; g.add(b);
    if (dot) {
      const s = new THREE.Mesh(new THREE.CircleGeometry(Math.min(w, d) * 0.25, 10), new THREE.MeshBasicMaterial({ color: dot }));
      s.rotation.x = -Math.PI / 2; s.position.set(0, h + 0.002, d * 0.2); g.add(s);
    }
    return g;
  };
}

// heavy = двумя руками, без бега. Вес — килограммы, из 05-оборудование.md.
export const ITEMS = {
  speaker: {
    name: 'Колонка', kg: 20, heavy: true, cross: 'speaker', build: buildSpeaker, facing: true,
    jacks: [
      { id: 'in', label: 'вход колонки', family: 'speakon', pos: [0.08, 0.35, -0.27] },
      { id: 'link', label: 'линк колонки', family: 'xlr', pos: [-0.08, 0.35, -0.27] },
    ],
  },
  mixer4: {
    name: 'Пульт', kg: 7, heavy: true, cross: 'mixer', build: buildMixer, isMixer: true,
    jacks: [
      { id: 'power', label: 'питание пульта', family: 'power', pos: [-0.28, 0.14, 0.255] },
      { id: 'mic1', label: 'MIC 1', family: 'xlr', pos: [-0.14, 0.14, 0.255] },
      { id: 'mic2', label: 'MIC 2', family: 'xlr', pos: [-0.03, 0.14, 0.255] },
      { id: 'mainL', label: 'MAIN L', family: 'speakon', pos: [0.1, 0.14, 0.255] },
      { id: 'mainR', label: 'MAIN R', family: 'speakon', pos: [0.25, 0.14, 0.255] },
    ],
  },
  radioKit: {
    name: 'Радиокейс', kg: 5, cross: 'radio',
    build: buildCase(0x3a3a44, 0.5, 0.22, 0.38, (g) => {
      for (const s of [-1, 1]) {
        const ant = part(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), 0x111111, { line: 0.004 });
        ant.position.set(s * 0.2, 0.33, -0.15); ant.rotation.z = s * 0.25; g.add(ant);
      }
    }),
    jacks: [
      { id: 'ch1', label: 'радио CH 1', family: 'xlr', pos: [-0.1, 0.11, 0.195] },
      { id: 'ch2', label: 'радио CH 2', family: 'xlr', pos: [0.1, 0.11, 0.195] },
    ],
  },
  projector: {
    name: 'Проектор', kg: 4, cross: 'projector', build: buildProjector,
    jacks: [
      { id: 'power', label: 'питание проектора', family: 'power', pos: [-0.12, 0.08, -0.175] },
      { id: 'hdmi', label: 'HDMI проектора', family: 'hdmi', pos: [0.08, 0.08, -0.175] },
    ],
  },
  tube: {
    name: 'Тубус экрана', kg: 12, heavy: true, cross: 'screen', build: buildTube, carry: 'shoulder', long: true,
    deploy: { flag: 'screenUp', on: 'Раскрыть экран', off: 'Свернуть экран', time: 2.2 },
  },
  lightsCase: {
    name: 'Чемодан вошей', kg: 9, cross: 'lights',
    build: buildCase(0x1f1f24, 0.56, 0.3, 0.32, (g) => {
      const lbl = part(new THREE.BoxGeometry(0.22, 0.08, 0.01), C.vest, { line: 0.004, shadow: false });
      lbl.position.set(0, 0.17, 0.165); g.add(lbl);
    }),
    deploy: { flag: 'lightsUp', on: 'Расставить воши', off: 'Собрать воши', time: 2.5 },
  },
  adapters: { name: 'Сумка с переходниками', kg: 0.5, build: buildSmall(0x4d6b45, 0.24, 0.07, 0.17, 0xf2c14e) },
  clicker: { name: 'Кликер', kg: 0.1, build: buildSmall(0x1b1b1b, 0.05, 0.025, 0.11, 0xe85d4a) },
  folder: { name: 'Папка с заявкой', kg: 0.3, build: buildSmall(0x2f6fed, 0.32, 0.03, 0.24, 0xffffff) },
  mixer: {
    name: 'Пульт', kg: 7, heavy: true, cross: 'mixer', build: buildMixer, isMixer: true,
    jacks: [
      { id: 'power', label: 'питание пульта', family: 'power', pos: [-0.28, 0.14, 0.255] },
      { id: 'mic1', label: 'MIC 1', family: 'xlr', pos: [-0.14, 0.14, 0.255] },
      { id: 'mic2', label: 'MIC 2', family: 'xlr', pos: [-0.03, 0.14, 0.255] },
      { id: 'line', label: 'LINE OUT', family: 'xlr', pos: [0.1, 0.14, 0.255] },
      { id: 'main', label: 'MAIN OUT', family: 'speakon', pos: [0.25, 0.14, 0.255] },
    ],
  },
  stand: {
    name: 'Стойка с микрофоном', kg: 3, cross: 'stand', build: buildStand,
    jacks: [{ id: 'out', label: 'микрофон на стойке', family: 'xlr', pos: [0, 0.3, -0.03] }],
  },
  spareMic: {
    name: 'Запасной ручной', kg: 0.5, cross: 'table', build: buildSpareMic,
    jacks: [{ id: 'out', label: 'запасной ручной', family: 'xlr', pos: [0, 0.04, -0.13] }],
  },
  reel: { name: 'Катушка', kg: 6, build: buildReel, cable: { family: 'power', len: 22, color: C.power } },
  blue: { name: 'Синий кабель', kg: 2, build: buildCoil(C.speakon), cable: { family: 'speakon', len: 22, color: C.speakon } },
  black: { name: 'Чёрный кабель', kg: 1.5, build: buildCoil(C.mic), cable: { family: 'xlr', len: 16, color: C.mic } },
  yellow: { name: 'Жёлтый видеокабель', kg: 1.5, build: buildCoil(C.video), cable: { family: 'hdmi', len: 15, color: C.video } },
  handMic: { name: 'Ручной радиомикрофон', kg: 0.3, build: buildSpareMic },
};

let nextId = 1;
export class Item {
  constructor(G, defId, pos, rot = 0) {
    this.id = nextId++;
    this.G = G;
    this.defId = defId;
    this.def = ITEMS[defId];
    this.name = this.def.name;
    this.kg = this.def.kg;
    this.heavy = !!this.def.heavy;
    this.mesh = this.def.build();
    this.mesh.userData.item = this;
    this.pos = pos.clone();
    this.rot = rot;
    this.state = 'ground'; // ground | held | plugged (бухта размотана в кабель)
    this.knot = false;
    this.crossType = null;
    this.jacks = (this.def.jacks || []).map((j) => {
      const jm = jackMesh(j.family);
      jm.position.set(...j.pos);
      if (j.pos[2] < 0) jm.rotation.y = Math.PI;
      this.mesh.add(jm);
      return { id: j.id, label: j.label, family: j.family, local: new THREE.Vector3(...j.pos), owner: this, cable: null };
    });
    G.scene.add(this.mesh);
    this.sync();
  }

  get isCable() { return !!this.def.cable; }

  sync() {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.rot;
  }

  jackWorld(jack, out = new THREE.Vector3()) {
    this.mesh.updateMatrixWorld();
    return this.mesh.localToWorld(out.copy(jack.local));
  }

  hasCables() { return this.jacks.some((j) => j.cable); }

  facingDir(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.rot), 0, Math.cos(this.rot));
  }
}

export function jackWorldPos(jack, out = new THREE.Vector3()) {
  const o = jack.owner;
  o.mesh.updateMatrixWorld();
  return o.mesh.localToWorld(out.copy(jack.local));
}

export function knotMesh() {
  const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.07, 0.025, 40, 6), toon(0x888888));
  return m;
}
