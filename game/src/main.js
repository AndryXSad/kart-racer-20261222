// Coral Cay Kart Clash — race director. Owns the state, the input, the
// kart physics, the seven rival drivers and the item chaos, and hands each
// frame to the renderer and the HUD.

import { buildTrack, segmentAt, trackLength, minimapOutline, SEG_LEN, TOTAL_LAPS } from './track.js';
import { paintKart, paintScenery } from './sprites.js';
import { RACERS, startingGrid, lapOf, rankByProgress } from './racers.js';
import { ITEMS, rollItem, EFFECT_SECONDS } from './items.js';
import { drawWorld } from './render.js';
import { drawHud, drawMenu, drawCountdown, drawResults, drawPaused } from './hud.js';
import { KartAudio } from './audio.js';

const W = 1280, H = 720;
const MAX_SPEED = 12000;
const BOOST_SPEED = 16800;
const OFFROAD_SPEED = 4200;
const ACCEL = 3900, BRAKE = -10500, DECEL = -1700;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new KartAudio();

const segments = buildTrack();
const LAP_LEN = trackLength(segments);
const scenery = paintScenery();
const kartSprites = RACERS.map((r, i) =>
  paintKart(r.body, r.accent, r.helmet, r.ears, i === 0 ? 8 : i));

placeScenery();

function placeScenery() {
  const total = segments.length;
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    if (i % 6 === 2) {
      const side = (i / 6) % 2 === 0 ? 1 : -1;
      seg.sprites.push({
        img: [scenery.palmA, scenery.palmB, scenery.palmC][i % 3],
        offset: side * (1.85 + (i % 5) * 0.22),
        worldW: 1650 + (i % 4) * 220,
      });
    }
    if (i % 17 === 9) {
      seg.sprites.push({ img: scenery.torch, offset: i % 34 < 17 ? -1.55 : 1.55, worldW: 520 });
    }
    if (i % 29 === 14) {
      seg.sprites.push({ img: i % 58 < 29 ? scenery.umbrellaA : scenery.umbrellaB, offset: 2.7, worldW: 1250 });
    }
    if (i % 41 === 20) {
      seg.sprites.push({ img: scenery.rock, offset: -2.8, worldW: 1150 });
    }
  }
  // Landmarks: the grandstand over the start straight, the lighthouse on
  // its bend, and signs that teach the track's tricks.
  segments[3].sprites.push({ img: scenery.gantry, offset: 0, worldW: 5600 });
  segments[10].sprites.push({ img: scenery.grandstand, offset: -4.3, worldW: 5400 });
  segments[24].sprites.push({ img: scenery.grandstand, offset: 4.4, worldW: 5000 });
  const lighthouseSeg = Math.floor(total * 0.3);
  segments[lighthouseSeg].sprites.push({ img: scenery.lighthouse, offset: 3.8, worldW: 2400 });
  const shortcutStart = Math.floor(total * 0.58) - 6;
  segments[shortcutStart].sprites.push({ img: scenery.signShortcut, offset: -1.9, worldW: 1250 });
  const hairpinSeg = Math.floor(total * 0.78);
  segments[hairpinSeg].sprites.push({ img: scenery.signHairpin, offset: 1.9, worldW: 1250 });
  const boostSeg = segments.findIndex(s => s.boostPad) - 5;
  if (boostSeg > 0) segments[boostSeg].sprites.push({ img: scenery.signBoost, offset: 1.9, worldW: 1250 });
}

function freshKart(racerIndex, distance, lane) {
  return {
    racerIndex,
    name: RACERS[racerIndex].name,
    isPlayer: racerIndex === 0,
    distance, lane, speed: 0,
    item: null, itemTimer: 0,
    boostT: 0, starT: 0, shield: false, spinT: 0, monsoonT: 0,
    finishedAt: null,
    lanePhase: racerIndex * 1.7,
    bumpCooldown: 0,
  };
}

const state = {
  segments, scenery, kartSprites,
  minimap: minimapOutline(segments),
  phase: 'menu',
  paused: false,
  showHelp: false,
  time: 0,
  raceTime: 0,
  countdownT: 0,
  gasHeldFor: 0,
  lap: 1,
  position: 8,
  bestLap: null,
  lapStartedAt: 0,
  banner: null,
  particles: [],
  coconuts: [],
  boxReadyAt: new Array(segments.length).fill(0),
  skyOffset: 0, hillOffset: 0,
  steerLean: 0,
  offroad: false,
  shortcutHint: 0,
  drift: { active: false, dir: 0, charge: 0, angle: 0 },
  mouse: { x: 0, y: 0, down: false },
  buttons: [],
  finishT: 0,
  shake: 0,
  karts: [],
  player: null,
};

