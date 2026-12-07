import * as THREE from 'three';
import { L } from './lines.js';
import { sfx } from './audio.js';
import { evalSound } from './chain.js';
import { Item } from './items.js';
import { makeGuest } from './npc.js';
import { HALL_Y } from './level.js';
import { BaseDirector, flat } from './director-base.js';

const SETUP_SECONDS = 420;

// Смена «Тост на втором».
export class Director extends BaseDirector {
  constructor(G) {
    super(G, L, { setupSeconds: SETUP_SECONDS });
    this.clientLines = L.nephew;
    this.clientDative = 'племяннику';
    this.nephewWaiting = false;
    this.nephewState = 'idle';
    this.nephewT = 3;
    this.helpCooldown = 0;
    this.asked = false;
    this.sittingSeen = false;
  }

  get client() { return this.G.npcs.nephew; }
  evalSound() { return evalSound(this.G); }

  // ---------------- племянник ----------------
  tick(dt) {
    const G = this.G;
    const n = G.npcs.nephew;
    const p = G.player;
    const pf = p.feet;
    const inHall = pf.y > HALL_Y - 0.5;
    this.helpCooldown -= dt;

    if (this.nephewState === 'idle') {
      this.nephewT -= dt;
      if (this.nephewT <= 0 && !n.path.length) {
        this.nephewT = 5 + Math.random() * 5;
        const h = G.level.nephewHome;
        n.goTo([new THREE.Vector3(h.x + (Math.random() - 0.5) * 4, HALL_Y, h.z - Math.random() * 2.5)]);
      }
      if (!this.asked && G.phase === 'setup' && G.setupLeft < SETUP_SECONDS - 100 && inHall) {
        this.nephewState = 'approach';
      } else if (G.pulse >= 70 && this.helpCooldown <= 0) {
        const s = G.level.sockets.find((x) => x.powered);
        const j = s.jacks[0];
        if (j.cable && j.cable.b) {
          this.nephewState = 'help';
          this.helpCooldown = 45;
          n.say(L.nephew.help, 4);
          n.goTo([new THREE.Vector3(6.6, HALL_Y, -8.4)], () => {
            if (j.cable && j.cable.b) {
              j.cable.unplug(j);
              sfx.yank();
              G.ui.toast('Племянник выдернул катушку из розетки!');
              this.natasha('nephewHelp');
              G.onChainChanged();
            }
            n.wait = 4;
            n.goTo([G.level.nephewHome], () => { this.nephewState = 'idle'; });
          });
        }
      }
      if (p.sitting && inHall && G.phase === 'setup') {
        G.addPulse(0.8 * dt);
        if (!this.sittingSeen) { this.sittingSeen = true; n.say(L.nephew.sitting, 4); this.natasha('sit'); }
      }
    }

    if (this.nephewState === 'approach') {
      const d = flat(pf, n.pos);
      if (d > 1.6) {
        if (!n.path.length || this.nephewT <= 0) {
          this.nephewT = 0.5;
          n.goTo([new THREE.Vector3(pf.x, HALL_Y, pf.z)]);
        }
        this.nephewT -= dt;
        if (!inHall) n.path.length = 0;
      } else {
        n.path.length = 0;
        n.lookAt(pf);
        this.nephewWaiting = true;
        this.nephewState = 'waiting';
        if (!G.ui.dialogOpen && !p.trailing) this.talkNephew();
        else n.say('Можно вас на секунду?', 3);
      }
    }
  }

  talkNephew() {
    const G = this.G;
    const n = G.npcs.nephew;
    this.nephewWaiting = false;
    this.asked = true;
    n.say(L.nephew.ask, 5);
    G.ui.dialog('Племянник именинника', L.nephew.ask, [
      {
        text: 'Сделаю. Три минуты — будет второй ручной.',
        fn: () => {
          G.flags.mic2Task = true;
          G.flags.mic2Deadline = G.time + 180;
          G.addPulse(-5);
          n.say(L.nephew.thanks, 3);
          this.later(1.5, () => this.natasha('mic2'));
          this.nephewBack();
        },
      },
      {
        text: 'В райдере нет. Доплата и пятнадцать минут — Шеф подтвердит.',
        fn: () => { G.addPulse(5); n.say(L.nephew.meh, 3); this.nephewBack(); },
      },
      {
        text: 'Мне базу спросить.',
        fn: () => {
          n.say('Ну спросите…', 2.5);
          this.later(4, () => { this.natasha('base'); n.say(L.nephew.meh, 3); G.addPulse(8); });
          this.nephewBack();
        },
      },
    ]);
  }

