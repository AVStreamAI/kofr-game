import * as THREE from 'three';
import { C, part } from './toon.js';
import { makeKit, buildVan, signPlane, galyaTable, textTexture } from './level.js';

// БЦ «Речной». Лобби на земле, зал «Волга» на третьем (пол y = 6).
// Лестница — три пролёта по 8 ступеней в колодце x ∈ [-7, -3]. Улица в +Z.
export const F3 = 6;
const LH = 5.7; // высота лобби
const H3 = 2.6; // высота стен третьего

export function buildLevel3(G) {
  const { scene } = G;
  const kit = makeKit(G);
  const { box, cross, socket, cylinderCollider } = kit;
  const W = { wall: true };

  // ---------- улица ----------
  box(-24, 24, -0.2, 0, -20, 32, C.floorStreet, { line: 0 });
  box(-3.35, -3.05, 0, 0.15, 12, 26, 0x6f7176, { collide: false });
  const red = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 9), new THREE.MeshBasicMaterial({ color: 0xc94b3c, transparent: true, opacity: 0.25 }));
  red.rotation.x = -Math.PI / 2; red.position.set(0, 0.005, 19.5); scene.add(red);
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshBasicMaterial({ color: 0xd9d4c7 }));
  tile.rotation.x = -Math.PI / 2; tile.position.set(0, 0.004, 5); scene.add(tile);

  // ---------- корпус: фасад и наружные стены лобби ----------
  box(-8, -1.2, 0, LH, 9.875, 10.125, C.wallOuter, W);
  box(1.2, 8, 0, LH, 9.875, 10.125, C.wallOuter, W);
  box(-1.2, 1.2, 2.6, LH, 9.875, 10.125, C.wallOuter, W);
  const bc = signPlane('БЦ «РЕЧНОЙ»', 2.8, 0.6, { w: 768, h: 160, bg: '#2f3a4a', fg: '#ffffff', font: 'bold 80px Trebuchet MS, sans-serif' });
  bc.position.set(0, 3.2, 10.14); scene.add(bc);
  box(-8.25, -8, 0, LH, -16, 10, C.wallOuter, W);
  box(8, 8.25, 0, LH, -16, 10, C.wallOuter, W);
  box(-8, 8, 0, LH, -16.25, -16, C.wallOuter, W);
  box(-3, 8, 0, LH, -0.25, 0, 0xe6e1d6, W); // северная стена лобби, в ней лифты

  // ---------- лифты ----------
  const steel = 0xaab2bb;
  for (const [x, label] of [[2, 'ГОСТЕВОЙ'], [5.5, 'ГРУЗОВОЙ']]) {
    for (const s of [-1, 1]) {
      const d = part(new THREE.BoxGeometry(0.58, 2.2, 0.05), steel, { line: 0.012 });
      d.position.set(x + s * 0.3, 1.1, 0.03); scene.add(d);
    }
    const lb = signPlane(label, 1.2, 0.3, { w: 384, h: 96, bg: '#ffffff', font: 'bold 56px Trebuchet MS, sans-serif' });
    lb.position.set(x, 2.5, 0.04); scene.add(lb);
  }
  const broken = signPlane('НЕ РАБОТАЕТ', 1.1, 0.32, { w: 384, h: 112, bg: '#e85d4a', fg: '#ffffff', font: 'bold 56px Trebuchet MS, sans-serif' });
  broken.position.set(5.5, 1.5, 0.07); broken.rotation.z = 0.08; scene.add(broken);
  for (const s of [-1, 1]) {
    const d = part(new THREE.BoxGeometry(0.58, 2.2, 0.05), steel, { line: 0.012 });
    d.position.set(2 + s * 0.3, F3 + 1.1, -2.43); scene.add(d);
  }

  // ---------- охрана и турникет ----------
  box(-8, -1, 0, 1.0, 5.95, 6.05, 0x8a9098, { line: 0.01 });
  box(1, 8, 0, 1.0, 5.95, 6.05, 0x8a9098, { line: 0.01 });
  const gate = box(-1, 1, 0, 1.2, 5.9, 6.1, 0xe85d4a, { line: 0.01 });
  gate.scale.y = 0.15; gate.position.y = 0.9;
  box(2.2, 3.8, 0, 1.1, 7.0, 8.0, 0x5b6470, { line: 0.02 });
  const glass = part(new THREE.BoxGeometry(1.6, 0.6, 0.05), 0x9fd3ff, { line: 0.01 });
  glass.position.set(3, 1.4, 7.0); scene.add(glass);
  const oh = signPlane('ОХРАНА', 1.0, 0.28, { w: 384, h: 104, bg: '#ffffff', font: 'bold 60px Trebuchet MS, sans-serif' });
  oh.position.set(3, 1.85, 6.96); oh.rotation.y = Math.PI; scene.add(oh);
  // ресепшен с караоке-колонкой — на случай позора
  box(-6.5, -4, 0, 1.05, 7.4, 8.1, 0xf0ead8, { line: 0.02 });
  const karaoke = part(new THREE.BoxGeometry(0.3, 0.45, 0.3), 0xd94f9c, { line: 0.012 });
  karaoke.position.set(-4.6, 1.28, 7.75); scene.add(karaoke);
  // окно «Корпус Б» и координатор у него
  const win = part(new THREE.BoxGeometry(0.05, 1.4, 1.8), 0x9fd3ff, { line: 0.01 });
  win.position.set(7.97, 1.7, 3.2); scene.add(win);
  const kb = signPlane('КОРПУС Б →', 1.3, 0.3, { w: 448, h: 104, bg: '#ffffff', font: 'bold 56px Trebuchet MS, sans-serif' });
  kb.position.set(7.95, 2.7, 3.2); kb.rotation.y = -Math.PI / 2; scene.add(kb);
  const pot = part(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 14), 0xa0522d, { line: 0.02 });
  pot.position.set(-7.3, 0.25, 0.8); scene.add(pot);
  cylinderCollider(0.3, 0.5, -7.3, 0.25, 0.8);
  for (let i = 0; i < 7; i++) {
    const leaf = part(new THREE.SphereGeometry(0.3, 10, 8), i % 2 ? 0x3f8f3a : 0x4fa846, { line: 0.015 });
    const a = i * 2.3;
    leaf.scale.set(1, 0.6, 0.55);
    leaf.position.set(-7.3 + Math.cos(a) * 0.3, 0.7 + (i % 3) * 0.3, 0.8 + Math.sin(a) * 0.3);
    leaf.rotation.set(0.3, a, 0.5); scene.add(leaf);
  }

  // ---------- лестничный колодец ----------
  const SH = 0.25, SD = 0.3;
  for (let i = 0; i < 8; i++) {
    const c = i % 2 ? C.stair : 0xa8957c;
    box(-5, -3, 0, (i + 1) * SH, -(i + 1) * SD, -i * SD, c, { line: 0.012 }); // пролёт 1
    box(-7, -5, 2, 2 + (i + 1) * SH, -2.4 + i * SD, -2.4 + (i + 1) * SD, c, { line: 0.012 }); // пролёт 2
    const top = F3 - 2 + (i + 1) * SH;
    box(-5, -3, top - 0.5, top, -(i + 1) * SD, -i * SD, c, { line: 0.012 }); // пролёт 3
  }
  box(-7, -3, 0, 2, -4.4, -2.4, 0xa8957c, { line: 0.012 }); // площадка 1
  box(-7, -5, 0, 2, -2.4, 0, 0x8f7f6a, { line: 0.012 }); // под вторым пролётом
  box(-7, -3, 3.7, 4, 0, 2, 0xa8957c, { line: 0.012 }); // площадка 2 — короче тубуса
  box(-5.04, -4.96, 2, 7.2, -2.4, 0, 0x55606b, { line: 0.006 }); // перила между пролётами
  box(-7, -5, F3, F3 + 1.05, -2.45, -2.35, 0x55606b, { line: 0.006 });
  box(-7, -3, 4, 8.6, 2, 2.25, C.wallHall, W);
  // западная стена колодца с дверью чулана на второй площадке
  box(-7.25, -7, 0, 8.6, -4.4, 0.3, C.wallHall, W);
  box(-7.25, -7, 0, 8.6, 1.7, 2, C.wallHall, W);
  box(-7.25, -7, 0, 4, 0.3, 1.7, C.wallHall, W);
  box(-7.25, -7, 6.2, 8.6, 0.3, 1.7, C.wallHall, W);
  const chulanDoor = box(-7.05, -6.97, 4, 6.2, 0.3, 1.7, 0x8a6a4a, { line: 0.015 });
  const ch = signPlane('ЧУЛАН', 0.8, 0.24, { w: 320, h: 96, bg: '#ffffff', font: 'bold 56px Trebuchet MS, sans-serif' });
  ch.position.set(0.05, 0.6, 0); ch.rotation.y = Math.PI / 2; chulanDoor.add(ch);
  box(-7.9, -7.25, 4, 6.4, 0.3, 1.7, 0x6f655a, { collide: false }); // швабры там
  // восточная стена колодца
  box(-3, -2.75, 0, 8.6, -2.4, 0, C.wallHall, W);
  box(-3, -2.75, 3.7, 8.6, 0, 2, C.wallHall, W);
  box(-3, -2.75, 0, F3, -4.4, -2.4, C.wallHall, W);
  box(-3, -2.75, F3, F3 + H3, -4.4, -4.2, C.wallHall, W);
  box(-3, -2.75, F3, F3 + H3, -2.6, -2.4, C.wallHall, W);
  box(-7, -3, 0, F3 + H3, -4.65, -4.4, C.wallHall, W);
  // тубус не проходит на третий пролёт, пока закрыт чулан
  const tubeBlock = box(-5, -3, 4, 6.6, -0.12, 0.05, 0xffffff, { line: 0, shadow: false });
  tubeBlock.visible = false;
  tubeBlock.userData.collider.setEnabled(false);

  // ---------- третий этаж ----------
  box(-8, 8, F3 - 0.3, F3, -16, -2.4, C.floorHall, { line: 0.02 });
  const y3 = F3;
  // щиток на площадке третьего
  const shield = part(new THREE.BoxGeometry(0.2, 0.6, 0.5), 0x7a8088, { line: 0.015 });
  shield.position.set(-6.9, y3 + 1.1, -3.4); scene.add(shield);
  const sh = signPlane('ЩИТ', 0.4, 0.16, { w: 256, h: 96, bg: '#f2c14e', font: 'bold 64px Trebuchet MS, sans-serif' });
  sh.position.set(0.105, 0.15, 0); sh.rotation.y = Math.PI / 2; shield.add(sh);
  // коридор
  box(-3, 8, y3, y3 + H3, -2.4, -2.15, C.wallHall, W);
  box(7.75, 8, y3, y3 + H3, -5, -2.4, C.wallHall, W);
  const srv = part(new THREE.BoxGeometry(0.05, 2.1, 1.0), 0xb89a74, { line: 0.012 });
  srv.position.set(7.72, y3 + 1.05, -3.7); scene.add(srv);
  box(-8, -1, y3, y3 + H3, -5.25, -5, C.wallHall, W);
  box(1, 8, y3, y3 + H3, -5.25, -5, C.wallHall, W);
  const volga = signPlane('ЗАЛ «ВОЛГА»', 1.6, 0.35, { w: 512, h: 112, bg: '#2f3a4a', fg: '#fff', font: 'bold 60px Trebuchet MS, sans-serif' });
  volga.position.set(0, y3 + 2.3, -4.99); scene.add(volga);
  const kofrNest = signPlane('КОФРЫ ТУТ', 0.9, 0.22, { w: 320, h: 80, bg: '#f2c14e', font: 'bold 44px Trebuchet MS, sans-serif' });
  kofrNest.position.set(-1.9, y3 + 0.01, -3.7); kofrNest.rotation.x = -Math.PI / 2; scene.add(kofrNest);

  // зал «Волга»
  box(-8.25, -8, y3, y3 + H3, -16, -5, C.wallHall, W);
  box(-8, 8, y3, y3 + H3, -16.25, -16, C.wallHall, W);
  box(4.5, 4.75, y3, y3 + H3, -16, -8.8, C.wallHall, W);
  box(4.5, 4.75, y3, y3 + H3, -7.6, -5, C.wallHall, W);
  const banner = signPlane('ФОРУМ «ВОЛГА» · 2026', 5.2, 0.5, { w: 1024, h: 100, bg: '#2f3a4a', fg: '#f2c14e', font: 'bold 64px Trebuchet MS, sans-serif' });
  banner.position.set(-1.75, y3 + 2.3, -15.86); scene.add(banner);
  const stage = part(new THREE.BoxGeometry(12, 0.03, 3.2), 0x3a4a6a, { line: 0.01, shadow: false });
  stage.position.set(-1.75, y3 + 0.015, -14.3); scene.add(stage);
  // гримёрка за восточной дверью
  box(4.75, 8, y3, y3 + H3, -11.25, -11, C.wallHall, W);
  box(7.75, 8, y3, y3 + H3, -11, -5, C.wallHall, W);
  const grm = signPlane('ГРИМЁРКА', 1.1, 0.28, { w: 384, h: 96, bg: '#ffffff', font: 'bold 56px Trebuchet MS, sans-serif' });
  grm.position.set(4.48, y3 + 2.3, -8.2); grm.rotation.y = -Math.PI / 2; scene.add(grm);
  box(6.7, 7.7, y3, y3 + 0.75, -10.8, -10.0, 0xffffff, { line: 0.02 });
  const kettle = new THREE.Group();
  const kb2 = part(new THREE.CylinderGeometry(0.1, 0.12, 0.22, 14), 0xeeeeee, { line: 0.012 });
  kb2.position.y = 0.11; kettle.add(kb2);
  const spout = part(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 8), 0xeeeeee, { line: 0.006 });
  spout.position.set(0.12, 0.14, 0); spout.rotation.z = -0.9; kettle.add(spout);
  const kLamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333 }));
  kLamp.position.set(0, 0.06, 0.11); kettle.add(kLamp);
  const steam = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.06 + i * 0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
    s.position.set(0.18 + i * 0.04, 0.3 + i * 0.12, 0); steam.add(s);
  }
  steam.visible = false; kettle.add(steam);
  kettle.position.set(7.2, y3 + 0.75, -10.4); scene.add(kettle);
  const mirror = part(new THREE.BoxGeometry(0.04, 0.8, 1.2), 0xcfe8ff, { line: 0.01 });
  mirror.position.set(7.72, y3 + 1.5, -7); scene.add(mirror);

  // ряды стульев с проходом посередине
  const chairs = [];
  const rowZ = [-11.6, -10.4, -9.2, -8.0];
  for (const z of rowZ) {
    for (const [x0, x1] of [[-7.2, -2.6], [-0.9, 3.6]]) {
      box(x0, x1, y3, y3 + 0.45, z - 0.22, z + 0.22, 0x8d1f2c, { line: 0, shadow: false });
      for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.6) {
        const back = part(new THREE.BoxGeometry(0.46, 0.5, 0.06), 0x8d1f2c, { line: 0.01, shadow: false });
        back.position.set(x, y3 + 0.7, z + 0.2); scene.add(back);
        chairs.push(new THREE.Vector3(x, y3, z));
      }
    }
  }
  // трибуна с ноутбуком Кирилла
  box(-7.4, -6.6, y3, y3 + 1.1, -14.1, -13.6, 0x2f3a4a, { line: 0.02 });
  const laptop = new THREE.Group();
  const lbase = part(new THREE.BoxGeometry(0.34, 0.02, 0.24), 0xc9ced6, { line: 0.006 });
  lbase.position.y = 0.01; laptop.add(lbase);
  const lscr = part(new THREE.BoxGeometry(0.34, 0.22, 0.012), 0xc9ced6, { line: 0.006 });
  lscr.position.set(0, 0.12, -0.12); lscr.rotation.x = -0.25; laptop.add(lscr);
  const lglow = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), new THREE.MeshBasicMaterial({ color: 0x9fd3ff }));
  lglow.position.set(0, 0.12, -0.112); lglow.rotation.x = -0.25; laptop.add(lglow);
  const dongle = part(new THREE.BoxGeometry(0.05, 0.015, 0.03), 0x222222, { line: 0.004 });
  dongle.position.set(0.19, 0.01, 0.02); dongle.visible = false; laptop.add(dongle);
  laptop.position.set(-7.0, y3 + 1.1, -13.85); laptop.rotation.y = Math.PI / 2 + 0.3; scene.add(laptop);
  const laptopFix = { kind: 'laptop', mesh: laptop, dongle, jacks: [] };
  laptopFix.jacks.push({ id: 'out', label: 'ноутбук Кирилла', family: 'usbc', local: new THREE.Vector3(0.18, 0.01, 0.02), owner: laptopFix, cable: null });

  // экран: рама прячется, пока тубус не раскрыт
  const screenG = new THREE.Group();
  const frame = part(new THREE.BoxGeometry(4.4, 2.6, 0.06), 0x222222, { line: 0.015 });
  frame.position.y = 1.9; screenG.add(frame);
  const slideMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const slide = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), slideMat);
  slide.position.set(0, 1.9, 0.035); screenG.add(slide);
  for (const s of [-1, 1]) {
    const leg = part(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6), 0x222222, { line: 0.005 });
    leg.position.set(s * 2.0, 0.5, 0); screenG.add(leg);
  }
  screenG.position.set(-1.75, y3, -15.7);
  screenG.visible = false; scene.add(screenG);
  const slides = {
    blank: textTexture('', { w: 512, h: 288, bg: '#f4f4f4', border: false }),
    ok: textTexture('ИТОГИ КВАРТАЛА\nслайд 3 из 48', { w: 512, h: 288, bg: '#ffffff', fg: '#2f3a4a', border: false, font: 'bold 44px Trebuchet MS, sans-serif' }),
    wrong: textTexture('Отпуск_Анапа_2019\n(копия) (2).pptx', { w: 512, h: 288, bg: '#ffe9a8', fg: '#7a4a10', border: false, font: 'bold 38px Trebuchet MS, sans-serif' }),
    logo: textTexture('«РЕЧНОЙ»\nспасибо!', { w: 512, h: 288, bg: '#2f3a4a', fg: '#f2c14e', border: false, font: '900 60px Arial Black, sans-serif' }),
  };
  let slideKind = 'ok';
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.06, 1, 14, 1, true), beamMat);
  beam.visible = false; scene.add(beam);

  // воши на краю сцены — только если договорились с Кириллом
  const pars = new THREE.Group();
  for (const [x, col] of [[-6.6, 0xff4f9a], [3.2, 0x4fb0ff]]) {
    const can = part(new THREE.CylinderGeometry(0.12, 0.15, 0.26, 12), 0x1f1f24, { line: 0.01 });
    can.position.set(x, y3 + 0.2, -14.9); can.rotation.x = -0.7; pars.add(can);
    const wash = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false }));
    wash.position.set(x + (x < 0 ? 1.2 : -1.2), y3 + 1.6, -15.95); pars.add(wash);
  }
  pars.visible = false; scene.add(pars);

  // столики: проектор в проходе, пульт у двери гримёрки, кофе у Гали
  box(-2.15, -1.35, y3, y3 + 0.72, -7.1, -6.5, 0x5b5b66, { line: 0.02 });
  box(2.1, 3.1, y3, y3 + 0.7, -6.65, -5.95, 0x5b5b66, { line: 0.02 });
  const galya = galyaTable(G, kit, 5.2, y3, -2.82, Math.PI);

  // ---------- метки ----------
  cross('speaker', -5.5, -13.4, C.speakon, 0, 'метка левой колонки', y3);
  cross('speaker', 2.0, -13.4, C.speakon, 0, 'метка правой колонки', y3);
  cross('screen', -1.75, -15.15, 0xffffff, Math.PI / 2, 'метка экрана', y3);
  cross('projector', -1.75, -6.8, C.video, Math.PI, 'метка проектора', y3 + 0.72);
  cross('mixer', 2.6, -6.3, C.power, Math.PI, 'место пульта', y3 + 0.7);
  cross('radio', 3.6, -6.3, 0xffffff, Math.PI, 'место радиокейса', y3);
  const lightsCross = cross('lights', 3.4, -14.6, 0xff4f9a, 0, 'метка вошей', y3);
  lightsCross.mesh.visible = false;
  const hallCrossMeshes = kit.crosses.map((c) => c.mesh);

  // ---------- розетки ----------
  const chrome = { plate: 0xdfe4ea };
  socket(-7.98, y3 + 0.35, -12, Math.PI / 2, false, 'розетка у трибуны', chrome);
  socket(4.48, y3 + 0.35, -6.2, -Math.PI / 2, false, 'розетка у пульта', chrome);
  socket(-6.98, y3 + 0.4, -3.4, Math.PI / 2, true, 'щиток у лестницы', { slots: 2 });
  const grimSocket = socket(7.73, y3 + 0.35, -9.6, -Math.PI / 2, true, 'розетка в гримёрке');

  const van = buildVan(G);

  // ---------- гафа, оставленная на полу ----------
  const tapeLeft = [];
  const tapeGeo = new THREE.BoxGeometry(0.16, 0.012, 0.5);
  const tapeMat = new THREE.MeshBasicMaterial({ color: C.gaffer });
  const nearest = (f, r = 1.0) => {
    let best = null, bd = r;
    for (const m of tapeLeft) {
      const d = Math.hypot(m.position.x - f.x, m.position.z - f.z);
      if (d < bd && Math.abs(m.position.y - f.y) < 0.6) { bd = d; best = m; }
    }
    return best ? { m: best, d: bd } : null;
  };

  const waiterRoute = [
    new THREE.Vector3(7.4, y3, -4.3), new THREE.Vector3(0.3, y3, -4.3),
    new THREE.Vector3(0.3, y3, -6.0), new THREE.Vector3(-4.2, y3, -6.3),
  ];

  const level = {
    walls: kit.walls,
    crosses: kit.crosses,
    sockets: kit.sockets,
    fixtures: [laptopFix],
    laptop: laptopFix,
    grimSocket,
    kettle: { pos: new THREE.Vector3(7.2, y3, -10.4), steam, lamp: kLamp },
    chulanDoor,
    tubeBlock,
    gate,
    chairs,
    lightsCross,
    hallCrossMeshes,
    ...van,
    ...galya,
    spawn: new THREE.Vector3(0, 1.0, 12.4),
    galyaPos: new THREE.Vector3(5.2, y3, -3.5),
    waiterRoute,
    waiterPath: waiterRoute.slice(1),
    lectern: new THREE.Vector3(-7.0, y3, -13.85),
    lecternFront: new THREE.Vector3(-6.3, y3, -13.3),
    kirillHome: new THREE.Vector3(-1.75, y3, -12.6),
    guardPos: new THREE.Vector3(2.6, 0, 6.6),
    gatePos: new THREE.Vector3(0, 0, 6.3),
    coordPos: new THREE.Vector3(7.2, 0, 3.2),
    liftDown: new THREE.Vector3(2, 0, 0.9),
    liftUp: new THREE.Vector3(2, y3, -3.3),
    cargoLift: new THREE.Vector3(5.5, 0, 0.9),
    chulanPos: new THREE.Vector3(-6.4, 4, 1.0),
    landing2: { minX: -7, maxX: -3, minZ: -0.2, maxZ: 2, y: 4 },
    hall: (p) => p.y > F3 - 0.5 && p.z < -5 && p.x < 4.5,
    grim: (p) => p.y > F3 - 0.5 && p.z < -5 && p.z > -11 && p.x > 4.5,
    onStairs: (p) => p.x > -7.2 && p.x < -2.8 && p.z > -4.6 && p.z < 2.2 && p.y > 0.2 && p.y < F3 - 0.2,
    // всё выше среза не рисуется: из лобби видно лобби, а не крышу третьего
    clipFor: (y) => (y < 1.5 ? 3.6 : y < F3 - 0.4 ? y + 3.4 : Infinity),
    setSlide(kind) { slideKind = kind; slideMat.map = slides[kind]; slideMat.needsUpdate = true; },
    showVideo(on, projector) {
      slideMat.map = on ? slides[slideKind] : slides.blank;
      slideMat.needsUpdate = true;
      lglow.material.color.setHex(slideKind === 'wrong' ? 0xffe9a8 : 0x9fd3ff);
      beam.visible = !!(on && projector);
      if (beam.visible) {
        projector.mesh.updateMatrixWorld();
        const a = projector.mesh.localToWorld(new THREE.Vector3(0.1, 0.09, 0.2));
        const b = new THREE.Vector3(-1.75, y3 + 1.9, -15.65);
        const len = a.distanceTo(b);
        beam.position.copy(a).add(b).multiplyScalar(0.5);
        beam.scale.set(1, len, 1);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.clone().sub(a).normalize());
      }
    },
    onDeploy(item, on) {
      if (item.defId === 'tube') { screenG.visible = on; item.mesh.visible = !on; }
      if (item.defId === 'lightsCase') pars.visible = on;
    },
    leaveTape(pos, rotY) {
      const m = new THREE.Mesh(tapeGeo, tapeMat);
      m.position.copy(pos); m.rotation.y = rotY;
      scene.add(m);
      tapeLeft.push(m);
    },
    tapeNear: (f) => nearest(f),
    peelTape(f) {
      const n = nearest(f);
      if (!n) return false;
      scene.remove(n.m);
      tapeLeft.splice(tapeLeft.indexOf(n.m), 1);
      return true;
    },
    tapeCount: () => tapeLeft.length,
  };
  level.setSlide('ok');
  return level;
}