function resetRace() {
  state.karts = startingGrid().map(slot =>
    freshKart(slot.racerIndex, slot.distance, slot.lane));
  state.player = state.karts.find(k => k.isPlayer);
  state.player.lane = 0.04; // centre of the grid, looking between the columns
  state.raceTime = 0;
  state.lap = 1;
  state.position = 8;
  state.bestLap = null;
  state.lapStartedAt = 0;
  state.banner = null;
  state.particles = [];
  state.coconuts = [];
  state.boxReadyAt.fill(0);
  state.drift = { active: false, dir: 0, charge: 0, angle: 0 };
  state.finishT = 0;
  state.shortcutHint = 0;
}
resetRace();

// ---------- input ----------
const keys = new Set();
const keyName = e => e.key.toLowerCase();
window.addEventListener('keydown', e => {
  const k = keyName(e);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio.wake();
  if (k === 'enter' && state.phase === 'menu') startCountdown();
  else if (k === 'enter' && state.phase === 'finished') { resetRace(); startCountdown(); }
  else if (k === ' ' && state.phase === 'race') useItem(state.player);
  else if (k === 'p') state.paused = !state.paused;
  else if (k === 'm') { audio.muted = !audio.muted; showBanner(audio.muted ? 'MUTED' : 'SOUND ON', '', 1); }
  else if (k === 'r' && state.phase !== 'menu') { resetRace(); startCountdown(); }
});
window.addEventListener('keyup', e => keys.delete(keyName(e)));
// If the tab is hidden mid-race, pause instead of letting the pack drive
// away, and drop every held key so the throttle cannot stick on return.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keys.clear();
    state.mouse.down = false;
    if (state.phase === 'race' || state.phase === 'countdown') state.paused = true;
  }
});
window.addEventListener('blur', () => { keys.clear(); state.mouse.down = false; });

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('mousemove', e => { state.mouse = { ...state.mouse, ...canvasPoint(e) }; });
canvas.addEventListener('mousedown', e => {
  audio.wake();
  const p = canvasPoint(e);
  state.mouse = { ...p, down: true };
  if (e.button === 2 && state.phase === 'race') { useItem(state.player); return; }
  for (const b of state.buttons) {
    if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
      if (b.id === 'start') startCountdown();
      else if (b.id === 'help') state.showHelp = !state.showHelp;
      else if (b.id === 'again') { resetRace(); startCountdown(); }
      return;
    }
  }
});
window.addEventListener('mouseup', () => { state.mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

function input() {
  if (state.autopilot) {
    // Demo driver (?demo=1): holds the racing line, drifts the hard
    // bends and spends items, so the whole race can be watched hands-free.
    const seg = segmentAt(segments, state.player.distance + 1400);
    const target = Math.max(-0.8, Math.min(0.8, -seg.curve * 0.09));
    return {
      steer: Math.max(-1, Math.min(1, (target - state.player.lane) * 1.7)),
      gas: true, brake: false,
      drift: Math.abs(seg.curve) > 3.4 && state.player.speed > 7000,
    };
  }
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let gas = keys.has('arrowup') || keys.has('w');
  const brake = keys.has('arrowdown') || keys.has('s');
  if (state.mouse.down && state.phase === 'race') {
    gas = true;
    steer = Math.max(-1, Math.min(1, (state.mouse.x / W - 0.5) * 2.6));
  }
  return {
    steer, gas, brake,
    drift: keys.has('shift'),
  };
}

// ---------- race flow ----------
function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdownT = 3.6;
  state.gasHeldFor = 0;
  state.paused = false;
  state.lastCountdownStage = 4;
}

function showBanner(text, sub = '', seconds = 2.2, colour = '#fdf6e3') {
  state.banner = { text, sub, t: seconds, maxT: seconds, colour };
}

function burst(x, y, colours, count, speed = 260, size = 7, shape = 'rect') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190,
      life: 0.9 + Math.random() * 0.9, maxLife: 1.8,
      size: size * (0.6 + Math.random() * 0.9),
      colour: colours[i % colours.length],
      shape, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
      gravity: shape === 'rect' ? 520 : -40,
    });
  }
}

