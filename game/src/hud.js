// Everything drawn over the world: the race HUD (lap, position, item slot,
// speed, minimap), the title menu, countdown lights, banners and results.

import { TOTAL_LAPS, trackLength } from './track.js';
import { RACERS, ordinal, formatTime, rankByProgress } from './racers.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function pill(ctx, x, y, w, h, fill = 'rgba(16,22,42,0.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(253,246,227,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
}

function text(ctx, str, x, y, size, colour = '#fdf6e3', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,28,0.55)';
  ctx.fillText(str, x + 2, y + 3);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function drawMinimap(ctx, state, x, y, size) {
  pill(ctx, x, y, size, size * 0.82);
  const pts = state.minimap;
  const pad = 14, iw = size - pad * 2, ih = size * 0.82 - pad * 2;
  ctx.strokeStyle = 'rgba(253,246,227,0.9)';
  ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x + pad + p.x * iw, py = y + pad + p.y * ih;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  const lapLen = trackLength(state.segments);
  for (const kart of state.karts) {
    const frac = (((kart.distance % lapLen) + lapLen) % lapLen) / lapLen;
    const p = pts[Math.floor(frac * pts.length) % pts.length];
    const px = x + pad + p.x * iw, py = y + pad + p.y * ih;
    ctx.fillStyle = RACERS[kart.racerIndex].body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(16,22,42,0.8)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px, py, kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, 'CORAL CAY', x + size / 2, y + size * 0.82 - 12, 13, 'rgba(253,246,227,0.85)', 'center', 800);
}

function drawItemSlot(ctx, state, x, y) {
  const size = 118;
  pill(ctx, x, y, size, size, 'rgba(16,22,42,0.82)');
  const item = state.player.item;
  if (item) {
    const pulse = 1 + Math.sin(state.time * 5) * 0.05;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2 - 12);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = item.colour;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    text(ctx, item.icon, 0, 2, 40, '#ffffff', 'center');
    ctx.restore();
    text(ctx, item.name.toUpperCase(), x + size / 2, y + size - 30, 15, '#fdf6e3', 'center', 900);
    text(ctx, 'SPACE', x + size / 2, y + size - 12, 12, '#ffd166', 'center', 800);
  } else {
    text(ctx, '?', x + size / 2, y + size / 2 - 14, 52, 'rgba(253,246,227,0.4)', 'center');
    text(ctx, 'ITEM', x + size / 2, y + size - 22, 15, 'rgba(253,246,227,0.65)', 'center', 800);
  }
}

function drawSpeedo(ctx, state, x, y) {
  const kmh = Math.round(Math.abs(state.player.speed) / 12000 * 148);
  pill(ctx, x, y, 196, 92);
  text(ctx, String(kmh), x + 96, y + 38, 52, state.player.boostT > 0 ? '#8be9ff' : '#fdf6e3', 'center');
  text(ctx, 'km/h', x + 160, y + 52, 20, '#ffd166', 'center', 800);
  // boost/drift charge bar
  const charge = state.drift.active ? Math.min(1, state.drift.charge)
    : (state.player.boostT > 0 ? 1 : 0);
  ctx.fillStyle = 'rgba(253,246,227,0.2)';
  ctx.beginPath(); ctx.roundRect(x + 18, y + 72, 160, 9, 5); ctx.fill();
  if (charge > 0) {
    ctx.fillStyle = state.drift.charge >= 1 ? '#ffd166' : '#4cc9f0';
    ctx.beginPath(); ctx.roundRect(x + 18, y + 72, 160 * charge, 9, 5); ctx.fill();
  }
  if (state.drift.active) {
    text(ctx, state.drift.charge >= 1 ? 'DRIFT BOOST READY!' : 'DRIFTING…',
      x + 98, y - 16, 17, state.drift.charge >= 1 ? '#ffd166' : '#bfe6ef', 'center', 900);
  }
}

