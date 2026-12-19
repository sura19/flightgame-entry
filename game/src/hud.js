// hud.js — everything the pilot reads at a glance: big ALT / SPD / HDG chips, the active
// mission and next target with a direction arrow, fuel and damage bars, score and clock,
// a radar minimap of the archipelago, warnings, the mission menu and control hints.
// One job: readable in a thumbnail, never covering the aircraft or the runway ahead.

import { FT, KT, headingDeg } from './flight-model.js';
import { MISSIONS, nextTarget, RINGS } from './missions.js';
import { RUNWAY, MAIL_TARGET } from './terrain.js';
import { roundRect } from './instruments.js';

const INK = '#fff7e0';
const CHIP = 'rgba(16,32,44,0.72)';

export function drawHud(ctx, W, H, g) {
  const { f, mission, now } = g;
  const s = Math.min(W, H) / 720;
  drawFlightChips(ctx, s, f);
  drawMissionPill(ctx, W, s, f, mission, now);
  drawStatusBars(ctx, W, s, f, mission, now, g);
  drawMinimap(ctx, W, H, s, f, mission, g.mode);
  drawControlsHint(ctx, H, s, g);
  if (f.message && now < f.messageUntil) banner(ctx, W, H, s, f.message);
  if (f.stall) warning(ctx, W, H, s, 'STALL — nose down, add power', '#ff5544');
  else if (f.fuel < 14 && !f.crashed) warning(ctx, W, H, s, 'LOW FUEL — land at Arunika Field to refuel', '#ffb84d');
  else if (f.overspeed) warning(ctx, W, H, s, 'OVERSPEED — throttle back', '#ff5544');
  if (g.menu) drawMenu(ctx, W, H, s, mission);
  if (g.paused) overlay(ctx, W, H, s, 'PAUSED', 'P to resume · R to restart the sortie');
  if (f.crashed) overlay(ctx, W, H, s, 'DOWN', 'R to roll a fresh plane out of the hangar');
}

function chip(ctx, x, y, w, h, s) {
  ctx.fillStyle = CHIP;
  roundRect(ctx, x, y, w, h, 12 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.4)';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
}

