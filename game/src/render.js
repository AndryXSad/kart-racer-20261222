// The pseudo-3D renderer. The track ribbon is projected segment by segment
// from the camera behind the player's kart; roadside sprites, item boxes and
// rival karts are painted far-to-near so nearer things overlap farther ones.

import { SEG_LEN, ROAD_HALF, segmentAt, trackLength } from './track.js';

export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_SEGMENTS = 120;

const COLOURS = {
  grassA: '#55b364', grassB: '#4aa75a',
  sandA: '#f2d492', sandB: '#ecc987',
  rumbleA: '#0e9594', rumbleB: '#fdf6e3',
  roadA: '#4b5064', roadB: '#454a5c',
  lane: '#f7ead1',
  fog: '255,214,165',
};

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_HALF * width / 2);
}

function overlap(x1, w1, x2, w2, pct = 1) {
  const half1 = w1 * pct / 2, half2 = w2 * pct / 2;
  return !(x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2);
}
export { overlap };

function drawSky(ctx, w, h, skyOffset, hillOffset, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#2f6fd0');
  sky.addColorStop(0.45, '#6fc3e7');
  sky.addColorStop(0.8, '#bfe6ef');
  sky.addColorStop(1, '#ffe3ae');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // sun with a warm halo, low over the sea
  const sunX = w * 0.78 - (skyOffset % w) * 0.12, sunY = h * 0.3;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,240,190,0.95)');
  halo.addColorStop(0.25, 'rgba(255,214,140,0.55)');
  halo.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();

  // drifting clouds, two parallax layers of soft ellipses
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const cloud = (cx, cy, s) => {
    for (const [dx, dy, r] of [[0, 0, 34], [-38, 8, 24], [40, 9, 26], [-14, -14, 26], [18, -12, 22]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 331 + 90 - skyOffset * 14 - time * 4) % (w + 360) + w + 360) % (w + 360) - 180;
    cloud(cx, 52 + (i % 3) * 46, 0.8 + (i % 4) * 0.22);
  }

  // distant volcano island and headlands on the horizon
  const horizon = h * 0.585;
  const shift = -(hillOffset * 30 % (w * 1.6));
  ctx.fillStyle = '#3d6e8f';
  for (const base of [shift - w * 0.4, shift + w * 1.2]) {
    ctx.beginPath();
    ctx.moveTo(base, horizon);
    ctx.lineTo(base + w * 0.16, horizon - h * 0.17);
    ctx.lineTo(base + w * 0.21, horizon - h * 0.135);
    ctx.lineTo(base + w * 0.27, horizon - h * 0.185);
    ctx.lineTo(base + w * 0.44, horizon);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(base + w * 0.245, horizon - h * 0.168);
    ctx.lineTo(base + w * 0.27, horizon - h * 0.185);
    ctx.lineTo(base + w * 0.295, horizon - h * 0.168);
    ctx.quadraticCurveTo(base + w * 0.27, horizon - h * 0.15, base + w * 0.245, horizon - h * 0.168);
    ctx.fill();
    ctx.fillStyle = '#3d6e8f';
  }
  ctx.fillStyle = '#4a8568';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= w; x += 80) {
    ctx.lineTo(x, horizon - 26 - 30 * Math.abs(Math.sin((x + hillOffset * 46) * 0.004)));
  }
  ctx.lineTo(w, horizon); ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, w, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const band = seg.colorBand;
  // ground: alternating grass, with a sandy apron hugging the road
  ctx.fillStyle = band ? COLOURS.grassA : COLOURS.grassB;
  ctx.fillRect(0, p2.y, w, p1.y - p2.y);
  const apron1 = p1.w * 1.32, apron2 = p2.w * 1.32;
  polygon(ctx, p1.x - apron1, p1.y, p1.x + apron1, p1.y,
    p2.x + apron2, p2.y, p2.x - apron2, p2.y, band ? COLOURS.sandA : COLOURS.sandB);
  // shortcut: a packed-sand strip spilling off the inside (left) edge
  if (seg.shortcut) {
    polygon(ctx, p1.x - p1.w * 2.15, p1.y, p1.x - p1.w * 0.98, p1.y,
      p2.x - p2.w * 0.98, p2.y, p2.x - p2.w * 2.15, p2.y,
      band ? '#f7e3ae' : '#f0d896');
  }
  // rumble strips, then asphalt
  const r1 = p1.w / 7, r2 = p2.w / 7;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y,
    p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, band ? COLOURS.rumbleA : COLOURS.rumbleB);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, band ? COLOURS.rumbleA : COLOURS.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, band ? COLOURS.roadA : COLOURS.roadB);

  if (seg.index <= 1) {
    // the start/finish checkerboard, eight squares across
    for (let i = 0; i < 8; i++) {
      if ((i + seg.index) % 2 === 0) continue;
      const a1 = p1.x - p1.w + (2 * p1.w * i) / 8, b1 = p1.x - p1.w + (2 * p1.w * (i + 1)) / 8;
      const a2 = p2.x - p2.w + (2 * p2.w * i) / 8, b2 = p2.x - p2.w + (2 * p2.w * (i + 1)) / 8;
      polygon(ctx, a1, p1.y, b1, p1.y, b2, p2.y, a2, p2.y, '#f8f4e3');
    }
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, 'rgba(20,22,34,0.18)');
  } else if (band) {
    // centre dashes on alternate bands
    const l1 = Math.max(1, p1.w / 64), l2 = Math.max(1, p2.w / 64);
    polygon(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, COLOURS.lane);
  }
  if (seg.boostPad) {
    // glowing chevrons: drive over the middle and light the fuse
    const glow = 0.55 + 0.35 * Math.sin(performance.now() / 140);
    ctx.fillStyle = `rgba(64,224,255,${glow})`;
    const c1 = p1.w * 0.52, c2 = p2.w * 0.52;
    polygon(ctx, p1.x - c1, p1.y, p1.x, p1.y - (p1.y - p2.y) * 0.9, p1.x + c1, p1.y,
      p1.x, p1.y - (p1.y - p2.y) * 0.35, ctx.fillStyle);
    polygon(ctx, p2.x - c2, p2.y + (p1.y - p2.y) * 0.55, p2.x, p2.y - (p1.y - p2.y) * 0.35,
      p2.x + c2, p2.y + (p1.y - p2.y) * 0.55, p2.x, p2.y + (p1.y - p2.y) * 0.9, ctx.fillStyle);
  }
}