export function drawHud(ctx, w, h, state) {
  if (state.phase === 'menu') return;
  // lap + race clock, top left
  pill(ctx, 22, 20, 270, 96);
  text(ctx, `LAP ${state.lap}/${TOTAL_LAPS}`, 42, 52, 40);
  text(ctx, formatTime(state.raceTime), 42, 90, 24, '#bfe6ef', 'left', 800);
  if (state.bestLap) {
    text(ctx, `BEST ${formatTime(state.bestLap)}`, 152, 90, 17, '#ffd166', 'left', 800);
  }
  // position, top right — the number you race for
  pill(ctx, w - 196, 20, 174, 96, state.position === 1 ? 'rgba(146,96,4,0.88)' : 'rgba(16,22,42,0.78)');
  text(ctx, ordinal(state.position), w - 128, 58, 56, state.position === 1 ? '#ffe66d' : '#fdf6e3', 'center');
  text(ctx, `of ${state.karts.length}`, w - 52, 72, 20, 'rgba(253,246,227,0.8)', 'center', 800);
  const leader = rankByProgress(state.karts)[0];
  if (!leader.isPlayer && state.phase === 'race') {
    const gap = Math.max(0, (leader.distance - state.player.distance) / 12000);
    text(ctx, `${leader.name} +${gap.toFixed(1)}s`, w - 109, 100, 16, '#ffb7c9', 'center', 800);
  }
  drawMinimap(ctx, state, w - 196, 132, 174);
  drawItemSlot(ctx, state, 22, h - 146);
  drawSpeedo(ctx, state, w - 222, h - 118);
  if (state.player.shield) {
    text(ctx, '🛡 SHIELD UP', 82, h - 168, 17, '#8be9ff', 'center', 900);
  }
  if (state.shortcutHint > 0) {
    text(ctx, 'SHORTCUT! Packed sand — keep your speed!', w / 2, h - 44, 24, '#ffe66d', 'center');
  }
  drawBanner(ctx, w, h, state);
}

function drawBanner(ctx, w, h, state) {
  const b = state.banner;
  if (!b || b.t <= 0) return;
  const pop = Math.min(1, (b.maxT - b.t) * 5);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(w / 2, h * 0.3);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, b.t * 2);
  text(ctx, b.text, 0, 0, 76, b.colour || '#fdf6e3', 'center');
  if (b.sub) text(ctx, b.sub, 0, 58, 28, '#ffe9a3', 'center', 800);
  ctx.restore();
}

