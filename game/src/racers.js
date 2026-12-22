// The eight racers of Coral Cay. You are the teal kart at the back of the
// grid; the other seven have names, colours, ears and driving temperaments.

export const RACERS = [
  { name: 'YOU',     body: '#0e9594', accent: '#ffd166', helmet: '#0e9594', ears: 'fin',    skill: 1.0,  laneBias: 0 },
  { name: 'PICO',    body: '#e63946', accent: '#fdf6e3', helmet: '#e63946', ears: 'pointy', skill: 0.985, laneBias: -0.25 },
  { name: 'WREN',    body: '#4361ee', accent: '#ffd166', helmet: '#3a0ca3', ears: 'round',  skill: 0.978, laneBias: 0.3 },
  { name: 'SAFFRON', body: '#fb8500', accent: '#023047', helmet: '#ffb703', ears: 'pointy', skill: 0.972, laneBias: 0 },
  { name: 'BODO',    body: '#6a4c93', accent: '#ffca3a', helmet: '#6a4c93', ears: 'horns',  skill: 0.966, laneBias: -0.4 },
  { name: 'LUMA',    body: '#ef476f', accent: '#ffffff', helmet: '#ef476f', ears: 'round',  skill: 0.960, laneBias: 0.42 },
  { name: 'KIKO',    body: '#06d6a0', accent: '#073b4c', helmet: '#06d6a0', ears: 'fin',    skill: 0.954, laneBias: -0.15 },
  { name: 'TANSY',   body: '#ffd60a', accent: '#9d4edd', helmet: '#ff8500', ears: 'horns',  skill: 0.948, laneBias: 0.18 },
];

// Grid slots behind the start line, two abreast. The player starts last:
// seven karts to hunt down is the whole game.
export function gridSlot(index) {
  const row = Math.floor(index / 2);
  const col = index % 2;
  return {
    distance: -520 - row * 1080 - col * 540,
    lane: col === 0 ? -0.42 : 0.42,
  };
}

// Player takes the last slot; rivals fill the front rows in roster order.
export function startingGrid() {
  const order = [1, 2, 3, 4, 5, 6, 7, 0];
  return order.map((racerIndex, slot) => ({
    racerIndex,
    ...gridSlot(slot),
  }));
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// Race position from total progress (distance including laps). Ties go to
// whoever reached the distance first, which sorting stability approximates.
export function rankByProgress(karts) {
  return [...karts].sort((a, b) => b.distance - a.distance);
}

export function lapOf(distance, lapLength, totalLaps) {
  if (distance < 0) return 1;
  return Math.min(totalLaps, Math.floor(distance / lapLength) + 1);
}