function drawSprite(ctx, w, h, seg, img, offset, worldW, clipY, bob = 0, squashX = 1) {
  const scale = seg.p1.screen.scale;
  const destW = worldW * scale * w / 2;
  if (destW < 2) return null;
  const destH = destW * (img.height / img.width);
  const destX = seg.p1.screen.x + scale * offset * ROAD_HALF * w / 2 - destW / 2;
  const destY = seg.p1.screen.y - destH + bob * destH;
  const clipH = Math.max(0, clipY - destY);
  if (clipH <= 0) return null;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, clipY); ctx.clip();
  if (squashX !== 1) {
    ctx.translate(destX + destW / 2, 0);
    ctx.scale(squashX, 1);
    ctx.drawImage(img, -destW / 2, destY, destW, destH);
  } else {
    ctx.drawImage(img, destX, destY, destW, destH);
  }
  ctx.restore();
  return { x: destX, y: destY, w: destW, h: destH };
}

function drawKartSprite(ctx, w, h, seg, kart, img, time) {
  const bounce = Math.abs(Math.sin(time * 18 + kart.racerIndex * 2)) * 0.012 * (kart.speed / 12000);
  const box = drawSprite(ctx, w, h, seg, img, kart.lane, 1080, seg.clip, -bounce);
  if (!box) return;
  const cx = box.x + box.w / 2;
  // boost flames licking from the exhausts
  if (kart.boostT > 0 && box.w > 26) {
    for (const s of [-1, 1]) {
      const fx = cx + s * box.w * 0.175, fy = box.y + box.h * 0.86;
      const len = box.h * (0.34 + 0.14 * Math.sin(time * 42 + s));
      const flame = ctx.createLinearGradient(0, fy, 0, fy + len);
      flame.addColorStop(0, kart.starT > 0 ? '#ffe66d' : '#8be9ff');
      flame.addColorStop(0.5, kart.starT > 0 ? '#ff9d2e' : '#4361ee');
      flame.addColorStop(1, 'rgba(67,97,238,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(fx - box.w * 0.05, fy); ctx.lineTo(fx + box.w * 0.05, fy);
      ctx.lineTo(fx, fy + len); ctx.closePath(); ctx.fill();
    }
  }
  if (kart.shield && box.w > 30) {
    ctx.strokeStyle = 'rgba(120,220,255,0.9)';
    ctx.fillStyle = 'rgba(120,220,255,0.16)';
    ctx.lineWidth = Math.max(2, box.w * 0.02);
    ctx.beginPath();
    ctx.ellipse(cx, box.y + box.h * 0.52, box.w * 0.56, box.h * 0.52, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  if (kart.monsoonT > 0 && box.w > 34) {
    // the private raincloud, parked over the victim
    const cy = box.y - box.h * 0.16;
    ctx.fillStyle = '#46506e';
    for (const [dx, r] of [[-0.2, 0.17], [0, 0.23], [0.2, 0.17]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * box.w, cy, r * box.w, r * box.w * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(140,200,255,0.85)';
    ctx.lineWidth = Math.max(1.5, box.w * 0.012);
    for (let i = -2; i <= 2; i++) {
      const rx = cx + i * box.w * 0.13 + Math.sin(time * 9 + i) * 3;
      ctx.beginPath(); ctx.moveTo(rx, cy + box.h * 0.08); ctx.lineTo(rx - 4, cy + box.h * 0.3); ctx.stroke();
    }
  }
  // name tag once the kart is big enough to read
  if (box.w > 84) {
    ctx.font = `800 ${Math.max(12, box.w * 0.085)}px "Trebuchet MS", sans-serif`;
    const label = kart.name;
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(18,24,44,0.72)';
    ctx.beginPath(); ctx.roundRect(cx - tw / 2, box.y - box.h * 0.13, tw, box.w * 0.13, 8); ctx.fill();
    ctx.fillStyle = '#fdf6e3'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, box.y - box.h * 0.13 + box.w * 0.068);
  }
}

// Project the ribbon, paint the road, then everything standing on it.
export function drawWorld(ctx, w, h, state) {
  const { segments, player, time } = state;
  const lapLen = trackLength(segments);
  // The camera trails the kart by PLAYER_Z; `position` is the camera, and
  // the player's own segment sits PLAYER_Z ahead of it.
  const position = (((player.distance - PLAYER_Z) % lapLen) + lapLen) % lapLen;
  const baseSegment = segmentAt(segments, position);
  const basePercent = ((position % SEG_LEN) / SEG_LEN);
  const playerSegment = segmentAt(segments, position + PLAYER_Z);
  const playerPercent = (((position + PLAYER_Z) % SEG_LEN) / SEG_LEN);
  const playerY = playerSegment.p1.world.y +
    (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  drawSky(ctx, w, h, state.skyOffset, state.hillOffset, time);

  let maxY = h;
  let x = 0, dx = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_SEGMENTS, 2.2);
    seg.clip = maxY;
    const camZ = position - (seg.looped ? lapLen : 0);
    project(seg.p1, player.lane * ROAD_HALF - x, playerY + CAMERA_HEIGHT, camZ, w, h);
    project(seg.p2, player.lane * ROAD_HALF - x - dx, playerY + CAMERA_HEIGHT, camZ, w, h);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }
    drawSegment(ctx, w, seg);
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }

  // Which karts / coconuts stand on which visible segment this frame.
  const bySegment = new Map();
  const place = (distance, entry) => {
    const seg = segmentAt(segments, distance);
    if (!bySegment.has(seg.index)) bySegment.set(seg.index, []);
    bySegment.get(seg.index).push(entry);
  };
  for (const kart of state.karts) {
    // Karts well behind the player are behind the camera too; drawing them
    // would blow the sprite up to fill the screen.
    if (!kart.isPlayer && kart.distance - player.distance > -540) place(kart.distance, { kart });
  }
  for (const nut of state.coconuts) {
    if (nut.distance - player.distance > -540) place(nut.distance, { nut });
  }

  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    for (const deco of seg.sprites) {
      drawSprite(ctx, w, h, seg, deco.img, deco.offset, deco.worldW, seg.clip);
    }
    if (seg.itemLanes && state.boxReadyAt[seg.index] <= time) {
      const bob = Math.sin(time * 3.2 + seg.index) * 0.05 - 0.16;
      const spin = Math.abs(Math.cos(time * 2.4 + seg.index * 0.7)) * 0.75 + 0.25;
      for (const lane of seg.itemLanes) {
        drawSprite(ctx, w, h, seg, state.scenery.itemBox, lane, 620, seg.clip, bob, spin);
      }
    }
    const entries = bySegment.get(seg.index) || [];
    for (const entry of entries) {
      if (entry.nut) {
        drawSprite(ctx, w, h, seg, state.scenery.coconut, entry.nut.lane, 340, seg.clip);
      } else {
        drawKartSprite(ctx, w, h, seg, entry.kart,
          state.kartSprites[entry.kart.racerIndex], time);
      }
    }
    if (seg.fog > 0.04) {
      ctx.fillStyle = `rgba(${COLOURS.fog},${seg.fog * 0.82})`;
      ctx.fillRect(0, seg.p2.screen.y, w, seg.p1.screen.y - seg.p2.screen.y);
    }
  }

  drawPlayerKart(ctx, w, h, state);
  drawParticles(ctx, state);
}

function drawPlayerKart(ctx, w, h, state) {
  const { player, time } = state;
  const img = state.kartSprites[player.racerIndex];
  const speedPct = player.speed / 12000;
  const bounce = Math.abs(Math.sin(time * 16)) * 5 * speedPct +
    (state.offroad && player.speed > 600 ? Math.sin(time * 47) * 4 : 0);
  const kw = 392, kh = kw * img.height / img.width;
  const cx = w / 2 + state.steerLean * 26;
  const cy = h - kh * 0.52 - bounce;
  ctx.save();
  ctx.translate(cx, cy);
  const spinAngle = player.spinT > 0 ? (1.1 - player.spinT) * Math.PI * 2 : 0;
  ctx.rotate(state.steerLean * 0.07 + state.drift.angle + spinAngle);
  // boost flames behind the kart
  if (player.boostT > 0) {
    for (const s of [-1, 1]) {
      const fx = s * kw * 0.175, fy = kh * 0.34;
      const len = kh * (0.52 + 0.18 * Math.sin(time * 46 + s * 2));
      const flame = ctx.createLinearGradient(0, fy, 0, fy + len);
      flame.addColorStop(0, player.starT > 0 ? '#ffe66d' : '#a5f3fc');
      flame.addColorStop(0.45, player.starT > 0 ? '#ff8500' : '#4361ee');
      flame.addColorStop(1, 'rgba(67,97,238,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(fx - kw * 0.055, fy); ctx.lineTo(fx + kw * 0.055, fy);
      ctx.lineTo(fx + state.steerLean * -18, fy + len); ctx.closePath(); ctx.fill();
    }
  }
  ctx.drawImage(img, -kw / 2, -kh / 2, kw, kh);
  if (player.shield) {
    ctx.strokeStyle = 'rgba(120,220,255,0.95)';
    ctx.fillStyle = 'rgba(120,220,255,0.14)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, kh * 0.02, kw * 0.52, kh * 0.48, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-kw * 0.3, -kh * 0.3, 26, 13, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.colour;
    if (p.shape === 'rect') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.grow ? (2 - a) : 1), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
