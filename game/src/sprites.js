// Every picture in the game is painted here, once, onto offscreen canvases:
// karts seen from behind, palms, the grandstand, the lighthouse, item boxes.
// No image files, no downloads — just paths, gradients and a steady hand.

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// A kart from behind: fat rear tyres, a spoiler, the driver's helmet and
// ears, twin exhausts and a number plate. `lean` is baked at draw time by
// rotating the whole sprite, so one painting serves every steering angle.
export function paintKart(body, accent, helmet, ears, number) {
  const c = canvas(380, 320), x = c.getContext('2d');
  // ground shadow
  x.fillStyle = 'rgba(20,24,40,0.35)';
  x.beginPath(); x.ellipse(190, 296, 158, 22, 0, 0, Math.PI * 2); x.fill();
  // rear tyres
  for (const side of [-1, 1]) {
    const tx = 190 + side * 128;
    const tyre = x.createLinearGradient(tx - 42, 0, tx + 42, 0);
    tyre.addColorStop(0, '#171a24'); tyre.addColorStop(0.5, '#3a4054'); tyre.addColorStop(1, '#14161f');
    x.fillStyle = tyre; rr(x, tx - 44, 196, 88, 102, 26); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 4; i++) { rr(x, tx - 38, 212 + i * 22, 76, 7, 3); x.fill(); }
    x.fillStyle = accent; x.beginPath(); x.arc(tx, 248, 20, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#20242f'; x.beginPath(); x.arc(tx, 248, 9, 0, Math.PI * 2); x.fill();
  }
  // chassis and rear bodywork
  const shell = x.createLinearGradient(0, 150, 0, 292);
  shell.addColorStop(0, shade(body, 1.25)); shell.addColorStop(0.55, body); shell.addColorStop(1, shade(body, 0.62));
  x.fillStyle = shell;
  x.beginPath();
  x.moveTo(78, 288); x.quadraticCurveTo(70, 206, 118, 182);
  x.quadraticCurveTo(190, 158, 262, 182);
  x.quadraticCurveTo(310, 206, 302, 288);
  x.quadraticCurveTo(190, 306, 78, 288); x.fill();
  x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 4; x.stroke();
  // racing stripe over the tail
  x.fillStyle = accent;
  x.beginPath();
  x.moveTo(168, 292); x.quadraticCurveTo(174, 214, 182, 176);
  x.lineTo(198, 176); x.quadraticCurveTo(206, 214, 212, 292);
  x.quadraticCurveTo(190, 298, 168, 292); x.fill();
  // seat back and headrest
  x.fillStyle = '#232733'; rr(x, 138, 128, 104, 92, 26); x.fill();
  x.fillStyle = shade(body, 0.8); rr(x, 150, 140, 80, 66, 20); x.fill();
  // driver arms to the wheel
  x.strokeStyle = shade(helmet, 0.75); x.lineWidth = 26; x.lineCap = 'round';
  x.beginPath(); x.moveTo(146, 168); x.quadraticCurveTo(112, 186, 104, 214); x.stroke();
  x.beginPath(); x.moveTo(234, 168); x.quadraticCurveTo(268, 186, 276, 214); x.stroke();
  // helmet with ears poking out
  x.fillStyle = shade(helmet, 0.85);
  if (ears === 'pointy') {
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(190 + s * 30, 62); x.lineTo(190 + s * 62, 6); x.lineTo(190 + s * 66, 70);
      x.closePath(); x.fill();
      x.fillStyle = '#ffb7c9';
      x.beginPath();
      x.moveTo(190 + s * 42, 56); x.lineTo(190 + s * 58, 24); x.lineTo(190 + s * 60, 60);
      x.closePath(); x.fill(); x.fillStyle = shade(helmet, 0.85);
    }
  } else if (ears === 'round') {
    for (const s of [-1, 1]) { x.beginPath(); x.arc(190 + s * 46, 52, 22, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#ffd9a8';
    for (const s of [-1, 1]) { x.beginPath(); x.arc(190 + s * 46, 52, 11, 0, Math.PI * 2); x.fill(); }
  } else if (ears === 'horns') {
    x.strokeStyle = '#f4e3c2'; x.lineWidth = 15;
    for (const s of [-1, 1]) {
      x.beginPath(); x.moveTo(190 + s * 44, 66);
      x.quadraticCurveTo(190 + s * 84, 44, 190 + s * 78, 8); x.stroke();
    }
  } else if (ears === 'fin') {
    x.fillStyle = accent;
    x.beginPath(); x.moveTo(190, 2); x.quadraticCurveTo(214, 44, 202, 78);
    x.lineTo(178, 78); x.quadraticCurveTo(166, 44, 190, 2); x.fill();
  }
  const helm = x.createRadialGradient(166, 66, 12, 190, 96, 74);
  helm.addColorStop(0, shade(helmet, 1.35)); helm.addColorStop(1, shade(helmet, 0.72));
  x.fillStyle = helm;
  x.beginPath(); x.arc(190, 98, 58, Math.PI, 0); x.quadraticCurveTo(248, 150, 226, 156);
  x.lineTo(154, 156); x.quadraticCurveTo(132, 150, 132, 98); x.fill();
  x.fillStyle = accent; rr(x, 178, 40, 24, 96, 12); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.5)';
  x.beginPath(); x.ellipse(164, 76, 13, 22, -0.5, 0, Math.PI * 2); x.fill();
  // spoiler on two struts
  x.fillStyle = '#1d212e';
  rr(x, 118, 128, 14, 58, 5); x.fill(); rr(x, 248, 128, 14, 58, 5); x.fill();
  const wing = x.createLinearGradient(0, 104, 0, 140);
  wing.addColorStop(0, shade(accent, 1.2)); wing.addColorStop(1, shade(accent, 0.7));
  x.fillStyle = wing; rr(x, 62, 104, 256, 30, 14); x.fill();
  x.fillStyle = shade(accent, 0.55); rr(x, 62, 104, 26, 48, 10); x.fill(); rr(x, 292, 104, 26, 48, 10); x.fill();
  // exhausts and number plate
  for (const s of [-1, 1]) {
    x.fillStyle = '#454c5e'; rr(x, 190 + s * 66 - 17, 258, 34, 26, 8); x.fill();
    x.fillStyle = '#10131c'; x.beginPath(); x.ellipse(190 + s * 66, 271, 11, 8, 0, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = '#fdf6e3'; rr(x, 158, 226, 64, 46, 9); x.fill();
  x.strokeStyle = '#2b3040'; x.lineWidth = 4; rr(x, 158, 226, 64, 46, 9); x.stroke();
  x.fillStyle = '#232733'; x.font = '900 36px "Trebuchet MS", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(number), 190, 250);
  return c;
}

export function paintPalm(lean = 1, hue = '#2e9e5b') {
  const c = canvas(340, 460), x = c.getContext('2d');
  x.strokeStyle = '#8a5a33'; x.lineCap = 'round';
  x.lineWidth = 30;
  x.beginPath(); x.moveTo(170, 452);
  x.quadraticCurveTo(170 + lean * 26, 300, 170 + lean * 74, 148); x.stroke();
  x.strokeStyle = 'rgba(90,52,24,0.55)'; x.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const t = i / 6, px = 170 + lean * (10 + t * 62), py = 430 - t * 268;
    x.beginPath(); x.moveTo(px - 15, py); x.quadraticCurveTo(px, py + 9, px + 15, py); x.stroke();
  }
  const topX = 170 + lean * 78, topY = 140;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 1.15;
    const len = 138 - Math.abs(i - 4) * 9;
    const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * 0.55 + 58;
    x.strokeStyle = i % 2 ? hue : shade(hue, 0.78);
    x.lineWidth = 15;
    x.beginPath(); x.moveTo(topX, topY);
    x.quadraticCurveTo(topX + Math.cos(a) * len * 0.6, topY + Math.sin(a) * len * 0.42 - 26, ex, ey);
    x.stroke();
    x.lineWidth = 6;
    for (let j = 1; j <= 3; j++) {
      const t = j / 4, fx = topX + (ex - topX) * t, fy = topY + (ey - topY) * t - 14 * Math.sin(t * Math.PI);
      x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + 16, fy + 26); x.stroke();
      x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx - 16, fy + 26); x.stroke();
    }
  }
  x.fillStyle = '#6e4520';
  for (const [dx, dy] of [[-16, 12], [14, 16], [0, 28]]) {
    x.beginPath(); x.arc(topX + dx, topY + dy, 15, 0, Math.PI * 2); x.fill();
  }
  return c;
}

