import * as THREE from 'three';
import { L } from './lines3.js';
import { sfx } from './audio.js';
import { evalSound3, evalVideo } from './chain.js';
import { Item } from './items.js';
import { makeGuest, makeHost, makePhoto } from './npc.js';
import { F3 } from './level3.js';
import { BaseDirector, flat } from './director-base.js';

const SETUP_SECONDS = 660;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Смена «Третий этаж». БЦ «Речной», зал «Волга», форум Кирилла.
export class Director3 extends BaseDirector {
  constructor(G) {
    super(G, L, { setupSeconds: SETUP_SECONDS });
    this.clientLines = L.kirill;
    this.clientDative = 'Кириллу';
    this.kState = 'idle';
    this.kT = 3;
    this.kWaiting = false;
    this.asked = false;
    this.helpCooldown = 0;
    this.sittingSeen = false;
    this.guardWait = false;
    this.riding = false;
    this.tubeOnLanding = false;
    this.kirillGone = false;
  }

  get client() { return this.G.npcs.kirill; }
  evalSound() { return evalSound3(this.G); }
  evalVideo() { return evalVideo(this.G); }
  startOk() { return (this.G.sound.state === 'live' || this.G.sound.state === 'howl') && this.G.video.state === 'live'; }

  startHint() { if (!this.G.flags.pass) this.natasha('crosses'); }

  item(id) { return this.G.items.find((i) => i.defId === id); }
  holding(id) { return this.G.player.hands.find((i) => i.defId === id); }

  // ---------------- кадр ----------------
  tick(dt) {
    const G = this.G;
    const p = G.player;
    const f = p.feet;
    const lv = G.level;

    // тубус упирается во вторую площадку, пока чулан закрыт
    const tube = this.holding('tube');
    lv.tubeBlock.userData.collider.setEnabled(!!tube && !G.flags.chulanOpen);
    const l2 = lv.landing2;
    const onL2 = f.x > l2.minX && f.x < l2.maxX && f.z > l2.minZ && f.z < l2.maxZ && Math.abs(f.y - l2.y) < 0.4;
    if (tube && onL2 && !G.flags.chulanOpen && f.x > -5 && f.z < 0.6) this.natasha('tubeBlocked', 10);
    if (tube && onL2 && G.flags.chulanOpen && !this.tubeOnLanding) {
      this.tubeOnLanding = true;
      G.addBack(12);
      G.ui.toast('Тубус через чулан — вертикально. Спина +12');
    }
    if (!onL2) this.tubeOnLanding = false;
    if (tube && !this.hintAt.tube) this.natasha('tube');

    if (!this.hintAt.hallCrosses && lv.hall(f)) this.natasha('hallCrosses');

    // картинка на экране
    lv.showVideo(G.video?.state === 'live', this.item('projector'));

    this.kirillTick(dt);
    this.helpers(dt);
  }

