import * as THREE from 'three';
import { C, toon, part } from './toon.js';

// Площадка «У тёти»: улица с газелью → чёрный ход → пролёт 12 ступеней → зал на втором (пол y = 3).
// Ось: зал лежит в −Z, улица в +Z. 1 unit = 1 м.
export const HALL_Y = 3;

export function textTexture(text, { w = 512, h = 128, bg = '#f2c14e', fg = '#1c1c1c', font = 'bold 72px Arial Rounded MT Bold, Trebuchet MS, sans-serif', border = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if (border) { g.strokeStyle = '#1c1c1c'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  const rows = String(text).split('\n');
  const lh = h / (rows.length + 0.4);
  rows.forEach((r, i) => g.fillText(r, w / 2, h / 2 + 4 + (i - (rows.length - 1) / 2) * lh));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function signPlane(text, width, height, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: textTexture(text, opts), transparent: !opts?.bg }));
  return m;
}

// Общие кирпичи площадок: стены с вырезом камеры, метки, розетки, газель.
export function makeKit(G) {
  const { scene, world, RAPIER } = G;
  const walls = [];
  const crosses = [];
  const sockets = [];

  function solid(w, h, d, x, y, z, color, { wall = false, line = 0.02, collide = true, rotY = 0, shadow = true } = {}) {
    const mat = toon(color, wall ? { transparent: true } : {});
    const m = part(new THREE.BoxGeometry(w, h, d), color, { line, mat, shadow });
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
    if (collide) {
      const q = m.quaternion;
      m.userData.collider = world.createCollider(
        RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      );
    }
    if (wall) walls.push(m);
    return m;
  }

  // Ящик по границам: удобнее для этажей, чем центр и размер.
  function box(x0, x1, y0, y1, z0, z1, color, opts) {
    return solid(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color, opts);
  }

  function cylinderCollider(r, h, x, y, z) {
    world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y, z));
  }

  function cross(type, x, z, color, rot, label, y = 0) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.16), m);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.9), m);
    a.rotation.x = b.rotation.x = -Math.PI / 2;
    g.add(a, b);
    // стрелка «куда смотреть»
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 3), m);
    arrow.rotation.x = Math.PI / 2; arrow.position.set(0, 0.002, 0.62);
    g.add(arrow);
    g.position.set(x, y + 0.012, z);
    g.rotation.y = rot;
    scene.add(g);
    const c = { type, pos: new THREE.Vector3(x, y, z), rot, label, mesh: g };
    crosses.push(c);
    return c;
  }

  function socket(x, y, z, rotY, powered, label, { plate = 0xf8f8f8, slots = 1 } = {}) {
    const g = new THREE.Group();
    const step = 0.26;
    const pl = part(new THREE.BoxGeometry(0.22 + step * (slots - 1), 0.22, 0.04), plate, { line: 0.01 });
    g.add(pl);
    const s = { kind: 'socket', powered, label, mesh: g, lamp: null, jacks: [] };
    for (let k = 0; k < slots; k++) {
      const cx = (k - (slots - 1) / 2) * step;
      for (const dx of [-0.045, 0.045]) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), new THREE.MeshBasicMaterial({ color: 0x222222 }));
        hole.rotation.x = Math.PI / 2; hole.position.set(cx + dx, 0, 0.022); g.add(hole);
      }
      const jl = slots > 1 ? `${label}, гнездо ${k + 1}` : label;
      s.jacks.push({ id: slots > 1 ? `power${k + 1}` : 'power', label: jl, family: 'power', local: new THREE.Vector3(cx, 0, 0.05), owner: s, cable: null });
    }
    const lamp = s.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0x555555 }));
    lamp.position.set(0, 0.08, 0.025); g.add(lamp);
    g.position.set(x, y, z); g.rotation.y = rotY;
    scene.add(g);
    sockets.push(s);
    return s;
  }

  return { walls, crosses, sockets, solid, box, cylinderCollider, cross, socket };
}

