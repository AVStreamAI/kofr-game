import * as THREE from 'three';
import { otherEnd } from './cables.js';

const v = new THREE.Vector3();
const f = new THREE.Vector3();

function linkedTo(jack) {
  if (!jack || !jack.cable) return null;
  return otherEnd(jack.cable, jack);
}

// Отдел живой, только если собрана вся цепь (03-механики.md, «Цепи отделов»).
// why — ключ реплики Шефа, по нему подсказка без лекции.
export function evalSound(G) {
  const mixer = G.items.find((i) => i.defId === 'mixer');
  const speaker = G.items.find((i) => i.defId === 'speaker');
  const stand = G.items.find((i) => i.defId === 'stand');
  if (!mixer || mixer.state !== 'ground' || G.inVan(mixer.pos)) return { state: 'dead', why: 'noPower' };

  const pj = mixer.jacks.find((j) => j.id === 'power');
  const src = linkedTo(pj);
  if (!src) return { state: 'dead', why: 'noPower' };
  if (src.owner.kind !== 'socket') return { state: 'dead', why: 'noPower' };
  if (!src.owner.powered) return { state: 'dead', why: 'deadSocket' };

  const spkIn = speaker && speaker.jacks.find((j) => j.id === 'in');
  const spkLink = speaker && speaker.jacks.find((j) => j.id === 'link');
  const inFrom = linkedTo(spkIn);
  const linkFrom = linkedTo(spkLink);
  const viaMain = inFrom && inFrom.owner === mixer && inFrom.id === 'main';
  const viaLink = linkFrom && linkFrom.owner === mixer;
  if (!viaMain && !viaLink) return { state: 'dead', why: 'deadSpeaker' };

  const micJacks = ['mic1', 'mic2'].map((id) => mixer.jacks.find((j) => j.id === id));
  const micOn = micJacks.some((j) => {
    const o = linkedTo(j);
    return o && o.owner === stand;
  });
  const spareOn = micJacks.some((j) => {
    const o = linkedTo(j);
    return o && o.owner.defId === 'spareMic';
  });
  if (!micOn) return { state: 'quiet', why: 'quietMic', spareOn };
  if (!viaMain) return { state: 'quiet', why: 'quietLink', spareOn };

  speaker.facingDir(f);
  if (f.z < 0.5) return { state: 'quiet', why: 'quietFacing', spareOn };

  if (G.phase === 'event' && G.director.desk) {
    const { mic, main } = G.director.desk.level;
    if (mic === 0 || main === 0) return { state: 'muted', why: 'muted', spareOn };
    if (mic < 35 || main < 40) return { state: 'quiet', why: 'level', spareOn };
  }
  if (G.mixerMuted) return { state: 'muted', why: 'muted', spareOn };

  // петля: колонка смотрит в микрофон и стоит близко
  v.copy(stand.pos).sub(speaker.pos); v.y = 0;
  const d = v.length();
  if (d < 3 && v.normalize().dot(f) > 0.55) return { state: 'howl', why: 'howl', spareOn };

  return { state: 'live', why: 'live', spareOn };
}

function fedFrom(jack) {
  const src = linkedTo(jack);
  if (!src || src.owner.kind !== 'socket') return { ok: false, why: 'noPower' };
  if (!src.owner.powered) return { ok: false, why: 'deadSocket', socket: src.owner };
  return { ok: true, socket: src.owner };
}

const placed = (G, it) => it && it.state === 'ground' && !G.inVan(it.pos);

// «Третий этаж»: пульт на две колонки, радиокейс вместо стойки.
export function evalSound3(G) {
  const mixer = G.items.find((i) => i.defId === 'mixer4');
  if (!placed(G, mixer)) return { state: 'dead', why: 'noPower' };
  const pw = fedFrom(mixer.jacks.find((j) => j.id === 'power'));
  if (!pw.ok) return { state: 'dead', why: pw.why };

  const speakers = G.items.filter((i) => i.defId === 'speaker' && placed(G, i));
  const fed = speakers.filter((s) => {
    const o = linkedTo(s.jacks.find((j) => j.id === 'in'));
    return o && o.owner === mixer && (o.id === 'mainL' || o.id === 'mainR');
  });
  if (!fed.length) return { state: 'dead', why: 'deadSpeaker' };

  const kit = G.items.find((i) => i.defId === 'radioKit');
  const micOn = ['mic1', 'mic2'].some((id) => {
    const o = linkedTo(mixer.jacks.find((j) => j.id === id));
    return o && o.owner === kit;
  });
  if (!micOn) return { state: 'quiet', why: 'quietMic' };
  if (fed.length < 2) return { state: 'quiet', why: 'oneSpeaker' };
  for (const s of fed) {
    s.facingDir(f);
    if (f.z < 0.5) return { state: 'quiet', why: 'quietFacing' };
  }
  if (G.flags.photoBlock) return { state: 'quiet', why: 'photo' };

  // петля: колонка смотрит на трибуну, где микрофоны
  const lec = G.level.lectern;
  for (const s of fed) {
    s.facingDir(f);
    v.copy(lec).sub(s.pos); v.y = 0;
    const d = v.length();
    if (d < 3 && v.normalize().dot(f) > 0.55) return { state: 'howl', why: 'howl' };
  }
  return { state: 'live', why: 'live' };
}

export function evalVideo(G) {
  const pr = G.items.find((i) => i.defId === 'projector');
  if (!placed(G, pr)) return { state: 'dead', why: 'noPowerVideo' };
  const pw = fedFrom(pr.jacks.find((j) => j.id === 'power'));
  if (!pw.ok) return { state: 'dead', why: pw.why === 'deadSocket' ? 'deadSocketVideo' : 'noPowerVideo' };
  if (pr.crossType !== 'projector') return { state: 'quiet', why: 'projectorCross' };
  if (!G.flags.screenUp) return { state: 'quiet', why: 'noScreen' };
  const o = linkedTo(pr.jacks.find((j) => j.id === 'hdmi'));
  if (!o || o.owner.kind !== 'laptop') return { state: 'quiet', why: 'noSignal' };
  return { state: 'live', why: 'videoLive' };
}

export const VIDEO_RU = { dead: 'мёртвое', quiet: 'нет картинки', live: 'live' };

export const STATE_RU = { dead: 'мёртвый', quiet: 'тихий', live: 'live', howl: 'орёт', muted: 'микрофон выкл.' };
