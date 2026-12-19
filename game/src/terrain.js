// terrain.js — the archipelago itself: island heights, the home runway, the mail-drop meadow,
// the town and every scattered tree, all from fixed seeds so the world is the same every flight.
// One job: answer "how high is the ground here, and what colour is it?" for physics and drawing.

// World axes: x = east, z = north, y = up, all in metres. Heading 0 flies north (+z).
export const RUNWAY = { x: 0, z0: -460, z1: 460, halfWidth: 30, elev: 14, name: 'Arunika Field' };
export const MAIL_TARGET = { x: 2550, z: 1650, radius: 90, name: 'Kala Bay meadow' };

// Island humps: centre, peak height above the sea floor offset, radius.
const ISLANDS = [
  [0, 0, 300, 2500],        // home island, flattened around the runway below
  [2600, 1900, 400, 1750],  // Kala Bay, east — mail meadow on its shore
  [-2900, 2300, 680, 1950], // big western peak
  [3300, -2500, 420, 1550], // south-east isle
  [-3100, -2700, 500, 1750],
  [900, 4400, 760, 2150],   // northern high island
  [-700, -5000, 340, 1500],
  [5200, 300, 380, 1300],
  [-5400, -300, 430, 1400],
];

function hills(x, z) {
  return Math.sin(x * 0.0016 + z * 0.0009) * 26
    + Math.sin(x * 0.0042 - z * 0.0031) * 13
    + Math.sin((x + z) * 0.009) * 5;
}

/** Ground height in metres at (x, z). Negative is sea floor; the water sits at y = 0. */
export function groundHeight(x, z) {
  let h = -38;
  for (const [cx, cz, peak, r] of ISLANDS) {
    const dx = x - cx, dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r * 9) h += peak * Math.exp(-d2 / (2 * r * r * 0.36));
  }
  if (h > 4) h += hills(x, z) * Math.min(1, h / 160);
  // Flatten a shelf for the runway strip and its apron so landings read fairly.
  const rz = Math.max(RUNWAY.z0 - 260, Math.min(RUNWAY.z1 + 260, z));
  const rd = Math.hypot(x - RUNWAY.x, z - rz);
  if (rd < 620) {
    const t = Math.max(0, (rd - 240) / 380);
    h = RUNWAY.elev + (h - RUNWAY.elev) * t * t;
  }
  // Flatten the mail meadow the same way, a little higher up its island's shore.
  const md = Math.hypot(x - MAIL_TARGET.x, z - MAIL_TARGET.z);
  if (md < 760) {
    const t = Math.max(0, (md - 240) / 520);
    h = 46 + (h - 46) * t * t;
  }
  // Carve the approach/departure corridor along the runway centreline so short final
  // looks down a coastal valley at the strip, never into a hillside.
  const cz2 = Math.max(RUNWAY.z0 - 2500, Math.min(RUNWAY.z1 + 1500, z));
  const cd = Math.hypot(x - RUNWAY.x, z - cz2);
  if (cd < 560 && (z < RUNWAY.z0 - 200 || z > RUNWAY.z1 + 200)) {
    const target = z < RUNWAY.z0
      ? Math.max(2, RUNWAY.elev - (RUNWAY.z0 - z) * 0.006)
      : RUNWAY.elev + (z - RUNWAY.z1) * 0.03;
    const t = Math.max(0, (cd - 210) / 350);
    h = target + (h - target) * t * t;
  }
  return h;
}

export function onRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth + margin
    && z >= RUNWAY.z0 - margin && z <= RUNWAY.z1 + margin;
}

/** Deterministic 0..1 hash for patchwork fields and scatter — same world every load. */
export function hash2(a, b) {
  let n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const FIELD_GREENS = ['#7fae4c', '#93bd55', '#6d9c43', '#a8c25e', '#c9b458', '#86a94e'];

/** Colour of one ground cell, by height and use: sea, sand, rice-paddy patchwork, forest, rock. */
export function groundColour(x, z, h, shade) {
  let c;
  if (h < -6) c = hash2(Math.floor(x / 360), Math.floor(z / 360)) > 0.5 ? '#1d6f8e' : '#1a6887';
  else if (h < 1.5) c = '#2b8aa6';                    // shallows
  else if (h < 7) c = '#e6cf9a';                      // sand
  else if (h < 95) {                                  // paddy / field patchwork near the coast
    const cell = hash2(Math.floor(x / 420), Math.floor(z / 420));
    c = FIELD_GREENS[Math.floor(cell * FIELD_GREENS.length) % FIELD_GREENS.length];
    if (hash2(Math.floor(x / 140), Math.floor(z / 140)) > 0.86) c = '#4e7d3a'; // tree lines
  } else if (h < 240) c = hash2(Math.floor(x / 300), Math.floor(z / 300)) > 0.45 ? '#4a7a3c' : '#557f42';
  else if (h < 430) c = '#6d7a52';                    // high scrub
  else c = '#8b8378';                                 // bare rock near the peaks
  return shadeColour(c, shade * (0.93 + hash2(Math.floor(x / 200), Math.floor(z / 200)) * 0.14));
}

function shadeColour(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

/** The little harbour town east of the runway: fixed plots, heights and roof colours. */
export const TOWN = (() => {
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const gx = 380 + (i % 8) * 95 + hash2(i, 7) * 40;
    const gz = -420 + Math.floor(i / 8) * 165 + hash2(i, 13) * 60;
    houses.push({ x: gx, z: gz, w: 34 + hash2(i, 3) * 26, d: 30 + hash2(i, 5) * 22,
      h: 16 + hash2(i, 11) * 30, roof: ['#b5523c', '#9c4a34', '#c46a44', '#7d5a43'][i % 4] });
  }
  return houses;
})();

/** Scattered palms and pines; the renderer culls by distance, physics ignores them. */
export const TREES = (() => {
  const trees = [];
  for (let i = 0; i < 520; i++) {
    const x = (hash2(i, 21) - 0.5) * 13000;
    const z = (hash2(i, 23) - 0.5) * 13000;
    const h = groundHeight(x, z);
    if (h > 9 && h < 300 && !onRunway(x, z, 130)) {
      trees.push({ x, z, h, s: 13 + hash2(i, 29) * 15, palm: h < 60 });
    }
  }
  return trees;
})();

/** Clouds drifting at fixed spots; drawn as soft billboards, never collided with. */
export const CLOUDS = (() => {
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: (hash2(i, 31) - 0.5) * 15000,
      z: (hash2(i, 37) - 0.5) * 15000,
      y: 780 + hash2(i, 41) * 460,
      s: 220 + hash2(i, 43) * 340,
    });
  }
  return clouds;
})();
