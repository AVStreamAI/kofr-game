import * as THREE from 'three';
import { Item } from './items.js';
import { buildLevel } from './level.js';
import { buildLevel3 } from './level3.js';
import { Director } from './director.js';
import { Director3 } from './director3.js';
import { makeGalya, makeWaiter, makeNephew, makeKirill, makeGuard, makeCoord } from './npc.js';

const put = (G, rows) => {
  for (const [id, x, z, r = 0] of rows) G.items.push(new Item(G, id, new THREE.Vector3(x, 0, z), r));
};

export const SHIFTS = {
  tost: {
    id: 'tost',
    title: 'Тост на втором',
    next: 'floor3',
    setup: '7:00',
    intro: `
      <p><b>Заказ: «Днюха дяди Вовы».</b> Кафе «У тёти», второй этаж. День рождения.</p>
      <p>Райдер: колонка, пульт, стойка с микрофоном, катушка, синий кабель, два чёрных, гафа.</p>
      <p>Задача: занести, собрать, проверить «раз-раз», отработать, смотать и загрузить обратно.</p>
      <p class="muted">Цепь звука: живая розетка → катушка → пульт. Микрофон → MIC 1. MAIN OUT → синим → колонка. Колонка смотрит в зал.</p>`,
    build: buildLevel,
    Director,
    spawn(G) {
      put(G, [
        ['speaker', -0.85, 15.2], ['mixer', 0.55, 15.2],
        ['reel', -0.5, 16.1], ['blue', 0.35, 16.1], ['black', 1.05, 16.1],
        ['stand', -0.95, 17.0], ['black', 0.25, 17.0],
      ]);
      G.npcs.galya = makeGalya(G, G.level.galyaPos);
      G.npcs.waiter = makeWaiter(G, G.level.waiterRoute[0]);
      G.npcs.nephew = makeNephew(G, G.level.nephewHome);
    },
  },

  floor3: {
    id: 'floor3',
    title: 'Третий этаж',
    setup: '11:00',
    video: true,
    intro: `
      <p><b>Заказ: форум «Волга».</b> БЦ «Речной», третий этаж. Заказчик — Кирилл, координатор форума. Нервный.</p>
      <p>Райдер: две колонки, пульт, радиокейс на два ручных, проектор, тубус экрана, две катушки, два синих, два чёрных, жёлтый видеокабель, сумка с переходниками, кликер. Внизу ещё чемодан вошей — «не заказано, но я положил».</p>
      <p>Охрана в лобби. Списки организаторы подавали. Вас, как всегда, нет в списках.</p>
      <p>Грузовой лифт не работает. Гостевой везёт только лёгкое. Тяжёлое — три пролёта ногами.</p>
      <p class="muted">Звук: щиток → катушка → пульт. Радиокейс CH 1 → MIC 1. MAIN L и MAIN R → синими → колонки.<br>Видео: вторая катушка → второе гнездо щитка → проектор. Ноутбук → переходник → жёлтый → HDMI проектора. Экран из тубуса — на белую метку.</p>`,
    build: buildLevel3,
    Director: Director3,
    spawn(G) {
      put(G, [
        ['speaker', -0.8, 15.0], ['speaker', 0.8, 15.0],
        ['mixer4', -0.7, 15.9], ['radioKit', 0.65, 15.9],
        ['projector', -0.95, 16.75], ['reel', 0.05, 16.75], ['reel', 0.95, 16.75],
        ['blue', -1.05, 17.35], ['blue', -0.35, 17.35], ['black', 0.35, 17.35], ['black', 1.05, 17.35],
        ['tube', 0, 13.7, Math.PI / 2],
        ['yellow', -2.3, 15.0], ['adapters', -2.3, 15.8], ['clicker', -2.3, 16.5],
        ['lightsCase', 2.4, 16.1],
      ]);
      const lv = G.level;
      G.npcs.galya = makeGalya(G, lv.galyaPos);
      G.npcs.waiter = makeWaiter(G, lv.waiterRoute[0]);
      G.npcs.kirill = makeKirill(G, lv.kirillHome);
      G.npcs.guard = makeGuard(G, lv.guardPos);
      G.npcs.guard.heading = -Math.PI / 2 - 0.4;
      G.npcs.coord = makeCoord(G, lv.coordPos);
      G.npcs.coord.heading = -Math.PI / 2;
      G.npcs.galya.heading = 0;
    },
  },
};