  kirillTick(dt) {
    const G = this.G;
    const k = G.npcs.kirill;
    const p = G.player;
    const pf = p.feet;
    const lv = G.level;
    this.helpCooldown -= dt;
    if (this.kirillGone) return;

    if (this.kState === 'idle') {
      this.kT -= dt;
      if (this.kT <= 0 && !k.path.length) {
        this.kT = 4 + Math.random() * 5;
        const h = G.phase === 'event' ? V(-5.8, F3, -12.9) : lv.kirillHome;
        const spread = G.phase === 'event' ? 0.6 : 4;
        k.goTo([V(h.x + (Math.random() - 0.5) * spread, F3, h.z + (Math.random() - 0.5) * spread * 0.5)]);
      }
      if (!this.asked && G.phase === 'setup' && G.setupLeft < SETUP_SECONDS - 120 && lv.hall(pf)) {
        this.kState = 'approach';
      } else if (G.pulse >= 75 && this.helpCooldown <= 0 && G.phase !== 'teardown') {
        const j = lv.laptop.jacks[0];
        if (j.cable && j.cable.b) {
          this.kState = 'help';
          this.helpCooldown = 60;
          k.say(L.kirill.help, 4);
          k.goTo([lv.lecternFront], () => {
            if (j.cable && j.cable.b) {
              j.cable.unplug(j);
              sfx.yank();
              G.ui.toast('Кирилл выдернул жёлтый из ноутбука!');
              this.natasha('kirillHelp');
              G.onChainChanged();
            }
            k.wait = 3;
            this.kState = 'idle';
          });
        }
      }
      if (p.sitting && pf.y > F3 - 0.5 && G.phase === 'setup') {
        G.addPulse((lv.grim(pf) && G.pulse > 50 ? 2 : 0.8) * dt);
        if (!this.sittingSeen) { this.sittingSeen = true; k.say(L.kirill.sitting, 4); this.natasha('sit'); }
      }
    }

    if (this.kState === 'approach') {
      const d = flat(pf, k.pos);
      if (!lv.hall(pf)) { k.path.length = 0; return; }
      if (d > 1.6) {
        this.kT -= dt;
        if (!k.path.length || this.kT <= 0) { this.kT = 0.5; k.goTo([V(pf.x, F3, pf.z)]); }
      } else {
        k.path.length = 0;
        k.lookAt(pf);
        this.kWaiting = true;
        this.kState = 'waiting';
        if (!G.ui.dialogOpen && !p.trailing) this.talkKirill();
        else k.say(L.kirill.wait, 3);
      }
    }

    if (this.kState === 'leaving' && G.flags.kirillClicker && !this.hintAt.clicker) this.natasha('clicker');
  }

  talkKirill() {
    const G = this.G;
    const k = G.npcs.kirill;
    this.kWaiting = false;
    this.asked = true;
    k.say(L.kirill.ask, 6);
    G.ui.dialog('Кирилл, координатор форума', L.kirill.ask, [
      {
        text: 'Сделаем. Два воша из чемодана, колонки не в кадр.',
        fn: () => {
          G.flags.lightsTask = true;
          G.level.lightsCross.mesh.visible = true;
          G.addPulse(-8);
          k.say(L.kirill.thanks, 3);
          this.later(1.5, () => {
            const lc = this.item('lightsCase');
            if (!G.flags.lightsUp && !(lc.state === 'ground' && G.level.hall(lc.pos))) this.natasha('lights');
          });
          this.kState = 'idle';
        },
      },
      {
        text: 'Свет не заказан. Звук и картинка будут, свет — ваш верхний.',
        fn: () => { G.addPulse(5); k.say(L.kirill.meh, 3); this.later(2, () => this.natasha('lightsNo')); this.kState = 'idle'; },
      },
      {
        text: 'Мне базу спросить.',
        fn: () => {
          k.say('Ну спросите…', 2.5);
          this.later(4, () => { this.natasha('base'); k.say(L.kirill.meh, 3); G.addPulse(8); });
          this.kState = 'idle';
        },
      },
    ]);
  }

  // охрана, чайник, фотограф, лифт
  helpers() {
    const G = this.G;
    const f = G.player.feet;
    const guard = G.npcs.guard;
    if (!G.flags.pass && flat(f, G.level.gatePos) < 1.4 && f.y < 1 && !this.hintAt.guardStop) {
      this.hintAt.guardStop = G.time;
      guard.say(L.guard.stop, 3);
    }
    const ks = G.level.kettle;
    ks.steam.visible = !!G.flags.kettleOn;
    ks.lamp.material.color.setHex(G.flags.kettleOn ? 0xff4422 : 0x333333);
    if (ks.steam.visible) ks.steam.children.forEach((s, i) => { s.position.y = 0.3 + ((G.time * 0.4 + i * 0.33) % 1) * 0.5; });
  }

