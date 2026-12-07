import * as THREE from 'three';
import { Cable } from './cables.js';
import { FAMILY_NAME, jackWorldPos } from './items.js';
import { L } from './lines.js';
import { sfx } from './audio.js';

const tmp = new THREE.Vector3();

function bounce(G, text) {
  sfx.bounce();
  G.ui.toast(text);
}

function handsMiss(G) {
  if (G.back > 60 && Math.random() < 0.3) {
    bounce(G, 'Руки не те — мимо гнезда');
    return true;
  }
  return false;
}

function topCable(p) {
  for (let i = p.hands.length - 1; i >= 0; i--) if (p.hands[i].isCable) return p.hands[i];
  return null;
}

export function startCable(G, jack, bundle) {
  const p = G.player;
  if (bundle.def.cable.family !== jack.family) return bounce(G, `Не лезет: гнездо ${FAMILY_NAME[jack.family]}`);
  if (handsMiss(G)) return;
  p.hands.splice(p.hands.indexOf(bundle), 1);
  bundle.state = 'plugged';
  bundle.mesh.visible = false;
  const cable = new Cable(G, bundle, jack);
  G.cables.push(cable);
  p.trailing = cable;
  sfx.plug();
  G.onChainChanged();
}

export function plugEnd(G, jack) {
  const p = G.player;
  const cable = p.trailing;
  if (cable.family !== jack.family) return bounce(G, `Не лезет: гнездо ${FAMILY_NAME[jack.family]}`);
  if (cable.a && cable.a.owner === jack.owner) return bounce(G, 'Сам в себя — не надо');
  const wp = jackWorldPos(jack, tmp);
  const len = cable.lengthTo(wp);
  if (len > cable.maxLen) return bounce(G, `Не дотягивает: ${len.toFixed(1)} из ${cable.maxLen} м. Короче путь.`);
  if (handsMiss(G)) return;
  cable.plugB(jack);
  p.trailing = null;
  sfx.plug();
  G.onChainChanged();
}

export function coilCable(G, cable, clean) {
  const p = G.player;
  const b = cable.bundle;
  b.kg = b.def.kg;
  const why = p.trailing === cable ? null : p.canTake(b);
  if (why) return bounce(G, 'Руки заняты — сначала положи (Q)');
  if (p.trailing === cable) p.trailing = null;
  if (G.level.leaveTape) for (const m of cable.tapeGroup.children) G.level.leaveTape(m.position, m.rotation.y);
  cable.dispose();
  G.cables.splice(G.cables.indexOf(cable), 1);
  b.state = 'held';
  b.mesh.visible = true;
  if (!clean) { b.knot = true; G.stats.knots++; sfx.knot(); G.ui.toast('Рывок. В бухте узел.'); }
  else { sfx.coil(); G.ui.toast('Смотано бубликом'); }
  p.hands.push(b);
  G.onChainChanged();
}

export function pickUp(G, item) {
  const p = G.player;
  if (item.deployed) return bounce(G, `Сначала: ${item.def.deploy.off.toLowerCase()}`);
  const why = p.canTake(item);
  if (why) return bounce(G, why[0].toUpperCase() + why.slice(1));
  item.state = 'held';
  item.crossType = null;
  p.hands.push(item);
  sfx.pick();
  if (p.sitting) p.standUp();
  G.onChainChanged();
}

export function dropTop(G) {
  const p = G.player;
  if (!p.hands.length) {
    if (p.trailing) {
      p.trailing.trailing = false;
      p.trailing.dirty = true;
      p.trailing = null;
      sfx.drop();
      G.ui.toast('Хвост на полу');
    }
    return;
  }
  const item = p.hands.pop();
  const f = p.feet;
  const fwd = p.forward();
  const at = new THREE.Vector3(f.x + fwd.x * 0.8, f.y, f.z + fwd.z * 0.8);
  let rot = item.def.facing ? p.heading + Math.PI : p.heading;
  let snapped = null;
  for (const c of G.level.crosses) {
    if (c.type !== item.def.cross || !c.mesh.visible) continue;
    const taken = G.items.some((o) => o !== item && o.state === 'ground' && o.crossType === c.type && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 0.3);
    if (taken) continue;
    if (Math.hypot(c.pos.x - at.x, c.pos.z - at.z) < 1.4 && Math.abs(c.pos.y - f.y) < 1.2) { snapped = c; break; }
  }
  if (snapped) {
    at.copy(snapped.pos);
    rot = snapped.rot;
    item.crossType = snapped.type;
  } else {
    at.y = G.floorAt(at.x, at.z, f.y + 1.2);
  }
  item.pos.copy(at);
  item.rot = rot;
  item.mesh.rotation.z = 0;
  item.state = 'ground';
  item.sync();
  sfx.drop();
  if (snapped) G.ui.toast(`${item.name} — на метке`);
  G.onChainChanged();
}

export function rotateNearest(G) {
  const it = nearestGroundItem(G, (i) => i.def.facing, 1.6);
  if (!it) return;
  it.rot += Math.PI / 4;
  it.sync();
  for (const j of it.jacks) if (j.cable) j.cable.dirty = true;
  sfx.pick();
  G.onChainChanged();
}

export function tapeHere(G) {
  const f = G.player.feet;
  if (G.level.peelTape?.(f)) { sfx.tape(); G.ui.toast('Гафа снята с пола'); return; }
  if (G.gaffer <= 0) return bounce(G, 'Гафа кончилась');
  let n = 0;
  for (const c of G.cables) n += c.tapeNear(f, 1.0);
  if (!n) return bounce(G, 'Тут нечего клеить');
  G.gaffer--;
  sfx.tape();
  G.ui.toast('Заклеено. Гость пройдёт.');
}

