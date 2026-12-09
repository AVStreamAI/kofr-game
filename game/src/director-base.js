import * as THREE from 'three';
import { sfx } from './audio.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Общий ход смены: рация, официант, Галя, команды мероприятия, газель и акт.
// Смена-наследник задаёт реплики, цепи, команды и оценку.
export class BaseDirector {
  constructor(G, L, { setupSeconds }) {
    this.G = G;
    this.L = L;
    this.setupSeconds = setupSeconds;
    this.command = null;
    this.queue = [];
    this.gap = 0;
    this.hintAt = {};
    this.warnedCount = false;
    this.marks = { start: false, alive: false };
    this.guests = [];
    this.waiterLeg = 0;
    this.galyaGreeted = false;
    this.bun = true;
    this.coffee = false;
    this.tea = false;
    this.firstLive = false;
  }

  // ---------- что смена обязана задать ----------
  get client() { return null; }
  evalSound() { return { state: 'dead', why: 'noPower' }; }
  evalVideo() { return null; }
  commands() { return []; }
  startOk() { return this.G.sound.state === 'live' || this.G.sound.state === 'howl'; }
  onEventStart() {}
  onTeardown() {}
  tick() {}
  interactions() {}
  actResult() { return { marks: [], money: 0, rows: [], stickers: [] }; }

  mixer() { return this.G.items.find((i) => i.def.isMixer); }

  evalDepts() {
    const G = this.G;
    G.sound = this.evalSound();
    G.video = this.evalVideo();
  }

  natasha(key, cooldown = 0) {
    const now = this.G.time;
    if (cooldown && this.hintAt[key] && now - this.hintAt[key] < cooldown) return;
    this.hintAt[key] = now;
    sfx.radio();
    this.G.ui.radio('Шеф', this.L.natasha[key]);
  }

  later(sec, fn) {
    const t0 = this.G.time;
    (this.timers ||= []).push({ at: t0 + sec, fn });
  }

  start() {
    const G = this.G;
    G.phase = 'setup';
    G.setupLeft = this.setupSeconds;
    this.natasha('intro');
    this.later(6, () => this.startHint());
    this.waiterNext();
  }

  startHint() { this.natasha('crosses'); }

  // ---------------- официант: туда-обратно по маршруту ----------------
  waiterNext() {
    const w = this.G.npcs.waiter;
    const r = this.G.level.waiterRoute;
    const there = this.waiterLeg % 2 === 0;
    this.waiterLeg++;
    w.wait = 3 + Math.random() * 3;
    w.goTo(there ? r.slice(1) : r.slice(0, -1).reverse(), () => this.waiterNext());
  }

  waiterCheck() {
    const G = this.G;
    const w = G.npcs.waiter;
    if (!w.moving) return;
    for (const c of G.cables) {
      if (c.yankCooldown > 0 || !c.b) continue;
      if (c.isCrossingSegment(w.prevPos, w.pos)) {
        c.yankCooldown = 3;
        if (Math.random() < 0.65) {
          c.unplug(c.b);
          sfx.yank();
          w.say(this.L.waiter.oops);
          G.ui.toast('Официант зацепил кабель!');
          G.addPulse(G.phase === 'event' ? 12 : 3);
          this.natasha('loose', 15);
          G.onChainChanged();
        } else {
          w.say(this.L.waiter.line);
        }
      }
    }
  }

  gafferHint() {
    const G = this.G;
    if (this.hintAt.gaffer) return;
    for (const c of G.cables) {
      if (c.b && c.crossesPath(G.level.waiterPath)) {
        G.npcs.galya.say(this.L.galya.waiter, 5);
        G.ui.radio('Галя', this.L.galya.waiter, 'galya');
        this.later(2.5, () => this.natasha('gaffer'));
        this.hintAt.gaffer = G.time;
        return;
      }
    }
  }