// Газель задом к дому. Кузов-зона перед дверями: что лежит в ней, то погружено.
export function buildVan(G, z = 19.2) {
  const { scene, world, RAPIER } = G;
  const van = new THREE.Group();
  const body = part(new THREE.BoxGeometry(2.2, 2.2, 3.8), C.van, { line: 0.03 });
  body.position.set(0, 1.45, 0.4); van.add(body);
  const cab = part(new THREE.BoxGeometry(2.2, 1.8, 1.4), C.van, { line: 0.03 });
  cab.position.set(0, 1.25, 2.9); van.add(cab);
  const glass = part(new THREE.BoxGeometry(2.0, 0.7, 0.05), 0x9fd3ff, { line: 0.01 });
  glass.position.set(0, 1.7, 3.6); glass.rotation.x = -0.35; van.add(glass);
  const sideGlass = part(new THREE.BoxGeometry(0.05, 0.6, 0.9), 0x9fd3ff, { line: 0.01 });
  sideGlass.position.set(1.11, 1.7, 2.9); van.add(sideGlass);
  const dust = part(new THREE.BoxGeometry(2.24, 0.35, 5.24), 0xb5a36a, { line: 0 });
  dust.position.set(0, 0.55, 1.1); van.add(dust);
  for (const [x, wz] of [[-1.05, -0.8], [1.05, -0.8], [-1.05, 2.8], [1.05, 2.8]]) {
    const w = part(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 16), 0x1f1f1f, { line: 0.02 });
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.38, wz); van.add(w);
  }
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), new THREE.MeshBasicMaterial({ color: 0x3a3320 }));
  inside.position.set(0, 1.45, -1.51); inside.rotation.y = Math.PI; van.add(inside);
  for (const s of [-1, 1]) {
    const door = part(new THREE.BoxGeometry(1.1, 2.1, 0.06), C.van, { line: 0.02 });
    door.geometry.translate(s * 0.55, 0, 0);
    door.position.set(s * 1.1, 1.45, -1.52); door.rotation.y = s * -1.9; van.add(door);
  }
  const kofr = signPlane('КОФР', 1.6, 0.5, { w: 512, h: 160, bg: null, border: false, font: '900 120px Arial Black, Trebuchet MS, sans-serif' });
  kofr.position.set(1.115, 1.6, 0.4); kofr.rotation.y = Math.PI / 2; van.add(kofr);
  const kofr2 = kofr.clone(); kofr2.position.x = -1.115; kofr2.rotation.y = -Math.PI / 2; van.add(kofr2);
  van.position.set(0, 0, z);
  scene.add(van);
  world.createCollider(RAPIER.ColliderDesc.cuboid(1.1, 1.25, 2.6).setTranslation(0, 1.25, z + 1.4));

  const dz = z - 19.2;
  const vanZone = { minX: -1.5, maxX: 1.5, minZ: 14.6 + dz, maxZ: 17.6 + dz };
  const zone = new THREE.Group();
  const zm = new THREE.MeshBasicMaterial({ color: C.vest });
  for (const [w, d, x, ez] of [[3, 0.08, 0, 14.6], [3, 0.08, 0, 17.6], [0.08, 3, -1.5, 16.1], [0.08, 3, 1.5, 16.1]]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(w, d), zm);
    e.rotation.x = -Math.PI / 2; e.position.set(x, 0.008, ez + dz); zone.add(e);
  }
  const zl = signPlane('КУЗОВ', 1.4, 0.4, { w: 448, h: 128, bg: null, border: false, fg: '#f2c14e', font: '900 100px Arial Black, sans-serif' });
  zl.rotation.set(-Math.PI / 2, 0, Math.PI); zl.position.set(0, 0.01, 14.95 + dz); zone.add(zl);
  scene.add(zone);

  return {
    vanZone,
    glovebox: new THREE.Vector3(1.5, 0, 22.1 + dz),
    vanRear: new THREE.Vector3(0, 0, 17.4 + dz),
  };
}