function drawFlightChips(ctx, s, f) {
  const items = [
    ['ALT', `${Math.round(Math.max(0, f.y * FT)).toLocaleString('en-US')}`, 'ft'],
    ['SPD', `${Math.round(f.speed * KT)}`, 'kt'],
    ['HDG', `${String(Math.round(headingDeg(f))).padStart(3, '0')}°`, ''],
  ];
  items.forEach(([label, value, unit], i) => {
    const x = 16 * s + i * 148 * s, y = 14 * s;
    chip(ctx, x, y, 138 * s, 62 * s, s);
    ctx.fillStyle = '#ffc93c';
    ctx.font = `800 ${13 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 12 * s, y + 20 * s);
    ctx.fillStyle = INK;
    ctx.font = `800 ${30 * s}px ui-monospace, monospace`;
    ctx.fillText(value, x + 12 * s, y + 52 * s);
    if (unit) {
      const valueWidth = ctx.measureText(value).width;
      ctx.fillStyle = 'rgba(255,247,224,0.75)';
      ctx.font = `700 ${14 * s}px system-ui, sans-serif`;
      ctx.fillText(unit, x + 20 * s + valueWidth, y + 52 * s);
    }
  });
  // Throttle lever readout under the chips — the pilot always knows the power setting.
  const x = 16 * s, y = 86 * s;
  chip(ctx, x, y, 284 * s, 34 * s, s);
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${12.5 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('THR', x + 10 * s, y + 22 * s);
  bar(ctx, x + 52 * s, y + 10 * s, 168 * s, 14 * s, f.throttle, '#57b96a', s);
  ctx.fillStyle = INK;
  ctx.font = `800 ${15 * s}px ui-monospace, monospace`;
  ctx.fillText(`${Math.round(f.throttle * 100)}%`, x + 228 * s, y + 23 * s);
  if (f.flaps) {
    ctx.fillStyle = '#8fd8ff';
    ctx.font = `800 ${12.5 * s}px system-ui, sans-serif`;
    ctx.fillText('FLAPS', x + 296 * s, y + 22 * s);
  }
}

function drawMissionPill(ctx, W, s, f, mission, now) {
  const w = 470 * s, x = (W - w) / 2, y = 14 * s;
  chip(ctx, x, y, w, 62 * s, s);
  ctx.textAlign = 'center';
  if (mission.index < 0) {
    ctx.fillStyle = '#ffc93c';
    ctx.font = `800 ${19 * s}px system-ui, sans-serif`;
    ctx.fillText('✉ ARUNIKA POST — ISLAND MAIL', W / 2, y + 27 * s);
    ctx.fillStyle = INK;
    ctx.font = `600 ${14.5 * s}px system-ui, sans-serif`;
    ctx.fillText('Pick a sortie:  1 Ring Course · 2 Mail Drop · 3 Precision Landing', W / 2, y + 50 * s);
    return;
  }
  const m = MISSIONS[mission.index];
  const target = nextTarget(mission);
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${18 * s}px system-ui, sans-serif`;
  ctx.fillText(`${mission.done ? '✓' : '✉'} ${m.name.toUpperCase()}`, W / 2, y + 26 * s);
  ctx.fillStyle = INK;
  ctx.font = `700 ${15.5 * s}px system-ui, sans-serif`;
  if (mission.done) {
    ctx.fillText(mission.result, W / 2, y + 50 * s);
  } else if (target) {
    const dx = target.x - f.x, dz = target.z - f.z;
    const dist = Math.hypot(dx, dz);
    const bearing = Math.atan2(dx, dz);
    let rel = bearing - f.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
    const arrow = arrows[Math.round(((rel * 180 / Math.PI) + 360) % 360 / 45) % 8];
    const distText = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
    ctx.fillText(`${arrow} ${target.label} · ${distText}`, W / 2, y + 50 * s);
  } else {
    ctx.fillText(m.brief, W / 2, y + 50 * s);
  }
}

function drawStatusBars(ctx, W, s, f, mission, now, g) {
  const w = 238 * s, x = W - w - 16 * s, y = 14 * s;
  chip(ctx, x, y, w, 96 * s, s);
  ctx.textAlign = 'left';
  ctx.font = `800 ${12.5 * s}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffc93c';
  ctx.fillText('FUEL', x + 12 * s, y + 21 * s);
  bar(ctx, x + 62 * s, y + 10 * s, 116 * s, 14 * s, f.fuel / 100,
    f.fuel < 18 ? '#ff5544' : '#57b96a', s);
  ctx.fillStyle = INK;
  ctx.font = `800 ${14 * s}px ui-monospace, monospace`;
  ctx.fillText(`${Math.round(f.fuel)}%`, x + 186 * s, y + 22 * s);
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${12.5 * s}px system-ui, sans-serif`;
  ctx.fillText('HULL', x + 12 * s, y + 45 * s);
  bar(ctx, x + 62 * s, y + 34 * s, 116 * s, 14 * s, 1 - f.damage / 100,
    f.damage > 55 ? '#ff5544' : f.damage > 25 ? '#ffb84d' : '#57b96a', s);
  ctx.fillStyle = INK;
  ctx.font = `800 ${14 * s}px ui-monospace, monospace`;
  ctx.fillText(`${Math.round(100 - f.damage)}%`, x + 186 * s, y + 46 * s);
  const elapsed = mission.index >= 0 ? Math.max(0, now - mission.startedAt) : 0;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  ctx.fillStyle = INK;
  ctx.font = `800 ${16 * s}px ui-monospace, monospace`;
  ctx.fillText(`SCORE ${mission.score}`, x + 12 * s, y + 76 * s);
  ctx.textAlign = 'right';
  ctx.fillText(`${mm}:${ss}`, x + w - 12 * s, y + 76 * s);
  if (g.audioMuted) {
    ctx.fillStyle = 'rgba(255,247,224,0.7)';
    ctx.font = `700 ${12 * s}px system-ui, sans-serif`;
    ctx.fillText('MUTED (M)', x + w - 12 * s, y + 122 * s);
  }
}

function bar(ctx, x, y, w, h, frac, colour, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

function drawMinimap(ctx, W, H, s, f, mission, mode) {
  const r = 76 * s, cx = W - r - 18 * s;
  const cy = mode === 'cockpit' ? H * 0.70 - r - 14 * s : H - r - 18 * s;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.fillStyle = 'rgba(18,64,88,0.88)';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 6200;   // metres -> px, north up
  const px = (x) => cx + x * scale;
  const pz = (z) => cy - z * scale;
  // Islands as soft blobs, home field and meadow marked.
  const islands = [[0, 0, 2100], [2600, 1900, 1500], [-2900, 2300, 1700], [3300, -2500, 1300],
    [-3100, -2700, 1500], [900, 4400, 1800], [-700, -5000, 1250]];
  ctx.fillStyle = 'rgba(127,174,76,0.85)';
  for (const [x, z, rad] of islands) {
    ctx.beginPath(); ctx.arc(px(x), pz(z), rad * scale, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(px(RUNWAY.x), pz(RUNWAY.z0));
  ctx.lineTo(px(RUNWAY.x), pz(RUNWAY.z1));
  ctx.stroke();
  ctx.fillStyle = '#ff5544';
  ctx.beginPath(); ctx.arc(px(MAIL_TARGET.x), pz(MAIL_TARGET.z), 5 * s, 0, 7); ctx.fill();
  if (mission.index === 0) {
    RINGS.forEach(([x, , z], i) => {
      ctx.fillStyle = i === mission.ring ? '#ffc93c' : i < mission.ring ? '#57b96a' : 'rgba(143,216,255,0.8)';
      ctx.beginPath(); ctx.arc(px(x), pz(z), (i === mission.ring ? 6 : 4) * s, 0, 7); ctx.fill();
    });
  }
  // The plane, rotated to heading.
  ctx.translate(px(f.x), pz(f.z));
  ctx.rotate(f.heading);
  ctx.fillStyle = '#fff7e0';
  ctx.strokeStyle = '#b5523c';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, -11 * s); ctx.lineTo(8 * s, 8 * s); ctx.lineTo(0, 4 * s); ctx.lineTo(-8 * s, 8 * s);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 16 * s);
}

function drawControlsHint(ctx, H, s, g) {
  if (g.menu) return;
  ctx.fillStyle = 'rgba(16,32,44,0.55)';
  roundRect(ctx, 14 * s, 128 * s, 292 * s, 62 * s, 10 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,247,224,0.92)';
  ctx.font = `600 ${12.5 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('W/S throttle · ←→↑↓ or mouse steer', 24 * s, 152 * s);
  ctx.fillText('F flaps · Space drop · B brake · C camera', 24 * s, 170 * s);
  ctx.fillText('1/2/3 sortie · P pause · R restart · M mute', 24 * s, 188 * s);
}

/** Clickable mission rows on the menu card; main.js hit-tests clicks against these. */
export function menuButtons(W, H) {
  const s = Math.min(W, H) / 720;
  const w = 452 * s, x = 34 * s, y = H * 0.30;
  return MISSIONS.map((m, i) => ({
    index: i, x: x + 18 * s, y: y + (118 + i * 74) * s, w: w - 36 * s, h: 62 * s,
  }));
}

function drawMenu(ctx, W, H, s, mission) {
  const w = 452 * s, x = 34 * s, y = H * 0.30, h = 372 * s;
  ctx.fillStyle = 'rgba(14,30,42,0.86)';
  roundRect(ctx, x, y, w, h, 18 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,60,0.65)';
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${30 * s}px system-ui, sans-serif`;
  ctx.fillText('✉ ARUNIKA POST', x + 22 * s, y + 44 * s);
  ctx.fillStyle = INK;
  ctx.font = `600 ${15.5 * s}px system-ui, sans-serif`;
  ctx.fillText('One mail plane, one archipelago, golden hour.', x + 22 * s, y + 70 * s);
  ctx.fillText('Fuel and hull carry between sorties — fly smart.', x + 22 * s, y + 92 * s);
  for (const b of menuButtons(W, H)) {
    const m = MISSIONS[b.index];
    ctx.fillStyle = 'rgba(255,247,224,0.10)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,160,0.45)';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    ctx.fillStyle = '#ffc93c';
    ctx.font = `800 ${19 * s}px system-ui, sans-serif`;
    ctx.fillText(`${m.key} · ${m.name}`, b.x + 14 * s, b.y + 26 * s);
    const best = mission.best[m.id];
    if (best) {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,247,224,0.8)';
      ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
      ctx.fillText(`best ${best}`, b.x + b.w - 14 * s, b.y + 26 * s);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = INK;
    ctx.font = `600 ${13.5 * s}px system-ui, sans-serif`;
    ctx.fillText(['Thread 8 gold rings in order, against the clock.',
      'Drop the parcel on the Kala Bay bullseye (Space).',
      'On final for runway 36 — flaps, 65 kt, grease it.'][b.index], b.x + 14 * s, b.y + 48 * s);
  }
  ctx.fillStyle = 'rgba(255,247,224,0.85)';
  ctx.font = `600 ${13 * s}px system-ui, sans-serif`;
  ctx.fillText('Or press Enter and take off free: W/S throttle, arrows/mouse steer,', x + 22 * s, y + h - 34 * s);
  ctx.fillText('F flaps, Space drop, C camera. Land on the strip to refuel.', x + 22 * s, y + h - 14 * s);
}

function banner(ctx, W, H, s, text) {
  ctx.font = `700 ${17 * s}px system-ui, sans-serif`;
  const w = Math.min(W * 0.8, ctx.measureText(text).width + 44 * s);
  const x = (W - w) / 2, y = H * 0.775;
  ctx.fillStyle = 'rgba(14,30,42,0.82)';
  roundRect(ctx, x, y, w, 40 * s, 20 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,60,0.6)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y + 27 * s);
}

function warning(ctx, W, H, s, text, colour) {
  ctx.font = `800 ${19 * s}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 48 * s;
  const x = (W - w) / 2, y = 92 * s;
  ctx.fillStyle = 'rgba(60,14,10,0.85)';
  roundRect(ctx, x, y, w, 42 * s, 12 * s);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  ctx.fillStyle = '#ffe2d8';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y + 28 * s);
}

function overlay(ctx, W, H, s, title, sub) {
  ctx.fillStyle = 'rgba(10,22,32,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc93c';
  ctx.font = `800 ${54 * s}px system-ui, sans-serif`;
  ctx.fillText(title, W / 2, H * 0.42);
  ctx.fillStyle = INK;
  ctx.font = `700 ${18 * s}px system-ui, sans-serif`;
  ctx.fillText(sub, W / 2, H * 0.42 + 40 * s);
}