  // ---------------- охрана ----------------
  // В списках вас нет никогда: охрана → организаторы → охрана → организаторы → звонок охране.
  talkGuard() {
    const G = this.G;
    const guard = G.npcs.guard;
    const g = L.guard;
    const phone = (text) => { sfx.radio(); G.ui.radio('Кирилл · телефон', text); };
    const busy = (sec, fn) => { this.guardWait = true; this.later(sec, () => { this.guardWait = false; fn(); }); };
    const step = this.guardStep || 0;

    if (step === 0) {
      guard.say(g.noList, 3);
      G.ui.dialog('Охранник', g.noList, [
        {
          text: 'Звоню организаторам.',
          fn: () => {
            G.ui.toast('Гудки…', 1.5);
            busy(2, () => { phone(L.org.first); G.addPulse(3); this.guardStep = 1; });
          },
        },
        { text: 'Отойти', fn: () => {} },
      ]);
    } else if (step === 1) {
      guard.say(g.still, 3);
      G.ui.dialog('Охранник', g.still, [
        {
          text: 'Поищите получше, пожалуйста.',
          fn: () => {
            guard.say(g.search, 2.5);
            busy(3, () => { guard.say(g.callAgain, 3.5); this.guardStep = 2; });
          },
        },
        { text: 'Отойти', fn: () => {} },
      ]);
    } else {
      guard.say(g.callAgain, 3);
      G.ui.dialog('Охранник', g.callAgain, [
        {
          text: 'Звоню ещё раз: «Кирилл, нас нет в списках».',
          fn: () => {
            G.ui.toast('Гудки…', 1.5);
            busy(12, () => {});
            this.later(2, () => { phone(L.org.second); G.addPulse(4); });
            this.later(6, () => { sfx.radio(); guard.say(g.phone, 2.5); });
            this.later(9, () => { guard.say(g.pass, 3); this.openGate(); });
            this.later(12.5, () => guard.say(g.grumble, 4));
          },
        },
        { text: 'Отойти', fn: () => {} },
      ]);
    }
  }

  openGate() {
    const G = this.G;
    G.flags.pass = true;
    G.level.gate.userData.collider.setEnabled(false);
    G.level.gate.visible = false;
    sfx.check(true);
  }

  // ---------------- координатор здания ----------------
  talkCoord() {
    const G = this.G;
    const c = G.npcs.coord;
    c.say(L.coord.ask, 4);
    G.ui.dialog('Координатор здания', L.coord.ask, [
      { text: 'Распишусь. Ключ от чулана, на третий.', fn: () => { G.flags.chulanKey = true; c.say(L.coord.gave, 3); sfx.pick(); G.ui.toast('Ключ от чулана'); } },
      { text: 'Не надо, донесу как есть.', fn: () => {} },
    ]);
  }

  openChulan() {
    const G = this.G;
    const d = G.level.chulanDoor;
    G.flags.chulanOpen = true;
    G.stats.chulan = true;
    d.userData.collider.setEnabled(false);
    d.rotation.y = -1.4;
    d.position.x -= 0.5; d.position.z += 0.4;
    sfx.plug();
    G.ui.toast('Чулан открыт. Швабры подвинулись.');
  }

  // ---------------- лифт ----------------
  ride(to) {
    const G = this.G;
    const p = G.player;
    if (p.hasHeavy()) { sfx.bounce(); G.ui.toast('Гостевой с тяжёлым не повезёт'); this.natasha('lift', 15); return; }
    if (p.trailing) { sfx.bounce(); G.ui.toast('С кабелем в лифт — нет'); return; }
    this.riding = true;
    p.frozen = true;
    sfx.radio();
    G.ui.toast('Лифт едет…', 2.4);
    this.later(2.5, () => {
      G.teleport(to.x, to.y, to.z);
      p.frozen = false;
      this.riding = false;
      sfx.check(true);
    });
  }

  // ---------------- переходник ----------------
  adapterDialog() {
    const G = this.G;
    const j = G.level.laptop.jacks[0];
    const wrong = (name) => () => {
      sfx.bounce();
      G.addPulse(2);
      G.ui.toast(`${name} — не та дырка. Отскочил.`);
      this.wrongAdapters = (this.wrongAdapters || 0) + 1;
      if (this.wrongAdapters >= 2) this.natasha('adapter', 20);
    };
    G.ui.dialog('Сумка с переходниками', 'Ноутбук Кирилла тонкий, серебристый. Сбоку одна овальная дырка.', [
      { text: 'Mini DisplayPort → HDMI', fn: wrong('Mini DP') },
      { text: 'USB-C → HDMI', fn: () => { j.family = 'hdmi'; j.label = 'ноутбук (через USB-C)'; G.level.laptop.dongle.visible = true; sfx.plug(); G.ui.toast('Переходник сел'); } },
      { text: 'VGA → HDMI', fn: wrong('VGA') },
      { text: 'Не сейчас', fn: () => {} },
    ]);
  }

