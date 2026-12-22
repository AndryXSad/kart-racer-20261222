// Coral Cay Circuit: the track is a ribbon of short segments, each with a
// curve (how hard it bends) and a height. The renderer projects this ribbon;
// the race logic only ever asks "which segment is this distance on?".

export const SEG_LEN = 200;          // world units per segment
export const ROAD_HALF = 2200;       // half the road width, world units
export const RUMBLE = 3;             // segments per colour band
export const TOTAL_LAPS = 3;

const LENGTH = { none: 0, short: 25, medium: 50, long: 80 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 20, medium: 40, high: 60 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],        // roadside decoration: {img, offset, worldW}
    itemLanes: null,    // lanes holding a floating item box, or null
    boostPad: false,    // glowing chevron pad on the asphalt
    shortcut: false,    // packed-sand strip: cutting here costs no speed
    clip: 0,
    fog: 0,
    looped: false,
    colorBand: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter),
      easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave),
      easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addStraight(segments, n = LENGTH.medium) { addRoad(segments, n, n, n, CURVE.none, HILL.none); }
function addHill(segments, n, height) { addRoad(segments, n, n, n, CURVE.none, height); }
function addCurve(segments, n, curve, height) { addRoad(segments, n, n, n, curve, height); }
function addSCurves(segments) {
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.none);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, -HILL.medium);
}

// A lap of Coral Cay: start straight past the grandstand, a climb to the
// lighthouse bend, S-curves through the palm grove, a fast downhill with a
// sand shortcut on the inside, then the harbour hairpin back to the line.
export function buildTrack() {
  const segments = [];
  addStraight(segments, LENGTH.short);                       // start / finish
  addCurve(segments, LENGTH.medium, CURVE.easy, HILL.low);   // harbour sweep
  addHill(segments, LENGTH.medium, HILL.medium);             // climb
  addCurve(segments, LENGTH.long, CURVE.medium, HILL.low);   // lighthouse bend
  addStraight(segments, LENGTH.short);
  addSCurves(segments);                                      // palm grove
  addCurve(segments, LENGTH.long, -CURVE.hard, -HILL.medium);// downhill left
  addStraight(segments, LENGTH.medium);                      // boost straight
  addCurve(segments, LENGTH.medium, CURVE.hard, HILL.none);  // hairpin
  addHill(segments, LENGTH.short, -HILL.low);
  addCurve(segments, LENGTH.medium, -CURVE.easy, HILL.none);

  // Close the loop smoothly: ease the final heights back to the start height.
  const total = segments.length;
  const drop = lastY(segments) / total;
  for (let i = 0; i < total; i++) {
    segments[i].p1.world.y -= drop * i;
    segments[i].p2.world.y -= drop * (i + 1);
  }
  segments[total - 1].p2.world.y = 0;

  decorate(segments);
  return segments;
}

function decorate(segments) {
  const total = segments.length;
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    // Item box rows: five boxes across the road, six times per lap.
    if (i % 360 === 200) seg.itemLanes = [-0.72, -0.36, 0, 0.36, 0.72];
    // Boost pads on the fast straight and out of the hairpin.
    if (i % 360 === 290 || i % 360 === 291) seg.boostPad = true;
    // The sand shortcut hugs the inside of the downhill left-hander.
    if (i > total * 0.58 && i < total * 0.66) seg.shortcut = true;
  }
}

export function trackLength(segments) { return segments.length * SEG_LEN; }

export function segmentAt(segments, z) {
  const len = trackLength(segments);
  const wrapped = ((z % len) + len) % len;
  return segments[Math.floor(wrapped / SEG_LEN) % segments.length];
}

// The minimap outline: a stylised plan of Coral Cay Circuit — start
// straight along the bottom, harbour sweep up the right, the hairpin at
// the top, S-curves back down the middle. Sampled with a closed
// Catmull-Rom spline so kart dots glide smoothly around it.
export function minimapOutline(segments) {
  const control = [
    [0.16, 0.86], [0.52, 0.93], [0.84, 0.84], [0.94, 0.60],
    [0.79, 0.43], [0.89, 0.22], [0.68, 0.07], [0.45, 0.16],
    [0.29, 0.33], [0.43, 0.52], [0.21, 0.61], [0.07, 0.74],
  ];
  const pts = [];
  const n = control.length;
  const per = Math.max(8, Math.floor(segments.length / n));
  for (let i = 0; i < n; i++) {
    const p0 = control[(i + n - 1) % n], p1 = control[i];
    const p2 = control[(i + 1) % n], p3 = control[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const catmull = (a, b, c, d) => 0.5 * (
        2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 +
        (-a + 3 * b - 3 * c + d) * t3);
      pts.push({
        x: catmull(p0[0], p1[0], p2[0], p3[0]),
        y: catmull(p0[1], p1[1], p2[1], p3[1]),
      });
    }
  }
  return pts;
}