function spinKart(kart, cause) {
  if (kart.starT > 0) return false;
  if (kart.shield) {
    kart.shield = false;
    if (kart.isPlayer) { showBanner('SHIELD POPPED!', 'That coconut had your name on it', 1.6, '#8be9ff'); audio.shieldPop(); }
    return true;
  }
  kart.spinT = EFFECT_SECONDS.spin;
  kart.boostT = 0;
  if (kart.isPlayer) {
    showBanner('SPUN OUT!', cause, 1.5, '#ffb7c9');
    audio.spin();
    state.shake = 0.35;
  }
  return true;
}

function useItem(kart) {
  if (!kart.item || kart.spinT > 0) return;
  const item = kart.item;
  kart.item = null;
  const ahead = rankByProgress(state.karts)
    .filter(k => k.distance > kart.distance + 200)
    .sort((a, b) => a.distance - b.distance)[0];
  switch (item.id) {
    case 'chili':
      kart.boostT = Math.max(kart.boostT, EFFECT_SECONDS.chili);
      if (kart.isPlayer) { showBanner('🌶 TURBO CHILI!', '', 1.3, '#ff8fa3'); audio.boost(); }
      break;
    case 'starfruit':
      kart.starT = EFFECT_SECONDS.starfruit;
      kart.boostT = Math.max(kart.boostT, EFFECT_SECONDS.starfruit);
      if (kart.isPlayer) { showBanner('★ STARFRUIT!', 'Untouchable!', 1.4, '#ffe66d'); audio.boost(); }
      break;
    case 'shield':
      kart.shield = true;
      if (kart.isPlayer) showBanner('◯ BUBBLE SHIELD UP', '', 1.3, '#8be9ff');
      break;
    case 'coconut':
      state.coconuts.push({
        distance: kart.distance - 520, lane: kart.lane,
        owner: kart.racerIndex, graceUntil: state.time + 3,
      });
      if (kart.isPlayer) showBanner('● COCONUT DROPPED', '', 1.1, '#e8c39e');
      break;
    case 'monsoon': {
      const target = ahead || rankByProgress(state.karts)[0];
      if (target && target !== kart) {
        target.monsoonT = EFFECT_SECONDS.monsoon;
        if (kart.isPlayer) showBanner('☁ MONSOON!', `Rain parked over ${target.name}`, 1.6, '#b8c0ff');
        if (target.isPlayer) { showBanner('☁ MONSOON!', 'Someone sent you weather', 1.6, '#b8c0ff'); audio.spin(); }
      }
      break;
    }
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const inp = input();
  const seg = segmentAt(segments, p.distance + 900);
  const speedPct = p.speed / MAX_SPEED;
  state.steerLean += (inp.steer - state.steerLean) * Math.min(1, dt * 9);

  // drift: hold SHIFT while steering at speed, release for the boost
  const wantDrift = inp.drift && inp.steer !== 0 && p.speed > 5200 && p.spinT <= 0;
  if (wantDrift && !state.drift.active) {
    state.drift.active = true;
    state.drift.dir = Math.sign(inp.steer);
    state.drift.charge = 0;
  }
  if (state.drift.active) {
    if (!inp.drift || p.speed < 3800) {
      if (state.drift.charge >= 1) {
        p.boostT = Math.max(p.boostT, 1.6);
        showBanner('DRIFT BOOST!', '', 1.1, '#ffd166');
        audio.boost();
      } else if (state.drift.charge >= 0.5) {
        p.boostT = Math.max(p.boostT, 0.7);
        audio.boost();
      }
      state.drift.active = false;
      state.drift.charge = 0;
    } else {
      state.drift.charge += dt / 1.05;
      if (Math.random() < 0.75) spawnDriftSmoke();
    }
  }
  const driftTarget = state.drift.active ? state.drift.dir * 0.21 : 0;
  state.drift.angle += (driftTarget - state.drift.angle) * Math.min(1, dt * 7);

  const steerRate = 2.35 * Math.max(0.32, Math.min(1, speedPct + 0.25)) *
    (state.drift.active ? 1.45 : 1);
  if (p.spinT <= 0) {
    p.lane += inp.steer * steerRate * dt;
    // the bend itself pushes you wide; steering in is the racing line
    p.lane -= seg.curve * speedPct * speedPct * dt * 0.145;
  }
  p.lane = Math.max(-2.55, Math.min(2.55, p.lane));

  const onShortcut = seg.shortcut && p.lane < -0.92 && p.lane > -2.2;
  state.offroad = Math.abs(p.lane) > 1 && !onShortcut;
  if (onShortcut && p.speed > 6000) {
    state.shortcutHint = 1.6;
    p.speed += 900 * dt;
  }

  const topSpeed = p.boostT > 0 ? BOOST_SPEED
    : state.offroad ? OFFROAD_SPEED : MAX_SPEED;
  if (p.spinT > 0) {
    p.speed += (1400 - p.speed) * Math.min(1, dt * 3.2);
  } else if (inp.gas) {
    p.speed += ACCEL * dt * (p.boostT > 0 ? 1.5 : 1);
  } else if (inp.brake) {
    p.speed += BRAKE * dt;
  } else {
    p.speed += DECEL * dt;
  }
  if (state.drift.active) p.speed -= 620 * dt;
  if (state.offroad && p.speed > OFFROAD_SPEED) p.speed -= 5200 * dt;
  p.speed = Math.max(0, Math.min(topSpeed, p.speed));
  if (Math.abs(p.lane) > 2.4) p.speed -= 2600 * dt; // soft barrier scrub

  p.distance += p.speed * dt;
  state.skyOffset += seg.curve * speedPct * dt * 0.55;
  state.hillOffset += seg.curve * speedPct * dt * 1.25;

  if (seg.boostPad && Math.abs(p.lane) < 0.55 && p.boostT < 0.4) {
    p.boostT = EFFECT_SECONDS.boostPad;
    showBanner('BOOST PAD!', '', 0.9, '#8be9ff');
    audio.boost();
  }
  pickupCheck(p, seg);
  // Slipstream: tuck in behind a rival on the same line for a moment and
  // the tow turns into a short boost — rewards close, clean chasing and
  // gives the pack a way back without spending an item.
  const tow = state.karts.some(k => !k.isPlayer &&
    k.distance - p.distance > 650 && k.distance - p.distance < 2600 &&
    Math.abs(k.lane - p.lane) < 0.3);
  if (tow && p.speed > 6000 && p.spinT <= 0 && p.boostT <= 0) {
    state.slipstreamT = (state.slipstreamT || 0) + dt;
    if (state.slipstreamT >= 1.2) {
      state.slipstreamT = 0;
      p.boostT = Math.max(p.boostT, 0.9);
      showBanner('💨 SLIPSTREAM!', 'Clean air, free speed', 1.1, '#8be9ff');
      audio.boost();
    }
  } else {
    state.slipstreamT = Math.max(0, (state.slipstreamT || 0) - dt * 2);
  }
  if (p.boostT > 0 && Math.random() < 0.8) spawnBoostSparks();
  if (state.offroad && p.speed > 2500 && Math.random() < 0.6) spawnDust();
}

function spawnDriftSmoke() {
  const charged = state.drift.charge >= 1;
  state.particles.push({
    x: W / 2 + (Math.random() < 0.5 ? -118 : 118) + state.steerLean * 26,
    y: H - 58, vx: -state.drift.dir * 130 + (Math.random() - 0.5) * 60,
    vy: -46 - Math.random() * 50,
    life: 0.55, maxLife: 0.55, size: charged ? 9 : 13,
    colour: charged ? 'rgba(255,209,102,0.75)' : 'rgba(240,240,245,0.55)',
    shape: 'circle', rot: 0, vr: 0, gravity: -60, grow: true,
  });
}
function spawnBoostSparks() {
  state.particles.push({
    x: W / 2 + (Math.random() < 0.5 ? -68 : 68), y: H - 44,
    vx: (Math.random() - 0.5) * 90, vy: 240 + Math.random() * 160,
    life: 0.32, maxLife: 0.32, size: 5,
    colour: state.player.starT > 0 ? '#ffe66d' : '#8be9ff',
    shape: 'circle', rot: 0, vr: 0, gravity: 0,
  });
}
function spawnDust() {
  state.particles.push({
    x: W / 2 + (Math.random() - 0.5) * 220, y: H - 40,
    vx: (Math.random() - 0.5) * 160, vy: -70 - Math.random() * 80,
    life: 0.6, maxLife: 0.6, size: 15, colour: 'rgba(222,196,140,0.8)',
    shape: 'circle', rot: 0, vr: 0, gravity: -30, grow: true,
  });
}

function pickupCheck(kart, seg) {
  if (!seg.itemLanes || kart.item) return;
  if (state.boxReadyAt[seg.index] > state.time) return;
  const near = seg.itemLanes.some(lane => Math.abs(kart.lane - lane) < 0.36);
  if (!near) return;
  const position = rankByProgress(state.karts).indexOf(kart) + 1;
  kart.item = rollItem(position, state.karts.length);
  kart.itemTimer = 1.2 + Math.random() * 2.4;
  state.boxReadyAt[seg.index] = state.time + 7;
  if (kart.isPlayer) {
    showBanner(`${kart.item.icon} ${kart.item.name.toUpperCase()}!`,
      'SPACE to use', 1.5, kart.item.colour);
    audio.pickup();
    burst(W / 2, H - 190, ['#ffd166', '#fff3cf', kart.item.colour], 22, 210, 6, 'circle');
  }
}

function updateRival(kart, dt) {
  const seg = segmentAt(segments, kart.distance + 1100);
  const skill = RACERS[kart.racerIndex].skill;
  let target = MAX_SPEED * skill;
  const gap = kart.distance - state.player.distance;
  if (gap > 9500) target *= 0.962;          // leaders ease off a touch
  else if (gap < -9500) target *= 1.038;    // the pack hunts you down
  if (kart.monsoonT > 0) target *= 0.6;
  if (kart.boostT > 0) target = BOOST_SPEED * 0.94;
  if (kart.spinT > 0) target = 1500;
  if (kart.finishedAt) target *= 0.72;
  const rate = kart.speed < target ? 3000 : 5200;
  kart.speed += Math.max(-rate * dt, Math.min(rate * dt, target - kart.speed));
  kart.distance += kart.speed * dt;

  // lane choice: a home lane, a weave, the inside of the bend, coconut dodge
  let want = RACERS[kart.racerIndex].laneBias +
    Math.sin(state.time * 0.55 + kart.lanePhase) * 0.34 -
    seg.curve * 0.055;
  for (const nut of state.coconuts) {
    const ahead = nut.distance - kart.distance;
    if (ahead > 200 && ahead < 1900 && Math.abs(nut.lane - kart.lane) < 0.42) {
      want = nut.lane + (kart.lane >= nut.lane ? 0.72 : -0.72);
    }
  }
  want = Math.max(-0.86, Math.min(0.86, want));
  const laneRate = kart.spinT > 0 ? 0 : 1.15;
  kart.lane += Math.max(-laneRate * dt, Math.min(laneRate * dt, want - kart.lane));

  pickupCheck(kart, segmentAt(segments, kart.distance));
  if (kart.item) {
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0) useItem(kart);
  }
}