  nephewBack() {
    const n = this.G.npcs.nephew;
    n.goTo([this.G.level.nephewHome], () => { this.nephewState = 'idle'; });
    this.nephewState = 'walking';
  }

  takeGlovebox() {
    const G = this.G;
    const p = G.player;
    if (p.hands.length > 1 || p.hasHeavy() || p.trailing) { sfx.bounce(); G.ui.toast('Освободи руки'); return; }
    G.flags.gloveTaken = true;
    const f = p.feet;
    const mic = new Item(G, 'spareMic', f);
    const cab = new Item(G, 'black', f);
    cab.name = 'Чёрный кабель (из бардачка)';
    G.items.push(mic, cab);
    mic.state = cab.state = 'held';
    p.hands.push(mic, cab);
    sfx.pick();
    G.ui.toast('Запасной ручной и хвост');
  }

  interactions(f, cands) {
    const G = this.G;
    const neph = G.npcs.nephew;
    if (this.nephewWaiting) {
      const dn = flat(neph.pos, f);
      if (dn < 2.2) cands.push({ d: dn - 0.5, text: '[E] Племянник что-то хочет', tap: () => this.talkNephew() });
    }
    const gb = G.level.glovebox;
    if (G.flags.mic2Task && !G.flags.gloveTaken) {
      const d = flat(gb, f);
      if (d < 1.8) cands.push({ d: d - 0.3, text: '[E] Бардачок газели', tap: () => this.takeGlovebox() });
    }
  }

  // ---------------- мероприятие ----------------
  onEventStart() {
    const G = this.G;
    let i = 0;
    for (const t of G.level.tables.slice(0, 5)) {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.6;
        const pos = new THREE.Vector3(t.x + Math.cos(a) * (t.r + 0.35), HALL_Y, t.z + Math.sin(a) * (t.r + 0.35));
        const g = makeGuest(G, pos, i++);
        g.lookAt(new THREE.Vector3(t.x, HALL_Y, t.z));
        this.guests.push(g);
      }
    }
    G.npcs.nephew.goTo([G.level.nephewHome], () => { this.nephewState = 'idle'; });
  }

  commands() {
    const G = this.G;
    const live = () => G.sound.state === 'live';
    const atMixer = () => { const m = this.mixer(); return m && m.state === 'ground' ? m.pos : null; };
    return [
      { text: 'Тост! Дядя Вова берёт микрофон', hint: 'нужен звук в live 5 секунд', time: 35, need: live, hold: 5 },
      { text: '«Погромче!» — последний ряд не слышит', hint: 'у пульта: фейдер', time: 30, action: { text: 'Фейдер вверх', at: atMixer, fn: () => {} }, say: L.nephew.loud },
      ...(G.flags.mic2Task ? [{
        text: 'Второй тост — от стола', hint: 'запасной ручной в пульте', time: 45, hold: 3, say: L.nephew.toast2,
        need: () => G.sound.spareOn && (G.sound.state === 'live' || G.sound.state === 'howl'),
        onDone: (ok) => { if (ok) G.addPulse(G.time <= G.flags.mic2Deadline ? -15 : -5); },
      }] : []),
      {
        text: 'Торт! Все поют — выключи микрофон', hint: 'у пульта, пока не завыло', time: 14, say: L.nephew.cake, cake: true,
        action: { text: 'Выключить микрофон', at: atMixer, fn: () => { G.mixerMuted = true; } },
        onDone: (ok) => { if (!ok) G.mixerMuted = true; },
      },
      { text: 'Микрофон обратно — тост за маму', hint: 'у пульта', time: 25, action: { text: 'Включить микрофон', at: atMixer, fn: () => { G.mixerMuted = false; } } },
      { text: 'Финальный тост', hint: 'держи live до конца', time: 35, need: live, hold: 6, final: true },
    ];
  }

  actResult(missing) {
    const G = this.G;
    const m = this.commonMarks(missing);
    const coilOk = G.stats.knots === 0;
    const marks = [m.complect, m.start, m.alive, m.pulse,
      { name: 'Смотка', ok: coilOk, line: coilOk ? L.lesha.coil[0] : `${L.lesha.coil[1]} Узлов: ${G.stats.knots}` }];
    let money = 8000;
    const rows = ['База: 8 000'];
    if (G.pulseMax <= 40) { money += 1500; rows.push('Премия за спокойного заказчика: +1 500'); }
    const stickers = [];
    if (G.flags.mic2Task && G.flags.gloveTaken) stickers.push('БАРДАЧОК');
    return { marks, money, rows, stickers };
  }
}