  // ---------------- Галя ----------------
  talkGalya() {
    const G = this.G;
    const g = G.npcs.galya;
    const Lg = this.L.galya;
    const cl = this.client;
    const ch = [];
    if (this.bun) {
      ch.push({
        text: 'Кофе с булочкой',
        fn: () => {
          this.bun = false; this.coffee = true;
          G.level.bunMesh.visible = false;
          G.addBack(-40);
          G.stats.bunEaten = true;
          sfx.eat();
          G.ui.toast('Спина −40');
          if (G.phase === 'event') { G.addPulse(3); cl?.say('Они тут отдыхают…', 3); }
        },
      });
      ch.push({
        text: `Булочку — ${this.clientDative}. Пусть успокоится.`,
        fn: () => {
          this.bun = false;
          G.level.bunMesh.visible = false;
          G.addPulse(-30);
          G.stats.bunGiven = true;
          g.say(Lg.gave, 5);
          cl?.say(this.clientLines.bunTaken, 4);
          G.ui.toast('Пульс −30');
        },
      });
    } else if (!this.coffee) {
      ch.push({ text: 'Кофе без булочки', fn: () => { this.coffee = true; G.addBack(-15); sfx.eat(); G.ui.toast('Спина −15'); } });
    }
    if (!this.tea) {
      ch.push({
        text: 'Чай. И где тут живая розетка?',
        fn: () => {
          this.tea = true;
          G.addBack(-10);
          sfx.eat();
          g.say(Lg.socket, 6);
          G.ui.radio('Галя', Lg.socket, 'galya');
          G.flags.socketHint = true;
        },
      });
    }
    ch.push({ text: 'Потом, Галя. Работаю.', fn: () => {} });
    const text = !this.galyaGreeted ? Lg.hello : ch.length === 1 ? Lg.empty : this.bun ? 'Бери, пока официант не унёс.' : Lg.noBun;
    this.galyaGreeted = true;
    g.say(text, 3);
    G.ui.dialog('Галя', text, ch);
  }

  // Экран из тубуса, воши из чемодана: предмет стоит на метке и раскладывается.
  deploy(item, on) {
    const G = this.G;
    item.deployed = on;
    G.flags[item.def.deploy.flag] = on;
    G.level.onDeploy?.(item, on);
    on ? sfx.coil() : sfx.pick();
    G.ui.toast(on ? `${item.def.deploy.on}: готово` : `${item.def.deploy.off}: готово`);
    this.onDeployed?.(item, on);
    G.onChainChanged();
  }

  // ---------------- проверка «раз-раз» ----------------
  checkSound() {
    const G = this.G;
    this.evalDepts();
    const s = G.sound;
    G.soundShown = s.state;
    const ok = s.state === 'live';
    sfx.check(ok);
    if (s.state === 'howl') sfx.howl();
    G.ui.toast(ok ? '«Раз-раз» — live!' : s.state === 'howl' ? 'Завыло!' : s.state === 'quiet' ? '«Раз-раз»… тихо' : '«Раз-раз»… тишина');
    if (ok) {
      if (!this.firstLive) { this.firstLive = true; G.addPulse(-20); this.natasha('live'); }
    } else if (this.L.natasha[s.why]) this.natasha(s.why, 12);
  }

  // ---------------- мероприятие ----------------
  callGuests() {
    const G = this.G;
    if (G.phase !== 'setup') return;
    G.phase = 'event';
    G.eventT = 0;
    this.evalDepts();
    G.soundShown = G.sound.state;
    this.marks.start = this.startOk();
    G.flags.shameStart = G.sound.state === 'dead';
    this.natasha(G.sound.state === 'dead' ? 'startDead' : 'start');
    this.onEventStart();
    this.queue = this.commands();
    this.gap = 3;
  }

  finishCommand(ok) {
    const G = this.G;
    const c = this.command;
    if (!c) return;
    if (ok) { G.addPulse(-6); sfx.check(true); G.ui.toast('Есть!'); }
    else {
      G.addPulse(15);
      if (c.cake) { sfx.howl(); G.ui.toast('Завыло на торте!'); }
      else { sfx.check(false); G.ui.toast('Не успел'); }
    }
    if (c.final) this.marks.alive = ok;
    c.onDone?.(ok);
    this.command = null;
    this.gap = 4;
    G.ui.command(null);
    if (!this.queue.length) this.endEvent();
  }