export function buildLevel(G) {
  const { scene } = G;
  const kit = makeKit(G);
  const { solid, cylinderCollider, cross, socket } = kit;

  // ---------- улица ----------
  solid(44, 0.2, 40, 0, -0.1, 12, C.floorStreet, { line: 0 });
  // бордюр и разметка красной зоны
  solid(0.3, 0.15, 14, -3.2, 0.075, 19, 0x6f7176, { collide: false });
  const red = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 9), new THREE.MeshBasicMaterial({ color: 0xc94b3c, transparent: true, opacity: 0.25 }));
  red.rotation.x = -Math.PI / 2; red.position.set(0, 0.005, 19.5); scene.add(red);

  // ---------- корпус: первый этаж (коридор чёрного хода) ----------
  const H2 = 5.6; // высота фасада в два этажа
  solid(6.9, H2, 0.25, -4.55, H2 / 2, 10, C.wallOuter, { wall: true });
  solid(6.9, H2, 0.25, 4.55, H2 / 2, 10, C.wallOuter, { wall: true });
  solid(2.2, H2 - 2.5, 0.25, 0, 2.5 + (H2 - 2.5) / 2, 10, C.wallOuter, { wall: true });
  solid(0.25, H2, 5.6, -1.25, H2 / 2, 7.2, C.wallHall, { wall: true });
  solid(0.25, H2, 5.6, 1.25, H2 / 2, 7.2, C.wallHall, { wall: true });
  // глухие помещения первого этажа по бокам коридора — крыша-терраса цвета кровли
  solid(6.7, 3, 5.6, -4.6, 1.5, 7.2, 0x7a6a5c, { line: 0.02 });
  solid(6.7, 3, 5.6, 4.6, 1.5, 7.2, 0x7a6a5c, { line: 0.02 });
  // табличка над дверью
  const sign = signPlane('ЧЁРНЫЙ ХОД · «У ТЁТИ»', 2.6, 0.55, { w: 768, h: 160, font: 'bold 64px Arial Rounded MT Bold, Trebuchet MS, sans-serif' });
  sign.position.set(0, 2.85, 10.14); scene.add(sign);

  // ---------- лестница: 12 ступеней × 0.25 = 3 м ----------
  const STEP_H = 0.25, STEP_D = 0.3, N = 12;
  for (let i = 0; i < N; i++) {
    const h = (i + 1) * STEP_H;
    solid(2.25, h, STEP_D, 0, h / 2, 8 - STEP_D / 2 - i * STEP_D, i % 2 ? C.stair : 0xa8957c, { line: 0.012 });
  }
  const stairZone = { minZ: 4.4, maxZ: 8, minX: -1.2, maxX: 1.2 };

  // ---------- зал на втором ----------
  solid(16, HALL_Y, 14.4, 0, HALL_Y / 2, -2.8, C.floorHall, { line: 0.02 });
  // паркетные полосы для читаемости пола
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.04), new THREE.MeshBasicMaterial({ color: 0xc4a072 }));
    s.rotation.x = -Math.PI / 2; s.position.set(0, HALL_Y + 0.004, 4 - i * 1.8); scene.add(s);
  }
  // сцена — ковёр
  const rug = part(new THREE.BoxGeometry(12, 0.03, 3.8), 0x9c3d3d, { line: 0.01, shadow: false });
  rug.position.set(-1, HALL_Y + 0.015, -8); scene.add(rug);

  const HW = 2.6, wy = HALL_Y + HW / 2;
  solid(16.4, HW, 0.25, 0, wy, -10, C.wallHall, { wall: true });
  solid(0.25, HW, 14.4, 8, wy, -2.8, C.wallHall, { wall: true });
  // запад: дверь кухни z ∈ [-3, -1]
  solid(0.25, HW, 7, -8, wy, -6.5, C.wallHall, { wall: true });
  solid(0.25, HW, 5.4, -8, wy, 1.7, C.wallHall, { wall: true });
  solid(0.25, 0.6, 2, -8, HALL_Y + HW - 0.3, -2, C.wallHall, { wall: true });
  // юг: проём лестницы x ∈ [-1.2, 1.2]
  solid(6.8, HW, 0.25, -4.6, wy, 4.4, C.wallHall, { wall: true });
  solid(6.8, HW, 0.25, 4.6, wy, 4.4, C.wallHall, { wall: true });
  const hallSign = signPlane('С ДНЁМ РОЖДЕНИЯ, ДЯДЯ ВОВА!', 5, 0.7, { w: 1024, h: 140, bg: '#ffe3ef', font: 'bold 64px Trebuchet MS, sans-serif' });
  hallSign.position.set(-1, HALL_Y + 2.1, -9.86); scene.add(hallSign);

  // кухня за западной дверью
  solid(3.2, HALL_Y, 4.4, -9.6, HALL_Y / 2, -2, 0xcfd6d2, { line: 0.02 });
  solid(3.2, HW, 0.25, -9.6, wy, -4.2, 0xdfe6e2, { wall: true });
  solid(3.2, HW, 0.25, -9.6, wy, 0.2, 0xdfe6e2, { wall: true });
  solid(0.25, HW, 4.4, -11.2, wy, -2, 0xdfe6e2, { wall: true });
  const kitchenSign = signPlane('КУХНЯ', 1.2, 0.35, { w: 384, h: 112, bg: '#ffffff', font: 'bold 64px Trebuchet MS, sans-serif' });
  kitchenSign.position.set(-7.86, HALL_Y + 2.35, -2); kitchenSign.rotation.y = Math.PI / 2; scene.add(kitchenSign);

  // ---------- мебель ----------
  const tables = [[-4.5, 1.2, 0.85], [-0.6, 1.6, 0.85], [3.4, 1.4, 0.85], [-2.2, -4.6, 0.8], [2.4, -5.6, 0.75], [5.8, -5.7, 0.7]];
  const tableTops = [];
  for (const [x, z, r] of tables) {
    const top = part(new THREE.CylinderGeometry(r, r, 0.08, 24), 0xffffff, { line: 0.02 });
    top.position.set(x, HALL_Y + 0.76, z); scene.add(top);
    const cloth = part(new THREE.CylinderGeometry(r * 1.02, r * 1.06, 0.7, 24, 1, true), 0xf6f0ff, { line: 0 });
    cloth.position.set(x, HALL_Y + 0.4, z); scene.add(cloth);
    cylinderCollider(r, 0.8, x, HALL_Y + 0.4, z);
    tableTops.push(new THREE.Vector3(x, HALL_Y + 0.8, z));
    // посуда
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.3;
      const plate = part(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 14), 0xffffff, { line: 0.008, shadow: false });
      plate.position.set(x + Math.cos(a) * r * 0.62, HALL_Y + 0.81, z + Math.sin(a) * r * 0.62); scene.add(plate);
    }
  }
  // торт на главном столе
  const cake = part(new THREE.CylinderGeometry(0.22, 0.24, 0.2, 18), 0xffd1e0, { line: 0.012 });
  cake.position.set(-0.6, HALL_Y + 0.9, 1.6); scene.add(cake);

  const galya = galyaTable(G, kit, -6.1, HALL_Y, 2.7);

  // фикус прячет честную розетку
  const pot = part(new THREE.CylinderGeometry(0.32, 0.25, 0.5, 16), 0xa0522d, { line: 0.02 });
  pot.position.set(7.25, HALL_Y + 0.25, -9.15); scene.add(pot);
  cylinderCollider(0.32, 0.5, 7.25, HALL_Y + 0.25, -9.15);
  const leaves = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const leaf = part(new THREE.SphereGeometry(0.32, 10, 8), i % 2 ? 0x3f8f3a : 0x4fa846, { line: 0.015 });
    const a = i * 2.1;
    leaf.scale.set(1, 0.6, 0.55);
    leaf.position.set(Math.cos(a) * 0.32, 0.75 + (i % 3) * 0.35, Math.sin(a) * 0.32);
    leaf.rotation.set(0.3, a, 0.5);
    leaves.add(leaf);
  }
  leaves.position.copy(pot.position); scene.add(leaves);

  // пульт ставят на складной столик
  solid(1.0, 0.7, 0.7, 5.6, HALL_Y + 0.35, -0.2, 0x5b5b66, { line: 0.02 });

  // ---------- метки на полу ----------
  cross('speaker', -3, -7.3, C.speakon, 0, 'метка колонки', HALL_Y);
  cross('stand', 0, -7.7, 0xffffff, 0, 'метка стойки', HALL_Y);
  cross('mixer', 5.6, -0.2, C.power, Math.PI, 'место пульта', HALL_Y + 0.7);
  cross('table', 0.4, 2.7, 0xffffff, Math.PI, 'у стола гостей', HALL_Y);

  // ---------- розетки ----------
  socket(7.86, HALL_Y + 0.35, -1.6, -Math.PI / 2, false, 'розетка у пульта');
  socket(-5.4, HALL_Y + 0.35, -9.86, 0, false, 'розетка у сцены');
  socket(7.86, HALL_Y + 0.35, -9.5, -Math.PI / 2, true, 'розетка за фикусом');

  const van = buildVan(G);
  const waiterRoute = [new THREE.Vector3(-9.6, HALL_Y, -2), new THREE.Vector3(-7.2, HALL_Y, -2), new THREE.Vector3(5.0, HALL_Y, -4.7)];

  return {
    walls: kit.walls,
    crosses: kit.crosses,
    sockets: kit.sockets,
    fixtures: [],
    ...van,
    onStairs: (p) => p.z > stairZone.minZ - 0.5 && p.z < stairZone.maxZ + 0.5 && Math.abs(p.x) < 1.6 && p.y > 0.2 && p.y < HALL_Y - 0.1,
    spawn: new THREE.Vector3(0, 1.0, 13.2),
    ...galya,
    galyaPos: new THREE.Vector3(-6.1, HALL_Y, 3.6),
    nephewHome: new THREE.Vector3(1.8, HALL_Y, 3.2),
    waiterRoute,
    waiterPath: waiterRoute.slice(1),
    tables: tables.map(([x, z, r]) => ({ x, z, r })),
    tableTops,
    stageFront: new THREE.Vector3(-1, HALL_Y, -5.5),
  };
}

