// missions.js — the three sorties the post office offers, and how each is scored.
// 1 Ring Course: thread the glowing rings in order against the clock.
// 2 Mail Drop: carry a parcel to the Kala Bay meadow and drop it on the bullseye.
// 3 Precision Landing: you start on final — put it on the numbers, gently.
// Fuel and damage carry between sorties, so every mission is also a decision about the next.

import { MAIL_TARGET, RUNWAY } from './terrain.js';

// Ring positions (x, y, z, radius): a tour of the archipelago that keeps turning the pilot.
export const RINGS = [
  [260, 330, 620, 120],
  [1500, 380, 2400, 110],
  [2900, 460, 1500, 110],
  [2400, 520, -300, 115],
  [900, 430, -1700, 110],
  [-1100, 480, -1900, 115],
  [-2500, 560, -500, 110],
  [-1700, 420, 1300, 115],
];

export const MISSIONS = [
  {
    id: 'rings', key: '1', name: 'Ring Course',
    brief: 'Thread all 8 rings in order. Gold is next; the clock is running.',
    start: { x: 0, y: 300, z: 250, heading: 0, speed: 46, throttle: 0.72 },
  },
  {
    id: 'mail', key: '2', name: 'Mail Drop',
    brief: `Drop the parcel on the ${MAIL_TARGET.name} bullseye with Space, then come home.`,
    start: { x: 0, y: 340, z: 250, heading: 0.5, speed: 46, throttle: 0.72 },
  },
  {
    id: 'landing', key: '3', name: 'Precision Landing',
    brief: 'You are on final for runway 36. Flaps (F), 65 kt, touch down past the numbers.',
    start: { x: -60, y: 150, z: -2350, heading: 0.03, speed: 34, throttle: 0.34, flaps: true },
  },
];

export function newMissionState() {
  return {
    index: -1,            // -1 = free flight / menu
    startedAt: 0, ring: 0, ringsDone: 0,
    parcel: 'none',       // 'aboard' | 'falling' | 'delivered' | 'lost'
    parcelPos: null, parcelVel: null,
    score: 0, best: { rings: 0, mail: 0, landing: 0 },
    done: false, result: '',
  };
}

/** Where the pilot should head next, for the HUD arrow and the minimap. */
export function nextTarget(m) {
  if (m.index === 0 && m.ring < RINGS.length) {
    const [x, y, z] = RINGS[m.ring];
    return { x, y, z, label: `Ring ${m.ring + 1}/${RINGS.length}` };
  }
  if (m.index === 1 && m.parcel === 'aboard') {
    return { x: MAIL_TARGET.x, y: 60, z: MAIL_TARGET.z, label: 'Mail bullseye' };
  }
  if (m.index === 1 && m.parcel === 'delivered') {
    return { x: RUNWAY.x, y: RUNWAY.elev, z: 0, label: 'Home runway' };
  }
  if (m.index === 2) return { x: RUNWAY.x, y: RUNWAY.elev, z: RUNWAY.z0 + 180, label: 'Touchdown zone' };
  return null;
}

/** Score a mail drop by how close the parcel lands to the bullseye centre. */
export function mailScore(distanceM) {
  if (distanceM <= 25) return { points: 1000, text: 'Bullseye! The Kala Bay postmaster weeps with joy.' };
  if (distanceM <= MAIL_TARGET.radius) return { points: 700, text: 'On the meadow — delivered, with style.' };
  if (distanceM <= 260) return { points: 350, text: 'Close. A goat will probably bring it in.' };
  return { points: 80, text: 'Delivered to the wilderness. The goats have your mail now.' };
}

/** Score a precision landing from the touchdown the flight model judged. */
export function landingScore(landing, z) {
  if (!landing || !landing.onStrip) return { points: 60, text: 'That was not the runway. The runway is the grey bit.' };
  const pastNumbers = z - RUNWAY.z0;   // metres beyond the threshold
  let points = 1000;
  points -= Math.max(0, landing.sinkFpm - 120) * 0.9;
  points -= Math.max(0, landing.kt - 66) * 9;
  points -= Math.abs(pastNumbers - 220) * 0.55;
  if (!landing.aligned) points -= 260;
  points = Math.max(80, Math.round(points));
  const text = points > 850 ? 'Textbook. Frame that landing.'
    : points > 600 ? 'A landing to be proud of.'
    : points > 350 ? 'Down in one piece — the mail survived.'
    : 'The plane is reusable. Mostly.';
  return { points, text };
}
