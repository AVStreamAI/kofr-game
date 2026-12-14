import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Director3 } from '../src/director3.js';
import { Director } from '../src/director.js';
import { sfx } from '../src/audio.js';

import { UI } from '../src/ui.js';

test('Проходная: паузы нельзя пропустить, отход не повторяет звонок', t => {
  const cues = [];
  for (const key of ['radio', 'check', 'paper', 'dial', 'ring']) {
    t.mock.method(sfx, key, () => cues.push(key));
  }
  let pulse = 0, enabled = true;
  const lines = [];
  const ui = Object.assign(Object.create(UI.prototype), {
    dialog(who, text, choices) { lines.push(text); this.choices = choices; },
    renderChoices(choices) { this.choices = choices; },
    closeDialog() { this.choices = []; this.dialogTimer = null; },
  });
  const gate = { visible: true, userData: { collider: { setEnabled(v) { enabled = v; } } } };
  const G = { time: 0, flags: {}, level: { gate }, addPulse(v) { pulse += v; }, ui };
  const d = new Director3(G);
  const wait = seconds => {
    for (let i = 0; i < seconds * 100; i++) {
      if (ui.dialogTimer) ui.choose(0);
      ui.updateDialog(.01);
    }
  };
  d.talkGuard();
  wait(2);
  assert.equal(lines.length, 1);
  assert.equal(ui.choices.length, 0);
  wait(.5);
  ui.choose(0);
  wait(5.5);
  ui.choose(1);
  d.talkGuard();
  wait(.7);
  assert.equal(d.guardStep, 1);
  ui.choose(0);
  wait(5.7);
  assert.equal(lines.at(-1), 'ВАС НЕТ В СПИСКАХ.');
  assert.equal(ui.choices.length, 0);
  wait(2);
  ui.choose(0);
  wait(11);
  assert.ok(enabled);
  wait(1);
  assert.equal(pulse, 7);
  assert.deepEqual(cues, ['dial', 'radio', 'paper', 'dial', 'radio', 'ring', 'radio', 'check']);
  assert.ok(G.flags.pass && !enabled && !gate.visible);
});

test('Банкет: уровни, непрерывное удержание, торт и возврат речи', t => {
  for (const key of ['radio','check']) t.mock.method(sfx, key, () => {});
  const mixer = { defId: 'mixer', state: 'ground', jacks: [] };
  const stand = { defId: 'stand', pos: new Vector3(4,0,0) };
  const speaker = { defId: 'speaker', jacks: [], pos: new Vector3(), facingDir: f => f.set(0,0,1) };
  function connect(item, id, owner, port) {
    const a = { id };
    a.cable = { a, b: { owner, id: port } };
    item.jacks.push(a);
  }
  connect(mixer,'power',{ kind: 'socket', powered: true });
  connect(mixer,'mic1',stand);
  connect(speaker,'in',mixer,'main');
  const G = { phase: 'event', eventT: 0, items: [mixer, stand, speaker], inVan: () => false,
    flags: {}, npcs: {}, ui: { command() {}, toast() {} }, addPulse(v) { assert.ok(v === -6 || v === 0.4); } };
  const level = { mic: 55, main: 75, music: 20 };
  const d = G.director = Object.assign(Object.create(Director.prototype), { G, desk: { level }, gap: 0 });
  d.queue = d.commands();
  function tick(seconds) { d.evalDepts(); d.eventUpdate(seconds); }
  tick(0); tick(5); tick(4);
  level.mic = 80;
  tick(1);
  level.main = 20;
  tick(1);
  assert.equal(d.command.progress, 0);
  level.main = 75;
  tick(2); tick(4);
  assert.ok(d.command.cake);
  level.mic = 0;
  tick(1);
  assert.ok(d.command.cake);
  level.music = 70;
  tick(1); tick(4);
  level.mic = 55;
  level.music = 20;
  tick(2);
  assert.equal(d.command, null);
  assert.equal(d.queue.length, 1);
});