export function paintItemBox() {
  const c = canvas(170, 170), x = c.getContext('2d');
  const glow = x.createRadialGradient(85, 85, 8, 85, 85, 84);
  glow.addColorStop(0, 'rgba(255,236,160,0.85)');
  glow.addColorStop(0.55, 'rgba(255,190,80,0.28)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  x.fillStyle = glow; x.fillRect(0, 0, 170, 170);
  // a faceted crate: front face plus a lit top and side
  x.fillStyle = '#ff9d2e';
  x.beginPath(); x.moveTo(38, 58); x.lineTo(112, 58); x.lineTo(112, 132); x.lineTo(38, 132); x.closePath(); x.fill();
  x.fillStyle = '#ffc65c';
  x.beginPath(); x.moveTo(38, 58); x.lineTo(62, 34); x.lineTo(136, 34); x.lineTo(112, 58); x.closePath(); x.fill();
  x.fillStyle = '#e07b1a';
  x.beginPath(); x.moveTo(112, 58); x.lineTo(136, 34); x.lineTo(136, 108); x.lineTo(112, 132); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(120,52,0,0.55)'; x.lineWidth = 4;
  x.strokeRect(38, 58, 74, 74);
  x.fillStyle = '#fff3cf'; x.font = '900 56px "Trebuchet MS", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('?', 75, 98);
  x.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [sx, sy, r] of [[30, 40, 5], [142, 70, 4], [120, 140, 5], [44, 146, 4]]) {
    x.beginPath();
    x.moveTo(sx, sy - r * 2.4); x.lineTo(sx + r, sy); x.lineTo(sx, sy + r * 2.4); x.lineTo(sx - r, sy);
    x.closePath(); x.fill();
  }
  return c;
}