  // ---------------- чайник ----------------
  kettleOn() {
    const G = this.G;
    const s = G.level.grimSocket;
    G.flags.kettleOn = true;
    if (s.jacks[0].cable) {
      s.powered = false;
      G.flags.kettleHit = true;
      sfx.yank();
      G.ui.toast('В гримёрке включили чайник. Пробки!');
      this.later(1, () => this.natasha('kettle'));
    } else {
      G.ui.toast('В гримёрке щёлкнул чайник');
      this.later(1, () => this.natasha('kettleOk'));
    }
    G.onChainChanged();
  }

  kettleOff() {
    const G = this.G;
    G.flags.kettleOn = false;
    G.level.grimSocket.powered = true;
    sfx.pick();
    G.onChainChanged();
  }

  // ---------------- мероприятие ----------------
  onEventStart() {
    const G = this.G;
    const lv = G.level;
    const k = G.npcs.kirill;
    const host = G.npcs.host = makeHost(G, V(-6.5, F3, -13.0));
    host.lookAt(V(-1.75, F3, -9));
    this.kState = 'idle';
    k.goTo([V(-5.8, F3, -12.9)]);
    // гости форума на стульях, лицом к экрану
    const seats = lv.chairs.filter((_, i) => i % 2 === 0).slice(0, 18);
    seats.forEach((c, i) => {
      const g = makeGuest(G, V(c.x, F3, c.z + 0.05), i);
      g.heading = Math.PI;
      this.guests.push(g);
    });
    // кликер забирает Кирилл, если он в зале
    const cl = this.item('clicker');
    if (cl && cl.state === 'ground' && lv.hall(cl.pos)) {
      cl.state = 'kirill';
      cl.mesh.visible = false;
      G.flags.kirillClicker = true;
      k.say('Кликер я возьму.', 3);
    } else {
      G.addPulse(6);
      k.say('А кликер где? Я руками листать должен?', 4);
    }
    if (G.flags.lightsTask && !G.flags.lightsUp) { G.addPulse(12); this.later(3, () => k.say(L.kirill.late, 4)); }
    if (G.flags.lightsUp) G.addPulse(-10);
  }

  commands() {
    const G = this.G;
    const lv = G.level;
    const both = () => G.sound.state === 'live' && G.video.state === 'live';
    return [
      { text: 'Открытие: Кирилл берёт микрофон', hint: 'звук и картинка в live 5 секунд', time: 40, need: both, hold: 5, say: L.kirill.open },
      {
        text: 'Слайд не тот — открыта чужая презентация', hint: 'у ноутбука: папка «финал финал точно»', time: 30, say: L.kirill.slide,
        onStart: () => lv.setSlide('wrong'),
        action: { text: 'Открыть «финал финал точно»', at: () => lv.lecternFront, radius: 1.6, fn: () => lv.setSlide('ok') },
        onDone: () => lv.setSlide('ok'),
      },
      {
        text: 'Перерыв: артисты в гримёрке ставят чайник', hint: 'держи звук и картинку', time: 35, need: both, hold: 4,
        onStart: () => this.kettleOn(),
        onDone: () => { if (G.flags.kettleOn) this.kettleOff(); },
      },
      {
        text: 'Ведущий унёс второй ручной во второй ряд', hint: 'найди на стуле, верни на трибуну', time: 45, sayBy: () => G.npcs.host, say: L.host.mic,
        onStart: () => {
          const c = lv.chairs.filter((x) => Math.abs(x.z - -10.4) < 0.1);
          const seat = c[Math.floor(Math.random() * c.length)];
          const m = this.lostMic = new Item(G, 'handMic', V(seat.x, F3 + 0.46, seat.z));
          G.items.push(m);
        },
        action: {
          text: 'Отдать ручной ведущему', radius: 1.8,
          at: () => (this.holding('handMic') ? lv.lecternFront : null),
          fn: () => { this.dropLostMic(); G.npcs.host.say(L.host.thanks, 2); },
        },
        onDone: () => this.dropLostMic(),
      },
      {
        text: 'Фотограф встал перед колонкой', hint: 'попроси на шаг в сторону', time: 25, sayBy: () => G.npcs.photo, say: L.photo.line,
        onStart: () => {
          const spk = G.items.find((i) => i.defId === 'speaker' && i.state === 'ground' && lv.hall(i.pos)) || { pos: V(-5.5, F3, -13.4) };
          G.npcs.photo = makePhoto(G, V(spk.pos.x, F3, spk.pos.z + 0.75));
          G.npcs.photo.heading = Math.PI;
          G.flags.photoBlock = true;
          G.onChainChanged();
        },
        action: {
          text: '«Шаг в сторону, пожалуйста»', radius: 1.8,
          at: () => (G.flags.photoBlock && G.npcs.photo ? G.npcs.photo.pos : null),
          fn: () => this.photoAway(),
        },
        onDone: () => this.photoAway(),
      },
      { text: 'Финальный слайд с логотипом', hint: 'звук и картинка до конца', time: 35, need: both, hold: 6, final: true, onStart: () => lv.setSlide('logo') },
    ];
  }