function updateCollisions(dt) {
  const p = state.player;
  for (const kart of state.karts) {
    kart.bumpCooldown = Math.max(0, kart.bumpCooldown - dt);
    if (kart.isPlayer) continue;
    const dz = kart.distance - p.distance;
    if (Math.abs(dz) < 640 && Math.abs(kart.lane - p.lane) < 0.36 && p.speed > 800) {
      if (p.starT > 0) {
        if (spinKart(kart, '')) showBanner(`★ ${kart.name} SPUN!`, '', 1.2, '#ffe66d');
      } else if (kart.starT > 0) {
        spinKart(p, `${kart.name} is glowing and untouchable`);
      } else if (p.bumpCooldown <= 0) {
        p.speed = Math.min(p.speed, kart.speed * 0.94 + 400);
        p.lane += (p.lane >= kart.lane ? 1 : -1) * 0.16;
        p.bumpCooldown = 0.55;
        state.shake = Math.max(state.shake, 0.18);
        audio.bump();
      }
    }
  }
  // coconuts are patient
  state.coconuts = state.coconuts.filter(nut => {
    for (const kart of state.karts) {
      if (kart.racerIndex === nut.owner && state.time < nut.graceUntil) continue;
      if (Math.abs(kart.distance - nut.distance) < 300 &&
          Math.abs(kart.lane - nut.lane) < 0.32 && kart.speed > 1200) {
        spinKart(kart, 'A coconut. Of course.');
        return false;
      }
    }
    return state.player.distance - nut.distance < LAP_LEN * 0.6;
  });
}

