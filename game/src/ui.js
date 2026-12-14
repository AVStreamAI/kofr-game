import { STATE_RU, VIDEO_RU } from './chain.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(G) {
    this.G = G;
    this.radioEl = $('radio');
    this.dialogOpen = false;
    this.choices = [];
    $('dialog').oncancel = e => e.preventDefault();
    addEventListener('keydown', (e) => {
      if (!this.dialogOpen || e.repeat) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= this.choices.length) this.choose(n - 1);
    });
  }

  showHud() {
    $('hud').classList.remove('hidden');
    $('videoRow').classList.toggle('hidden', !this.G.shift.video);
  }

  intro(shifts, current) {
    const done = JSON.parse(localStorage.getItem('smena.done') || '{}');
    $('shiftPick').innerHTML = Object.values(shifts)
      .map((s) => `<a class="shift ${s === current ? 'on' : ''}" href="?shift=${s.id}">${s.title}<small>${s.setup} на монтаж${done[s.id] ? ` · ${done[s.id]}` : ''}</small></a>`)
      .join('');
    $('introBody').innerHTML = current.intro;
    $('timer').textContent = current.setup;
  }

  radio(who, text, cls = '') {
    const el = document.createElement('div');
    el.className = 'msg ' + cls;
    el.innerHTML = `<span class="who">${who}:</span>${text}`;
    this.radioEl.appendChild(el);
    while (this.radioEl.children.length > 4) this.radioEl.firstChild.remove();
    setTimeout(() => { el.style.transition = 'opacity .6s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 700); }, 11000);
  }

  toast(text, t = 1.6) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove('show'), t * 1000);
  }

  prompt(html, holdFrac = null) {
    const el = $('prompt');
    if (!html) { if (el.innerHTML) el.innerHTML = ''; return; }
    const hold = holdFrac != null ? `<span class="hold" style="width:${Math.round(holdFrac * 100)}%"></span>` : '';
    const s = html + hold;
    if (el.innerHTML !== s) el.innerHTML = s;
  }

  reply(who, text, fn = () => {}) {
    this.dialog(who, text, [{ text: 'Дальше', fn }]);
  }

  // Время реплик идёт отдельно от поставленной на паузу смены.
  conversation(lines, choices, onEnd) {
    let index = 0;
    const advance = () => {
      if (index === lines.length) {
        this.dialogTimer = null;
        if (choices.length) this.renderChoices(choices);
        else { this.closeDialog(); onEnd(); }
        return;
      }
      const [who, text, seconds, cue] = lines[index++];
      this.dialog(who, text, []);
      this.dialogTimer = { left: seconds, advance };
      cue?.();
    };
    advance();
  }

  updateDialog(dt) {
    const timer = this.dialogTimer;
    if (timer && (timer.left -= dt) <= 0) timer.advance();
  }

  dialog(who, text, choices) {
    if (this.G.phase === 'act') return;
    this.G.director.desk?.voice.stop();
    for (const npc of Object.values(this.G.npcs)) {
      npc.bubbleT = 0;
      npc.bubbleEl.style.opacity = '0';
    }
    this.dialogOpen = true;
    $('dialogWho').textContent = who;
    $('dialogText').textContent = text;
    this.renderChoices(choices);
    if (!$('dialog').open) $('dialog').showModal();
    this.G.player.frozen = true;
  }

  renderChoices(choices) {
    this.choices = choices;
    const box = $('dialogChoices');
    box.innerHTML = '';
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.textContent = `${i + 1}. ${c.text}`;
      b.onclick = () => this.choose(i);
      box.appendChild(b);
    });
  }

  choose(i) {
    const c = this.choices[i];
    if (!c || this.dialogTimer) return;
    this.closeDialog();
    c.fn();
  }

  closeDialog() {
    this.dialogTimer = null;
    this.choices = [];
    this.dialogOpen = false;
    $('dialog').close();
    this.G.player.frozen = false;
  }

  command(cmd) {
    const el = $('command');
    if (!cmd) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `${cmd.text}<span class="t">${cmd.hint || ''}${cmd.left != null ? ` · ${Math.ceil(cmd.left)} с` : ''}</span>`;
  }

  update() {
    const G = this.G;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const labels = { setup: 'До старта', event: 'Мероприятие', teardown: 'Демонтаж', act: 'Сдача', intro: 'До старта' };
    $('phaseLabel').textContent = labels[G.phase];
    $('timer').textContent = G.phase === 'setup' || G.phase === 'intro' ? fmt(Math.max(0, G.setupLeft)) : G.phase === 'event' ? fmt(G.eventT) : '—';
    $('back').textContent = Math.round(G.back);
    $('backBar').style.width = G.back + '%';
    $('backBar').style.background = G.back > 80 ? '#e85d4a' : G.back > 60 ? '#ff9f43' : '#f2c14e';
    $('pulse').textContent = Math.round(G.pulse);
    $('pulseBar').style.width = G.pulse + '%';
    $('gaffer').textContent = G.gaffer;
    const s = $('sound');
    const shown = G.soundShown;
    s.className = 'v dept ' + (shown || '');
    s.textContent = shown ? STATE_RU[shown] : 'не проверен';
    if (G.video) {
      const v = $('video');
      v.className = 'v dept ' + G.video.state;
      v.textContent = VIDEO_RU[G.video.state];
    }
    const p = G.player;
    const list = p.hands.map((i) => `${i.name} · ${i.kg} кг${i.knot ? ' · узел!' : ''}`);
    if (p.trailing) list.push(`разматываю: ${p.trailing.name} (${p.trailing.lengthTo(p.feet).toFixed(1)} / ${p.trailing.maxLen} м)`);
    $('hands').innerHTML = `<b>В руках · ${p.load().toFixed(1)} кг</b>${list.length ? list.join('<br>') : 'пусто'}`;
  }

  act(res) {
    this.G.director.desk?.voice.stop();
    this.G.director.desk?.close();
    if (this.dialogOpen) this.closeDialog();
    $('hud').classList.add('hidden');
    $('act').classList.remove('hidden');
    $('actMarks').innerHTML = res.marks
      .map((m) => `<div class="mark"><span>${m.name}<br><small class="muted">${m.line}</small></span><span class="${m.ok ? 'ok' : 'no'}">${m.ok ? '✓' : '✗'}</span></div>`)
      .join('');
    $('actVerdict').textContent = res.verdict;
    $('actMoney').innerHTML = res.money;
    $('actLesha').textContent = 'Лёша: ' + res.lesha;
    $('nextBtn').classList.toggle('hidden', !this.G.shift.next);
  }
}