export function paintCoconut() {
  const c = canvas(110, 110), x = c.getContext('2d');
  x.fillStyle = 'rgba(20,24,40,0.3)';
  x.beginPath(); x.ellipse(55, 98, 40, 9, 0, 0, Math.PI * 2); x.fill();
  const g = x.createRadialGradient(38, 34, 8, 55, 58, 48);
  g.addColorStop(0, '#a9713d'); g.addColorStop(1, '#5e3a17');
  x.fillStyle = g; x.beginPath(); x.arc(55, 56, 44, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#3c240d';
  for (const [dx, dy] of [[-14, -16], [14, -16], [0, 2]]) {
    x.beginPath(); x.arc(55 + dx, 56 + dy, 6, 0, Math.PI * 2); x.fill();
  }
  x.strokeStyle = 'rgba(60,36,13,0.6)'; x.lineWidth = 4;
  x.beginPath(); x.arc(55, 56, 34, 0.4, 2.4); x.stroke();
  return c;
}

export function paintSign(text, arrow) {
  const c = canvas(320, 300), x = c.getContext('2d');
  x.fillStyle = '#5d4023'; rr(x, 148, 150, 24, 146, 6); x.fill();
  const board = x.createLinearGradient(0, 30, 0, 170);
  board.addColorStop(0, '#0e7c86'); board.addColorStop(1, '#095863');
  x.fillStyle = board; rr(x, 14, 26, 292, 140, 20); x.fill();
  x.strokeStyle = '#fdf6e3'; x.lineWidth = 7; rr(x, 26, 38, 268, 116, 14); x.stroke();
  x.fillStyle = '#fdf6e3'; x.textAlign = 'center';
  x.font = '900 44px "Trebuchet MS", sans-serif';
  x.fillText(text, 160, 92);
  x.font = '900 52px "Trebuchet MS", sans-serif';
  x.fillText(arrow, 160, 146);
  return c;
}

export function paintGrandstand() {
  const c = canvas(900, 430), x = c.getContext('2d');
  x.fillStyle = '#31406b'; rr(x, 40, 120, 820, 300, 10); x.fill();
  const crowd = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f8f4e3', '#ff9d2e'];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < 46; i++) {
      x.fillStyle = crowd[Math.floor(rnd() * crowd.length)];
      x.beginPath();
      x.arc(72 + i * 17 + rnd() * 6, 168 + row * 34 + rnd() * 6, 7.5, 0, Math.PI * 2);
      x.fill();
    }
  }
  x.fillStyle = '#fdf6e3'; rr(x, 24, 396, 852, 26, 8); x.fill();
  // roof on posts, with a banner
  x.fillStyle = '#22304f';
  for (const px of [70, 300, 530, 800]) { rr(x, px, 60, 16, 80, 5); x.fill(); }
  const roof = x.createLinearGradient(0, 8, 0, 76);
  roof.addColorStop(0, '#ff7b54'); roof.addColorStop(1, '#e0522e');
  x.fillStyle = roof;
  x.beginPath(); x.moveTo(0, 78); x.lineTo(60, 14); x.lineTo(840, 14); x.lineTo(900, 78); x.closePath(); x.fill();
  x.fillStyle = '#fff8e6'; x.font = '900 40px "Trebuchet MS", sans-serif'; x.textAlign = 'center';
  x.fillText('CORAL CAY GRAND PRIX', 450, 62);
  // bunting
  for (let i = 0; i < 18; i++) {
    x.fillStyle = crowd[i % crowd.length];
    const bx = 44 + i * 46;
    x.beginPath(); x.moveTo(bx, 96); x.lineTo(bx + 34, 96); x.lineTo(bx + 17, 128); x.closePath(); x.fill();
  }
  return c;
}