export function toggleSit(G) {
  const p = G.player;
  if (p.sitting) { p.standUp(); return; }
  if (p.hands.length || p.trailing) return bounce(G, 'С грузом не сядешь');
  const it = nearestGroundItem(G, (i) => i.kg >= 6, 1.3);
  if (!it) return bounce(G, 'Сесть не на что');
  p.sitting = it;
  G.ui.toast('Сел на кофр. Спина отходит.');
}

function nearestGroundItem(G, filter, reach) {
  const f = G.player.feet;
  let best = null, bd = reach;
  for (const it of G.items) {
    if (it.state !== 'ground' || !filter(it)) continue;
    const d = Math.hypot(it.pos.x - f.x, it.pos.z - f.z);
    if (d < bd && Math.abs(it.pos.y - f.y) < 1.2) { bd = d; best = it; }
  }
  return best;
}

// Ближайшее дело в радиусе рук. Возвращает подсказку и действия: tap — короткое E, hold — удержание.
export function findInteraction(G) {
  const p = G.player;
  if (p.frozen) return null;
  const f = p.feet;
  const center = p.pos;
  const cands = [];
  const bundle = topCable(p);

  const jackOwners = [...G.level.sockets, ...(G.level.fixtures || []), ...G.items.filter((i) => i.state === 'ground' && i.jacks.length)];
  for (const o of jackOwners) {
    for (const j of o.jacks) {
      const wp = jackWorldPos(j, tmp);
      const d = Math.hypot(wp.x - center.x, wp.z - center.z);
      if (d > 1.3 || Math.abs(wp.y - center.y) > 1.6) continue;
      const name = `«${j.label}»`;
      if (j.family === 'usbc') {
        cands.push({ d: d + 0.6, text: `${name}: одна дырка USB-C. Нужен переходник из сумки` });
      } else if (p.trailing && !j.cable) {
        const fit = j.family === p.trailing.family ? -0.6 : 0.4;
        cands.push({ d: d + fit, text: `[E] Воткнуть ${p.trailing.name.toLowerCase()} в ${name}`, tap: () => plugEnd(G, j) });
      } else if (!p.trailing && bundle && !j.cable) {
        const fit = j.family === bundle.def.cable.family ? -0.5 : 0.4;
        cands.push({ d: d + fit, text: `[E] Воткнуть ${bundle.name.toLowerCase()} в ${name}`, tap: () => startCable(G, j, bundle) });
      } else if (j.cable && !p.trailing) {
        const c = j.cable;
        cands.push({
          d: d - 0.1,
          text: `${name}: ${c.name.toLowerCase()} · [E] комком · [держать E] смотать`,
          tap: () => coilCable(G, c, false),
          hold: { time: 1.4, fn: () => coilCable(G, c, true) },
        });
      } else if (!j.cable && !p.trailing && !bundle && d < 1.0) {
        cands.push({ d: d + 0.5, text: `${name} — свободно. Нужен ${FAMILY_NAME[j.family]} кабель` });
      }
    }
  }

  if (!p.trailing) {
    for (const c of G.cables) {
      const e = c.looseEnd();
      if (!e) continue;
      const d = Math.hypot(e.x - f.x, e.z - f.z);
      if (d < 1.1 && Math.abs(e.y - f.y) < 1) {
        cands.push({
          d: d - 0.2,
          text: `Хвост: ${c.name.toLowerCase()} · [E] поднять · [держать E] смотать`,
          tap: () => { c.trailing = true; p.trailing = c; sfx.pick(); },
          hold: { time: 1.4, fn: () => coilCable(G, c, true) },
        });
      }
    }
  }

  for (const it of G.items) {
    if (it.state !== 'ground') continue;
    const reach = it.def.long ? 1.6 : 1.25;
    const d = Math.hypot(it.pos.x - f.x, it.pos.z - f.z);
    if (d > reach || Math.abs(it.pos.y - f.y) > 1.3) continue;
    const dep = it.def.deploy;
    if (it.deployed) {
      cands.push({ d: d - 0.2, text: `[держать E] ${dep.off}`, hold: { time: dep.time, fn: () => G.director.deploy(it, false) } });
    } else if (it.hasCables()) cands.push({ d: d + 0.3, text: `${it.name}: сначала отключи кабели` });
    else {
      const take = `[E] Взять: ${it.name} · ${it.kg} кг${it.heavy ? ' · двумя руками' : ''}${it.knot ? ' · узел' : ''}`;
      if (dep && it.crossType === it.def.cross) {
        cands.push({ d: d - 0.2, text: `${take} · [держать E] ${dep.on}`, tap: () => pickUp(G, it), hold: { time: dep.time, fn: () => G.director.deploy(it, true) } });
      } else cands.push({ d, text: take, tap: () => pickUp(G, it) });
    }
  }

  const tape = G.level.tapeNear?.(f);
  if (tape) cands.push({ d: tape.d + 0.2, text: 'Гафа на полу · [G] снять' });

  G.director.baseInteractions(f, cands);

  if (!cands.length) return null;
  cands.sort((a, b) => a.d - b.d);
  const actionable = cands.filter((c) => c.tap || c.hold);
  if (!actionable.length) return cands[0];
  const key = actionable.map((c) => c.text).join('|');
  if (key !== G.cycleKey) { G.cycleKey = key; G.cycle = 0; }
  const pick = actionable[G.cycle % actionable.length];
  if (actionable.length > 1) return { ...pick, text: `${pick.text} <small>· Tab — другое (${(G.cycle % actionable.length) + 1}/${actionable.length})</small>` };
  return pick;
}

export const lines = L;
