import { banquetBeat, ToastVoice } from './audio.js';
import { STATE_RU } from './chain.js';

const strips = [
  ['mic', 'MIC', '#55d6bf'],
  ['music', 'МУЗЫКА', '#ffcc53'],
  ['main', 'MAIN', '#ff785e'],
];

export class Desk {
  constructor(G) {
    this.G = G;
    this.level = { mic: 55, music: 20, main: 75 };
    this.beat = -1;
    this.voice = new ToastVoice();
    const panel = this.panel = document.createElement('dialog');
    panel.id = 'desk';
    panel.setAttribute('aria-label', 'Звуковой пульт');
    panel.innerHTML = `
      <header>КОФР / MIX 03 <button>Закрыть · Esc</button></header>
      <section><strong></strong><div></div><progress max="1" value="0"></progress></section>
      <article></article>
      <footer></footer>`;
    document.body.append(panel);
    panel.querySelector('button').onclick = () => this.close();
    panel.oncancel = e => { e.preventDefault(); this.close(); };
    this.strips = strips.map(([id, name, color]) => {
      const strip = document.createElement('label');
      strip.style.setProperty('--ink', color);
      strip.innerHTML = `<b>${name}</b><output></output>
        <div><i></i><input aria-label="${name}" type="range" min="0" max="100" value="${this.level[id]}"></div>`;
      const slider = strip.querySelector('input');
      slider.oninput = () => {
        this.level[id] = slider.valueAsNumber;
        strip.querySelector('output').textContent = slider.value + '%';
      };
      slider.oninput();
      panel.querySelector('article').append(strip);
      return strip.querySelector('i');
    });
  }

  get open() { return this.panel.open; }

  show() {
    if (this.open || this.G.phase !== 'event') return;
    this.G.player.frozen = true;
    this.panel.showModal();
    this.update();
  }

  close() {
    if (!this.open) return;
    this.panel.close();
    this.G.player.frozen = false;
  }

  update() {
    const { sound, eventT, director, pulse } = this.G;
    const { mic, music, main } = this.level;
    const beat = Math.floor(eventT * 4);
    const connected = sound.state !== 'dead' && ['live', 'howl', 'level', 'muted'].includes(sound.why);
    const c = director.command;
    const speaking = connected && c && !c.cake;
    const voice = mic * this.voice.update(speaking ? c : null, mic * main / 10000);
    const track = connected ? music : 0;
    if (beat !== this.beat) {
      this.beat = beat;
      banquetBeat(beat, track * main / 10000);
    }
    if (!this.open) return;
    const panel = this.panel;
    panel.querySelector('strong').textContent = c ? c.text : 'Пауза между тостами';
    panel.querySelector('section div').textContent = c ? c.hint + ' · ' + Math.ceil(c.left) + ' с' : 'Основной выход MAIN держи от 40%';
    panel.querySelector('progress').value = c ? c.progress / c.hold : 0;
    const status = connected ? STATE_RU[sound.state] : 'Проверь коммутацию';
    panel.querySelector('footer').textContent = 'Звук · ' + status + '     /     Злость ' + Math.round(pulse) + '%';
    const levels = [voice, track, Math.max(voice, track) * main / 100];
    this.strips.forEach((meter, i) => {
      meter.style.height = levels[i] * (i === 1 ? 1 - (eventT * 4 - beat) * .55 : 1) + '%';
    });
  }
}