  dropLostMic() {
    const G = this.G;
    const m = this.lostMic;
    if (!m) return;
    this.lostMic = null;
    const p = G.player;
    const i = p.hands.indexOf(m);
    if (i >= 0) p.hands.splice(i, 1);
    G.items.splice(G.items.indexOf(m), 1);
    G.scene.remove(m.mesh);
  }

  photoAway() {
    const G = this.G;
    const ph = G.npcs.photo;
    if (!G.flags.photoBlock || !ph) return;
    G.flags.photoBlock = false;
    ph.say(L.photo.ok, 2);
    ph.goTo([V(ph.pos.x + 1.6, F3, ph.pos.z + 2.2)]);
    G.onChainChanged();
  }

  onTeardown() {
    const G = this.G;
    const k = G.npcs.kirill;
    G.npcs.host?.remove(); delete G.npcs.host;
    G.npcs.photo?.remove(); delete G.npcs.photo;
    G.flags.photoBlock = false;
    G.level.setSlide('logo');
    this.later(20, () => {
      this.kState = 'leaving';
      k.say(L.kirill.bye, 3);
      k.speed = 1.3;
      k.goTo([V(0.3, F3, -6.0), V(0.3, F3, -4.0), G.level.liftUp], () => {
        k.wait = 30;
        k.lookAt(V(2, F3, -2.4));
        this.later(30, () => {
          this.kirillGone = true;
          k.hidden = true;
          if (G.flags.kirillClicker) this.natasha('clickerGone');
        });
      });
    });
  }

  catchKirill() {
    const G = this.G;
    const k = G.npcs.kirill;
    const cl = this.item('clicker');
    G.flags.kirillClicker = false;
    G.stats.clickerCaught = true;
    k.say(L.kirill.clicker, 3);
    cl.mesh.visible = true;
    const p = G.player;
    if (!p.canTake(cl)) { cl.state = 'held'; p.hands.push(cl); }
    else {
      const f = p.feet;
      cl.state = 'ground';
      cl.pos.set(f.x + 0.3, f.y, f.z);
      cl.sync();
      G.ui.toast('Кликер на полу у ног');
    }
    sfx.pick();
  }

  onDeployed(item, on) {
    if (item.defId === 'lightsCase' && on && this.G.phase === 'setup') {
      this.G.addPulse(-6);
      this.G.npcs.kirill.say('Вот! Красиво же!', 3);
    }
  }