// Стол Гали: термос, стакан, булочка на тарелке.
export function galyaTable(G, kit, x, y, z, rotY = 0) {
  const { scene } = G;
  const t = kit.solid(1.5, 0.8, 0.75, x, y + 0.4, z, 0xffffff, { line: 0.02, rotY });
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
  const thermos = part(new THREE.CylinderGeometry(0.1, 0.1, 0.38, 14), 0xc94b3c, { line: 0.015 });
  thermos.position.set(-0.45, 0.99, 0.05); g.add(thermos);
  const cup = part(new THREE.CylinderGeometry(0.06, 0.05, 0.13, 12), C.coffee, { line: 0.01 });
  cup.position.set(0.05, 0.865, -0.1); g.add(cup);
  const cupLid = part(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 12), 0xffffff, { line: 0.006, shadow: false });
  cupLid.position.set(0, 0.075, 0); cup.add(cupLid);
  const plate = part(new THREE.CylinderGeometry(0.16, 0.14, 0.02, 16), 0xffffff, { line: 0.008 });
  plate.position.set(0.4, 0.81, -0.05); g.add(plate);
  const bun = part(new THREE.SphereGeometry(0.11, 16, 10), C.bun, { line: 0.012 });
  bun.scale.set(1.2, 0.7, 1); bun.position.set(0.4, 0.87, -0.05); g.add(bun);
  void t;
  return { bunMesh: bun, cupMesh: cup, galyaTable: new THREE.Vector3(x, y, z) };
}