export function drawCountdown(ctx, w, h, state) {
  const t = state.countdownT; // counts down from 3.6
  const stage = t > 2.6 ? 3 : t > 1.6 ? 2 : t > 0.6 ? 1 : 0;
  // start lights
  const lx = w / 2, ly = 118;
  pill(ctx, lx - 118, ly - 44, 236, 88, 'rgba(16,22,42,0.88)');
  for (let i = 0; i < 3; i++) {
    const lit = stage > 0 && i < 4 - stage;
    ctx.fillStyle = stage === 0 ? '#06d6a0' : lit ? '#e63946' : 'rgba(253,246,227,0.22)';
    ctx.beginPath(); ctx.arc(lx - 68 + i * 68, ly, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(253,246,227,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(lx - 68 + i * 68, ly, 27, 0, Math.PI * 2); ctx.stroke();
  }
  const label = stage === 0 ? 'GO!' : String(stage);
  const frac = 1 - ((t - 0.6) % 1);
  ctx.save();
  ctx.translate(w / 2, h * 0.35);
  const s = stage === 0 ? 1.25 : 1 + frac * 0.18;
  ctx.scale(s, s);
  text(ctx, label, 0, 0, 130, stage === 0 ? '#06d6a0' : '#fdf6e3', 'center');
  ctx.restore();
  if (stage > 0) {
    text(ctx, 'Hold ▲ / W as the lights go green for a launch boost!',
      w / 2, h * 0.35 + 96, 24, '#ffe9a3', 'center', 800);
  }
}

export function drawMenu(ctx, w, h, state) {
  const grad = ctx.createLinearGradient(0, 0, h, 0);
  grad.addColorStop(0, 'rgba(10,18,40,0.78)');
  grad.addColorStop(0.55, 'rgba(10,18,40,0.18)');
  grad.addColorStop(1, 'rgba(10,18,40,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

  text(ctx, 'CORAL CAY', 64, 128, 92, '#fdf6e3', 'left');
  text(ctx, 'KART CLASH', 64, 216, 92, '#ffd166', 'left');
  text(ctx, 'Eight karts. Three laps. One very smug coconut.',
    68, 282, 27, '#bfe6ef', 'left', 700);
  text(ctx, 'Coral Cay Circuit · sunset GP · items on',
    68, 320, 22, 'rgba(253,246,227,0.85)', 'left', 700);

  state.buttons = [];
  const button = (id, label, y, primary) => {
    const bx = 64, bw = 340, bh = 64;
    const hover = state.mouse.x > bx && state.mouse.x < bx + bw &&
      state.mouse.y > y && state.mouse.y < y + bh;
    ctx.fillStyle = primary ? (hover ? '#ffb703' : '#fb8500') : (hover ? 'rgba(30,42,74,0.95)' : 'rgba(16,22,42,0.82)');
    ctx.beginPath(); ctx.roundRect(bx, y, bw, bh, 16); ctx.fill();
    ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(bx, y, bw, bh, 16); ctx.stroke();
    text(ctx, label, bx + bw / 2, y + bh / 2 + 1, 30, primary ? '#2b1602' : '#fdf6e3', 'center');
    state.buttons.push({ id, x: bx, y, w: bw, h: bh });
  };
  button('start', '🏁  START RACE', 372, true);
  button('help', state.showHelp ? '✕  CLOSE HELP' : '🎮  HOW TO PLAY', 452, false);

  if (state.showHelp) {
    pill(ctx, 440, 330, 560, 330, 'rgba(12,18,38,0.92)');
    const lines = [
      ['▲ ▼ ◀ ▶  or  WASD', 'drive & steer'],
      ['SHIFT (hold, steering)', 'drift — release for a boost'],
      ['SPACE / right-click', 'use the item you are holding'],
      ['Mouse hold + move', 'accelerate & steer with the mouse'],
      ['P / M', 'pause / mute'],
      ['', ''],
      ['Grab ? boxes for Turbo Chilis, Bubble Shields,'],
      ['Coconuts, Starfruit and Monsoon Clouds. The'],
      ['further back you are, the better the item.'],
      ['Cut the packed-sand SHORTCUT on the downhill,'],
      ['hit the glowing boost pads, and cross first!'],
    ];
    lines.forEach(([a, b], i) => {
      text(ctx, a, 472, 372 + i * 27, 21, '#ffd166', 'left', 800);
      if (b) text(ctx, b, 730, 372 + i * 27, 21, '#fdf6e3', 'left', 700);
    });
  }
  text(ctx, 'Enter ↵ to race', 68, h - 36, 20, 'rgba(253,246,227,0.75)', 'left', 700);
}

export function drawResults(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(10,16,36,0.55)';
  ctx.fillRect(0, 0, w, h);
  const pw = 560, ph = 520, px = w / 2 - pw / 2, py = h / 2 - ph / 2;
  pill(ctx, px, py, pw, ph, 'rgba(14,20,42,0.94)');
  const won = state.position === 1;
  text(ctx, won ? '🏆 YOU WIN!' : `🏁 ${ordinal(state.position).toUpperCase()} PLACE`,
    w / 2, py + 56, 54, won ? '#ffe66d' : '#fdf6e3', 'center');
  text(ctx, `Coral Cay Circuit · ${formatTime(state.raceTime)}` +
    (state.bestLap ? ` · best lap ${formatTime(state.bestLap)}` : ''),
    w / 2, py + 102, 21, '#bfe6ef', 'center', 700);
  const order = rankByProgress(state.karts);
  order.forEach((kart, i) => {
    const ry = py + 148 + i * 40;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.2)';
      ctx.beginPath(); ctx.roundRect(px + 26, ry - 18, pw - 52, 36, 10); ctx.fill();
    }
    ctx.fillStyle = RACERS[kart.racerIndex].body;
    ctx.beginPath(); ctx.arc(px + 92, ry, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px + 92, ry, 13, 0, Math.PI * 2); ctx.stroke();
    text(ctx, ordinal(i + 1), px + 58, ry, 24, i === 0 ? '#ffe66d' : '#fdf6e3', 'center');
    text(ctx, kart.name, px + 122, ry, 24, kart.isPlayer ? '#ffe66d' : '#fdf6e3', 'left', 800);
    const gap = i === 0 ? '—' : `+${((order[0].distance - kart.distance) / 12000).toFixed(1)}s`;
    text(ctx, kart.finishedAt ? formatTime(kart.finishedAt) : gap,
      px + pw - 44, ry, 22, '#bfe6ef', 'right', 700);
  });
  state.buttons = [{ id: 'again', x: w / 2 - 170, y: py + ph - 76, w: 340, h: 56 }];
  const b = state.buttons[0];
  const hover = state.mouse.x > b.x && state.mouse.x < b.x + b.w &&
    state.mouse.y > b.y && state.mouse.y < b.y + b.h;
  ctx.fillStyle = hover ? '#ffb703' : '#fb8500';
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill();
  ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.stroke();
  text(ctx, '↻  RACE AGAIN', w / 2, b.y + b.h / 2 + 1, 27, '#2b1602', 'center');
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,16,36,0.5)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, '⏸ PAUSED', w / 2, h / 2 - 20, 64, '#fdf6e3', 'center');
  text(ctx, 'P to resume · R to restart', w / 2, h / 2 + 40, 26, '#bfe6ef', 'center', 700);
}