function updateRace(dt) {
  state.raceTime += dt;
  updatePlayer(dt);
  for (const kart of state.karts) if (!kart.isPlayer) updateRival(kart, dt);
  updateCollisions(dt);

  for (const kart of state.karts) {
    kart.boostT = Math.max(0, kart.boostT - dt);
    kart.starT = Math.max(0, kart.starT - dt);
    kart.spinT = Math.max(0, kart.spinT - dt);
    kart.monsoonT = Math.max(0, kart.monsoonT - dt);
    if (!kart.finishedAt && kart.distance >= TOTAL_LAPS * LAP_LEN) {
      kart.finishedAt = state.raceTime;
    }
  }
  state.position = rankByProgress(state.karts).indexOf(state.player) + 1;

  const newLap = lapOf(state.player.distance, LAP_LEN, TOTAL_LAPS);
  if (newLap > state.lap) {
    const lapTime = state.raceTime - state.lapStartedAt;
    if (state.lapStartedAt > 0) {
      state.bestLap = state.bestLap ? Math.min(state.bestLap, lapTime) : lapTime;
    }
    state.lapStartedAt = state.raceTime;
    state.lap = newLap;
    audio.lapBell();
    if (newLap === TOTAL_LAPS) showBanner('🏁 FINAL LAP!', 'Bring it home!', 2.4, '#ffe66d');
    else showBanner(`LAP ${newLap}`, '', 1.8);
  }
  if (state.player.distance >= TOTAL_LAPS * LAP_LEN && state.phase === 'race') {
    state.phase = 'finished';
    state.finishT = 0;
    showBanner('🏁 FINISH!', state.position === 1 ? 'You crossed first!' : `${state.position} of ${state.karts.length}`,
      2.6, '#ffe66d');
    audio.fanfare();
    burst(W / 2, 240, ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#fdf6e3'], 130, 430, 9);
  }
}

function updateCountdown(dt) {
  state.countdownT -= dt;
  const stage = state.countdownT > 2.6 ? 3 : state.countdownT > 1.6 ? 2
    : state.countdownT > 0.6 ? 1 : 0;
  if (stage !== state.lastCountdownStage) {
    state.lastCountdownStage = stage;
    audio.countdown(stage === 0);
  }
  const inp = input();
  state.gasHeldFor = inp.gas ? state.gasHeldFor + dt : 0;
  if (state.countdownT <= 0) {
    state.phase = 'race';
    state.raceTime = 0;
    state.lapStartedAt = 0;
    if (inp.gas && state.gasHeldFor < 0.95) {
      state.player.boostT = EFFECT_SECONDS.launch;
      showBanner('🚀 LAUNCH BOOST!', '', 1.4, '#8be9ff');
      audio.boost();
    } else if (inp.gas) {
      state.player.spinT = 0.55;
      showBanner('BOGGED DOWN!', 'Too eager on the throttle', 1.5, '#ffb7c9');
    }
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += (p.vr || 0) * dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);
}

// ---------- screenshot staging (?shot=grid|race|drift|finish) ----------
// Deterministic poses of the real game, so the entry's screenshots are
// honest renders of these exact systems.
function stageShot(name) {
  const byName = n => state.karts.find(k => k.name === n);
  const place = (kart, distance, lane, speed) => {
    kart.distance = distance; kart.lane = lane; kart.speed = speed;
  };
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdownT = 1.9;
    state.lap = 1; state.position = 8;
    state.frozen = true;
    return;
  }
  state.phase = 'race';
  if (name === 'race') {
    const row = segments.find(s => s.itemLanes && Math.abs(s.curve) > 1.5 && s.index > 60);
    const base = LAP_LEN + (row.index - 16) * SEG_LEN;
    place(state.player, base, -0.18, 14300);
    state.player.boostT = 1.8;
    state.player.item = ITEMS.chili;
    place(byName('PICO'), base + 1150, 0.34, 11600);
    place(byName('WREN'), base + 2350, -0.4, 11400);
    place(byName('SAFFRON'), base - 950, 0.46, 11300);
    place(byName('BODO'), base - 2100, -0.5, 11100);
    place(byName('LUMA'), base - 5600, 0.1, 11200);
    place(byName('KIKO'), base - 7100, 0.2, 10900);
    place(byName('TANSY'), base - 8700, -0.3, 10700);
    state.lap = 2; state.raceTime = 74.6; state.bestLap = 68.4;
    showBanner('', '', 0);
    state.banner = null;
  } else if (name === 'drift') {
    const seg = segments[Math.floor(segments.length * 0.62)];
    const base = LAP_LEN + seg.index * SEG_LEN;
    place(state.player, base, -0.62, 11900);
    state.player.item = ITEMS.starfruit;
    state.player.shield = true;
    state.drift = { active: true, dir: -1, charge: 1, angle: -0.21 };
    state.steerLean = -1;
    place(byName('PICO'), base + 2350, -0.2, 11500);
    place(byName('WREN'), base - 1250, 0.42, 11400);
    place(byName('SAFFRON'), base - 2600, -0.44, 11200);
    place(byName('BODO'), base - 5800, 0.3, 11100);
    place(byName('LUMA'), base - 4200, 0.1, 11000);
    place(byName('KIKO'), base - 5800, -0.2, 10800);
    place(byName('TANSY'), base - 7300, 0.36, 10600);
    state.coconuts = [{ distance: base + 2600, lane: 0.52, owner: 1, graceUntil: 0 }];
    state.lap = 2; state.raceTime = 96.2; state.bestLap = 68.4;
    state.shortcutHint = 2;
    for (let i = 0; i < 26; i++) spawnDriftSmoke();
    for (const p of state.particles) { p.x -= Math.random() * 190; p.y -= Math.random() * 26; }
  } else if (name === 'finish') {
    const base = TOTAL_LAPS * LAP_LEN - 1450;
    place(state.player, base, 0.08, 13100);
    state.player.boostT = 0.9;
    place(byName('PICO'), base - 460, -0.66, 11600);
    place(byName('WREN'), base - 3100, 0.4, 11400);
    place(byName('SAFFRON'), base - 4600, -0.1, 11200);
    place(byName('BODO'), base - 6200, 0.48, 11100);
    place(byName('LUMA'), base - 7900, -0.46, 11000);
    place(byName('KIKO'), base - 9600, 0.16, 10800);
    place(byName('TANSY'), base - 11400, -0.24, 10600);
    state.lap = 3; state.raceTime = 204.8; state.bestLap = 66.9;
    showBanner('🏁 FINISH IN SIGHT!', 'Cross first to win!', 3, '#ffe66d');
  }
  state.position = rankByProgress(state.karts).indexOf(state.player) + 1;
  state.frozen = true;
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);
if (params.get('demo')) {
  state.autopilot = true;
  startCountdown();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.paused) {
    drawWorld(ctx, W, H, state);
    drawHud(ctx, W, H, state);
    drawPaused(ctx, W, H);
    return;
  }
  state.time += dt;
  if (!state.frozen) {
    if (state.autopilot && state.player.item && Math.random() < dt * 0.25) {
      useItem(state.player);
    }
    if (state.phase === 'countdown') updateCountdown(dt);
    else if (state.phase === 'race' || state.phase === 'finished') updateRace(dt);
    else {
      // menu: a slow scenic drift behind the title
      state.skyOffset += dt * 0.05;
      state.hillOffset += dt * 0.1;
    }
    updateParticles(dt);
    if (state.banner) state.banner.t -= dt;
    state.shortcutHint = Math.max(0, state.shortcutHint - dt);
    if (state.phase === 'finished') state.finishT += dt;
  }
  audio.setEngine(state.player.speed / MAX_SPEED,
    state.phase === 'race' || state.phase === 'countdown');
  audio.tickMusic(dt, state.phase === 'race');

  ctx.save();
  if (state.shake > 0) {
    state.shake -= dt;
    ctx.translate((Math.random() - 0.5) * 14 * state.shake * 3,
      (Math.random() - 0.5) * 10 * state.shake * 3);
  }
  drawWorld(ctx, W, H, state);
  ctx.restore();
  drawHud(ctx, W, H, state);
  if (state.phase === 'menu') drawMenu(ctx, W, H, state);
  else if (state.phase === 'countdown') drawCountdown(ctx, W, H, state);
  else if (state.phase === 'finished' && state.finishT > 1.5) drawResults(ctx, W, H, state);
  document.body.dataset.state = `${state.phase} lap${state.lap} pos${state.position}`;
}
requestAnimationFrame(frame);

// A small handle for headless checks: proves the race logic is alive
// without reaching into module scope from outside.
window.__kartClash = { state, startCountdown, useItem, SEG_LEN, LAP_LEN };