  // ---------------- действия рядом ----------------
  interactions(f, cands) {
    const G = this.G;
    const p = G.player;
    const lv = G.level;
    const near = (pos, r, dy = 1) => { const d = flat(pos, f); return d < r && Math.abs(pos.y - f.y) < dy ? d : null; };
    if (this.riding) return;

    let d;
    if (!G.flags.pass && !this.guardWait && (d = near(lv.gatePos, 2.8)) != null) cands.push({ d: d - 0.6, text: ['[E] Охрана: «Вы к кому?»', '[E] Охрана: «Ну что, позвонили?»', '[E] Охрана: «ВАС НЕТ В СПИСКАХ»'][this.guardStep || 0], tap: () => this.talkGuard() });
    if (!G.flags.chulanKey && (d = near(G.npcs.coord.pos, 2.2)) != null) cands.push({ d: d - 0.2, text: '[E] Координатор здания: ключ от чулана', tap: () => this.talkCoord() });

    if ((d = near(lv.liftDown, 1.5)) != null) cands.push({ d: d - 0.4, text: '[E] Гостевой лифт на 3-й', tap: () => this.ride(lv.liftUp) });
    if ((d = near(lv.liftUp, 1.5)) != null) cands.push({ d: d - 0.4, text: '[E] Гостевой лифт вниз', tap: () => this.ride(lv.liftDown) });
    if ((d = near(lv.cargoLift, 1.4)) != null) cands.push({ d, text: '[E] Грузовой лифт', tap: () => { sfx.bounce(); G.ui.toast('НЕ РАБОТАЕТ. Табличка с прошлого года.'); this.natasha('lift', 20); } });

    if (!G.flags.chulanOpen && (d = near(lv.chulanPos, 1.8, 0.6)) != null) {
      if (G.flags.chulanKey) cands.push({ d: d - 0.3, text: '[E] Открыть чулан', tap: () => this.openChulan() });
      else cands.push({ d, text: 'Чулан заперт. Ключ — у координатора здания внизу' });
    }

    const lap = lv.laptop.jacks[0];
    if (lap.family === 'usbc' && this.holding('adapters') && (d = near(lv.lecternFront, 1.6)) != null) {
      cands.push({ d: d - 0.8, text: '[E] Переходник из сумки → ноутбук', tap: () => this.adapterDialog() });
    }
    if (G.flags.kettleOn && (d = near(lv.kettle.pos, 1.8)) != null) cands.push({ d: d - 0.5, text: '[E] Выключить чайник', tap: () => this.kettleOff() });

    const k = G.npcs.kirill;
    if (!this.kirillGone) {
      if (this.kWaiting && (d = near(k.pos, 2.2)) != null) cands.push({ d: d - 0.5, text: '[E] Кирилл что-то хочет', tap: () => this.talkKirill() });
      if (G.phase === 'teardown' && G.flags.kirillClicker && (d = near(k.pos, 2.0)) != null) {
        cands.push({ d: d - 0.6, text: '[E] «Кирилл, кликер!»', tap: () => this.catchKirill() });
      }
    }
    void p;
  }

  // ---------------- акт ----------------
  actResult(missing) {
    const G = this.G;
    const m = this.commonMarks(missing);
    const tape = G.level.tapeCount();
    const coilOk = G.stats.knots === 0 && tape === 0;
    const coilLine = coilOk ? L.lesha.coil[0] : `${L.lesha.coil[1]} Узлов: ${G.stats.knots}, гафа на полу: ${tape}`;
    const marks = [m.complect, m.start, m.alive, m.pulse, { name: 'Смотка', ok: coilOk, line: coilLine }];
    let money = 14000;
    const rows = ['База: 14 000'];
    if (G.flags.lightsTask && G.flags.lightsUp) { money += 3000; rows.push('Доплата за воши: +3 000'); }
    if (G.pulseMax <= 40) { money += 2000; rows.push('Премия за спокойного Кирилла: +2 000'); }
    const stickers = [];
    if (G.stats.chulan) stickers.push('ЧУЛАН');
    if (G.stats.clickerCaught) stickers.push('КЛИКЕР');
    if (!G.flags.kettleHit) stickers.push('ЩИТОК');
    return { marks, money, rows, stickers };
  }

  update(dt) {
    super.update(dt);
    const G = this.G;
    if (G.phase === 'teardown' && G.level.tapeCount() && !this.hintAt.tape) this.natasha('tape');
  }
}
