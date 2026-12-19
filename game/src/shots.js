// shots.js — deterministic screenshot setups (?shot=cover|cockpit|mission|landing&seed=1).
// Each one places the real aircraft in a real gameplay state — same physics values, same
// renderer, same HUD — then freezes the clock so the four screenshots are reproducible.
// Nothing here draws anything; it only deals the pilot a good hand.

export function applyShot(g, name) {
  const f = g.f;
  g.menu = false;
  g.paused = false;
  g.frozen = true;
  g.now = 10;
  f.crashed = false;
  f.airborne = true;
  f.propAngle = 0.7;
  f.message = '';
  f.messageUntil = 0;

  if (name === 'cover') {
    // Chase view over the home island: runway ahead below, gold Ring 1 beyond it,
    // town to starboard, sea to port, instruments lit, gentle bank toward the ring.
    Object.assign(f, { x: -250, y: 300, z: -250, heading: 0.38, pitch: 0.045, roll: -0.16,
      speed: 47, throttle: 0.78, fuel: 82, damage: 6, flaps: false, vy: 2.1 });
    startMissionAt(g, 0, 0);
  } else if (name === 'cockpit') {
    // From the pilot's seat: full dashboard, yoke, cowl and prop arc, ring and runway ahead.
    Object.assign(f, { x: -60, y: 305, z: -420, heading: 0.24, pitch: 0.03, roll: 0.10,
      speed: 45, throttle: 0.74, fuel: 76, damage: 4, flaps: false, vy: 1.4 });
    g.mode = 'cockpit';
    startMissionAt(g, 0, 0);
  } else if (name === 'mission') {
    // Mail Drop with the tanks low: bullseye and beacon ahead on the Kala Bay shore,
    // parcel aboard — the fuel gauge is part of the decision.
    Object.assign(f, { x: 1850, y: 340, z: 1150, heading: 0.80, pitch: -0.02, roll: 0.18,
      speed: 44, throttle: 0.70, fuel: 17, damage: 12, flaps: false, vy: 0.4 });
    startMissionAt(g, 1, 0);
    g.mission.parcel = 'aboard';
    f.message = 'Parcel aboard — press Space over the bullseye, then nurse the fuel home.';
    f.messageUntil = 999;
  } else if (name === 'landing') {
    // Short final for runway 36: flaps down, 66 kt, threshold stripes and PAPI ahead.
    Object.assign(f, { x: -265, y: 82, z: -985, heading: 0.22, pitch: -0.045, roll: 0.14,
      speed: 34, throttle: 0.32, fuel: 58, damage: 9, flaps: true, vy: -1.6 });
    startMissionAt(g, 2, 0);
    f.message = 'Final — flaps down, 66 kt, aim past the numbers.';
    f.messageUntil = 999;
  }
  g.mission.score = name === 'cover' ? 0 : name === 'cockpit' ? 250 : name === 'mission' ? 700 : 1450;
}

function startMissionAt(g, index, ring) {
  g.mission.index = index;
  g.mission.ring = ring;
  g.mission.ringsDone = ring;
  g.mission.startedAt = g.now - 42;
  g.mission.done = false;
  g.mission.result = '';
}