export function paintLighthouse() {
  const c = canvas(280, 620), x = c.getContext('2d');
  x.fillStyle = '#7a6a58';
  x.beginPath(); x.moveTo(30, 620); x.quadraticCurveTo(140, 520, 250, 620); x.closePath(); x.fill();
  for (let i = 0; i < 6; i++) {
    const y0 = 150 + i * 66, w0 = 62 - i * 2;
    x.fillStyle = i % 2 ? '#f4efe2' : '#e0522e';
    x.beginPath();
    x.moveTo(140 - w0, y0 + 66); x.lineTo(140 - w0 + 5, y0);
    x.lineTo(140 + w0 - 5, y0); x.lineTo(140 + w0, y0 + 66);
    x.closePath(); x.fill();
  }
  x.fillStyle = '#22304f'; rr(x, 84, 128, 112, 26, 8); x.fill();
  x.fillStyle = '#ffe9a3'; rr(x, 106, 74, 68, 56, 10); x.fill();
  x.strokeStyle = '#22304f'; x.lineWidth = 7; rr(x, 106, 74, 68, 56, 10); x.stroke();
  x.fillStyle = '#22304f';
  x.beginPath(); x.moveTo(88, 78); x.lineTo(140, 22); x.lineTo(192, 78); x.closePath(); x.fill();
  x.fillStyle = '#31406b'; rr(x, 124, 470, 32, 54, 14); x.fill();
  return c;
}

export function paintTorch() {
  const c = canvas(130, 330), x = c.getContext('2d');
  x.fillStyle = '#5d4023'; rr(x, 56, 140, 18, 186, 7); x.fill();
  x.fillStyle = '#3c2a15';
  x.beginPath(); x.moveTo(28, 142); x.lineTo(102, 142); x.lineTo(84, 96); x.lineTo(46, 96); x.closePath(); x.fill();
  const flame = x.createRadialGradient(65, 62, 4, 65, 66, 62);
  flame.addColorStop(0, '#fff3b0'); flame.addColorStop(0.45, '#ffb703'); flame.addColorStop(1, 'rgba(251,105,20,0)');
  x.fillStyle = flame;
  x.beginPath();
  x.moveTo(65, 0); x.quadraticCurveTo(102, 58, 86, 96);
  x.quadraticCurveTo(65, 112, 44, 96); x.quadraticCurveTo(28, 58, 65, 0);
  x.fill();
  return c;
}

export function paintUmbrella(colour) {
  const c = canvas(300, 300), x = c.getContext('2d');
  x.strokeStyle = '#e8e2d2'; x.lineWidth = 9; x.lineCap = 'round';
  x.beginPath(); x.moveTo(150, 118); x.lineTo(178, 292); x.stroke();
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i % 2 ? '#fdf6e3' : colour;
    const a0 = Math.PI + (i / 6) * Math.PI, a1 = Math.PI + ((i + 1) / 6) * Math.PI;
    x.beginPath(); x.moveTo(150, 118);
    x.arc(150, 118, 142, a0, a1);
    x.closePath(); x.fill();
  }
  x.fillStyle = colour; x.beginPath(); x.arc(150, 112, 11, 0, Math.PI * 2); x.fill();
  return c;
}