  endEvent() {
    const G = this.G;
    G.phase = 'teardown';
    G.mixerMuted = false;
    for (const g of this.guests) g.remove();
    this.guests = [];
    this.onTeardown();
    this.later(1.5, () => this.natasha('teardown'));
  }

  eventUpdate(dt) {
    const G = this.G;
    G.eventT += dt;
    const st = G.sound.state;
    if (st === 'dead') G.addPulse(1.2 * dt);
    else if (st === 'quiet') G.addPulse(0.4 * dt);
    if (G.video && G.video.state !== 'live') G.addPulse(0.3 * dt);
    if (!this.command) {
      this.gap -= dt;
      if (this.gap <= 0 && this.queue.length) {
        const c = this.command = this.queue.shift();
        c.left = c.time;
        c.progress = 0;
        if (c.say) (c.sayBy?.() || this.client)?.say(c.say, 4);
        c.onStart?.();
        sfx.radio();
      }
      return;
    }
    const c = this.command;
    c.left -= dt;
    if (c.need && c.need()) c.progress += dt;
    if (c.need && c.progress >= c.hold) return this.finishCommand(true);
    if (c.left <= 0) return this.finishCommand(false);
    G.ui.command(c);
  }

  // Действие текущей команды у точки (пульт, ноутбук, фотограф…).
  commandInteraction(f, cands) {
    const c = this.command;
    if (!c || !c.action) return;
    const at = c.action.at();
    if (!at) return;
    const d = flat(at, f);
    if (d < (c.action.radius || 2) && Math.abs(at.y - f.y) < 1.5) {
      cands.push({ d: d - 1, text: `[E] ${c.action.text}`, tap: () => { sfx.pick(); if (c.action.fn() !== false) this.finishCommand(true); } });
    }
  }

  // ---------------- газель и акт ----------------
  closeVan() {
    const G = this.G;
    const missing = G.items.filter((i) => !(i.state === 'ground' && G.inVan(i.pos)));
    if (missing.length && !this.warnedCount) {
      this.warnedCount = true;
      this.natasha('countWrong');
      G.ui.toast(`Не в кузове: ${missing.length}. Ещё раз E — уехать так`, 3);
      return;
    }
    this.natasha('closeOk');
    this.finish(missing);
  }

  finish(missing) {
    const G = this.G;
    G.phase = 'act';
    const ml = this.L.lesha;
    const r = this.actResult(missing);
    const complect = missing.length === 0;
    let verdict, lesha;
    if (G.flags.shameStart) { verdict = 'ПОЗОР'; lesha = ml.shame; }
    else if (r.marks.every((m) => m.ok)) { verdict = 'ЧИСТО'; lesha = ml.clean; }
    else if (this.marks.start && complect) { verdict = 'СДАНО'; lesha = ml.ok; }
    else { verdict = 'ГРЯЗНО'; lesha = ml.dirty; }
    let money = r.money;
    const rows = [...r.rows];
    if (missing.length) { money -= missing.length * 1000; rows.push(`Вычет за забытое: −${missing.length * 1000}`); }
    if (verdict === 'ПОЗОР') { money = Math.round(money * 0.4); rows.push('Позор: ×0.4'); }
    if (G.stats.bunEaten) r.stickers.push('БУЛОЧКА');
    if (G.stats.bunGiven) r.stickers.push('ОТДАЛ');
    rows.push(`<b>Итого: ${money.toLocaleString('ru-RU')} ₽</b>`);
    if (r.stickers.length) rows.push('Стикеры: ' + r.stickers.join(' · '));
    sfx.coin();
    G.onShiftDone?.(verdict);
    G.ui.act({ marks: r.marks, verdict, money: rows.join('<br>'), lesha });
  }