export function paintRock() {
  const c = canvas(240, 170), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 30, 0, 170);
  g.addColorStop(0, '#9aa3b2'); g.addColorStop(1, '#5d6577');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(14, 164); x.lineTo(44, 74); x.lineTo(104, 34); x.lineTo(176, 52);
  x.lineTo(226, 116); x.lineTo(232, 164); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.35)';
  x.beginPath(); x.moveTo(104, 34); x.lineTo(176, 52); x.lineTo(150, 92); x.lineTo(92, 78); x.closePath(); x.fill();
  x.fillStyle = '#3f9e63';
  x.beginPath(); x.ellipse(120, 44, 52, 15, -0.12, 0, Math.PI * 2); x.fill();
  return c;
}

export function paintSailboat() {
  const c = canvas(260, 340), x = c.getContext('2d');
  x.strokeStyle = '#5d4023'; x.lineWidth = 8;
  x.beginPath(); x.moveTo(130, 30); x.lineTo(130, 282); x.stroke();
  x.fillStyle = '#fdf6e3';
  x.beginPath(); x.moveTo(140, 44); x.lineTo(140, 262); x.lineTo(232, 262); x.closePath(); x.fill();
  x.fillStyle = '#ff7b54';
  x.beginPath(); x.moveTo(120, 70); x.lineTo(120, 262); x.lineTo(44, 262); x.closePath(); x.fill();
  x.fillStyle = '#0e7c86';
  x.beginPath(); x.moveTo(22, 282); x.lineTo(238, 282); x.lineTo(204, 326); x.lineTo(58, 326); x.closePath(); x.fill();
  x.fillStyle = '#ffd166';
  x.beginPath(); x.moveTo(130, 30); x.lineTo(168, 42); x.lineTo(130, 56); x.closePath(); x.fill();
  return c;
}

// The start/finish gantry: two posts and a banner spanning the road,
// checkerboard trim along its foot. Painted wide and mostly transparent
// so karts drive clean underneath it.
export function paintGantry() {
  const c = canvas(1000, 470), x = c.getContext('2d');
  for (const px of [36, 928]) {
    const post = x.createLinearGradient(px, 0, px + 36, 0);
    post.addColorStop(0, '#31406b'); post.addColorStop(0.5, '#4a5d8f'); post.addColorStop(1, '#22304f');
    x.fillStyle = post; rr(x, px, 120, 36, 350, 8); x.fill();
    x.fillStyle = '#ffd166'; rr(x, px - 6, 452, 48, 18, 6); x.fill();
  }
  const banner = x.createLinearGradient(0, 18, 0, 150);
  banner.addColorStop(0, '#0e9594'); banner.addColorStop(1, '#0a6e6d');
  x.fillStyle = banner; rr(x, 18, 18, 964, 132, 22); x.fill();
  x.strokeStyle = '#fdf6e3'; x.lineWidth = 6; rr(x, 30, 30, 940, 108, 16); x.stroke();
  x.fillStyle = '#fdf6e3'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '900 64px "Trebuchet MS", sans-serif';
  x.fillText('🏁 CORAL CAY GRAND PRIX 🏁', 500, 86);
  // checkerboard trim
  for (let i = 0; i < 32; i++) {
    x.fillStyle = i % 2 ? '#232733' : '#fdf6e3';
    x.fillRect(30 + i * 29.4, 150, 29.4, 22);
  }
  return c;
}

// The whole roadside cast, painted once at load.
export function paintScenery() {
  return {
    palmA: paintPalm(1, '#2e9e5b'),
    palmB: paintPalm(-1, '#37b06a'),
    palmC: paintPalm(0.4, '#278a4e'),
    itemBox: paintItemBox(),
    coconut: paintCoconut(),
    signShortcut: paintSign('SHORTCUT', '⇢'),
    signBoost: paintSign('BOOST!', '▲▲'),
    signHairpin: paintSign('HAIRPIN', '↩'),
    grandstand: paintGrandstand(),
    lighthouse: paintLighthouse(),
    torch: paintTorch(),
    umbrellaA: paintUmbrella('#ef476f'),
    umbrellaB: paintUmbrella('#06d6a0'),
    rock: paintRock(),
    sailboat: paintSailboat(),
    gantry: paintGantry(),
  };
}