  // Злость дошла до сотки: заказчик снимает смену, касса ноль.
  blow() {
    const G = this.G;
    if (G.phase === 'act' || G.phase === 'intro') return;
    G.phase = 'act';
    G.pulse = 100;
    G.ui.closeDialog();
    this.client?.say(this.clientLines?.blow, 4);
    sfx.howl();
    G.onShiftDone?.('ПРОВАЛ');
    G.ui.act({
      marks: [{ name: 'Злость', ok: false, line: 'Дошла до 100. Заказчик снял смену.' }],
      verdict: 'ПРОВАЛ',
      money: '<b>Итого: 0 ₽</b>',
      lesha: this.L.lesha.blow,
    });
  }

  commonMarks(missing) {
    const G = this.G;
    const ml = this.L.lesha;
    const complect = missing.length === 0;
    const pulseOk = G.pulseMax < 90;
    return {
      complect: { name: 'Комплект', ok: complect, line: complect ? ml.complect[0] : `${ml.complect[1]} Не хватает: ${missing.map((m) => m.name).join(', ')}` },
      start: { name: 'Старт', ok: this.marks.start, line: ml.start[this.marks.start ? 0 : 1] },
      alive: { name: 'Дожило', ok: this.marks.alive, line: ml.alive[this.marks.alive ? 0 : 1] },
      pulse: { name: 'Пульс', ok: pulseOk, line: `${ml.pulse[pulseOk ? 0 : 1]} (макс. ${Math.round(G.pulseMax)})` },
    };
  }

  // ---------------- кадр ----------------
  update(dt) {
    const G = this.G;
    if (G.phase === 'act') return;
    if (this.timers) {
      const due = this.timers.filter((t) => G.time >= t.at);
      if (due.length) { this.timers = this.timers.filter((t) => G.time < t.at); for (const t of due) t.fn(); }
    }
    for (const c of G.cables) c.yankCooldown -= dt;
    this.waiterCheck();
    if (G.phase === 'setup') {
      const before = G.setupLeft;
      G.setupLeft -= dt;
      if (before > 120 && G.setupLeft <= 120) this.natasha('twoMin');
      if (before > 60 && G.setupLeft <= 60) this.natasha('minute');
      if (G.setupLeft <= 120 && G.sound.state !== 'live') G.addPulse(0.4 * dt);
      if (G.setupLeft <= 0) this.callGuests();
      this.gafferHint();
    } else if (G.phase === 'event') {
      this.eventUpdate(dt);
      this.gafferHint();
    }
    this.tick(dt);
    if (G.phase === 'act') return;
    if (!this.hintAt.stairs && G.player.climbed > 1.2 && G.player.load() > 0) this.natasha('stairs');
    const galya = G.npcs.galya;
    const f = G.player.feet;
    if (!this.galyaGreeted && flat(galya.pos, f) < 4 && Math.abs(galya.pos.y - f.y) < 1) {
      this.galyaGreeted = true;
      galya.say(this.L.galya.hello, 4);
    }
    if (G.pulse >= 90 && !this.hintAt.p90) { this.hintAt.p90 = G.time; G.ui.toast('Заказчик на 90. На сотке снимет смену.'); }
  }

  baseInteractions(f, cands) {
    const G = this.G;
    const p = G.player;
    const galya = G.npcs.galya;
    const dg = flat(galya.pos, f);
    if (dg < 2.2 && Math.abs(galya.pos.y - f.y) < 1) cands.push({ d: dg - 0.2, text: '[E] Галя: кофе', tap: () => this.talkGalya() });
    this.commandInteraction(f, cands);
    if (G.phase === 'teardown') {
      const vr = G.level.vanRear;
      const d = flat(vr, f);
      if (d < 2.6 && Math.abs(f.y) < 1 && !p.hands.length && !p.trailing) cands.push({ d: d - 1.5, text: '[E] Закрыть кузов и ехать на склад', tap: () => this.closeVan() });
    }
    this.interactions(f, cands);
  }
}

export { flat };
export const V3 = THREE.Vector3;
