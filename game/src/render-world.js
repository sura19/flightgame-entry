// render-world.js — everything outside the aircraft: golden-hour sky and sun, the low-poly
// archipelago mesh (sea, sand, paddy patchwork, forest, rock), harbour town, trees, clouds,
// the runway with its markings and PAPI lights, the glowing ring course, the mail bullseye
// and the plane's own shadow. One job: project the 3D world onto the canvas, far to near.

import { groundHeight, groundColour, onRunway, RUNWAY, MAIL_TARGET, TOWN, TREES, CLOUDS } from './terrain.js';
import { RINGS } from './missions.js';

/** Camera basis for chase or cockpit view; project(x,y,z) -> screen point or null if behind. */
export function makeCamera(f, mode, W, H) {
  const camPitch = mode === 'cockpit' ? f.pitch : f.pitch * 0.55 - 0.055;
  const camRoll = f.roll * (mode === 'cockpit' ? 0.85 : 0.38);
  const sh = Math.sin(f.heading), ch = Math.cos(f.heading);
  const back = mode === 'cockpit' ? 0 : 40;
  const cam = {
    x: f.x - sh * back,
    y: f.y + (mode === 'cockpit' ? 2.2 : 14),
    z: f.z - ch * back,
  };
  const fwd = { x: sh * Math.cos(camPitch), y: Math.sin(camPitch), z: ch * Math.cos(camPitch) };
  let right = { x: ch, y: 0, z: -sh };
  let up = cross(fwd, right);
  const cr = Math.cos(camRoll), sr = Math.sin(camRoll);
  const r2 = { x: right.x * cr - up.x * sr, y: right.y * cr - up.y * sr, z: right.z * cr - up.z * sr };
  const u2 = { x: right.x * sr + up.x * cr, y: right.y * sr + up.y * cr, z: right.z * sr + up.z * cr };
  right = r2; up = u2;
  const focal = H * 0.98;
  return {
    cam, fwd,
    project(x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 9) return null;
      const cx = dx * right.x + dy * right.y + dz * right.z;
      const cy = dx * up.x + dy * up.y + dz * up.z;
      return { x: W / 2 + (cx / cz) * focal, y: H / 2 - (cy / cz) * focal, z: cz, s: focal / cz };
    },
  };
}

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function drawWorld(ctx, W, H, f, mission, camera, now) {
  drawSky(ctx, W, H, camera);
  drawGround(ctx, W, H, f, camera);
  drawRiverAndRoad(ctx, camera);
  drawTownAndTrees(ctx, camera);
  drawRunway(ctx, camera, f);
  drawMailTarget(ctx, camera, mission, now);
  drawRings(ctx, camera, mission, now);
  drawClouds(ctx, camera);
  drawShadow(ctx, camera, f);
  if (mission.parcel === 'falling' && mission.parcelPos) drawParcel(ctx, camera, mission.parcelPos);
}

function drawSky(ctx, W, H, camera) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b5d8f');
  g.addColorStop(0.38, '#6fa8c8');
  g.addColorStop(0.55, '#f2c48d');
  g.addColorStop(0.62, '#f7d9a8');
  g.addColorStop(0.66, '#3d7d99');
  g.addColorStop(1, '#1d5f7d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Low sun to the north-west: a warm disc with a halo, plus glitter path on the sea.
  const sun = camera.project(camera.cam.x - 5200, camera.cam.y + 1500, camera.cam.z + 7600);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, H * 0.42);
    halo.addColorStop(0, 'rgba(255,236,190,0.95)');
    halo.addColorStop(0.12, 'rgba(255,205,130,0.55)');
    halo.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, H * 0.035, 0, 7); ctx.fill();
  }
}

function drawGround(ctx, W, H, f, camera) {
  const step = 160, half = 4480;
  const cx = Math.round((f.x + Math.sin(f.heading) * 1900) / step) * step;
  const cz = Math.round((f.z + Math.cos(f.heading) * 1900) / step) * step;
  const n = Math.floor((half * 2) / step) + 1;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = groundHeight(cx - half + i * step, cz - half + j * step);
    }
  }
  const quads = [];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const x = cx - half + i * step, z = cz - half + j * step;
      const h00 = heights[j * n + i], h10 = heights[j * n + i + 1];
      const h01 = heights[(j + 1) * n + i], h11 = heights[(j + 1) * n + i + 1];
      const midH = (h00 + h10 + h01 + h11) / 4;
      const c = camera.project(x + step / 2, Math.max(midH, 0), z + step / 2);
      if (!c || c.x < -W * 0.7 || c.x > W * 1.7 || c.y < -H * 0.7 || c.y > H * 1.9) continue;
      quads.push({ x, z, h00, h10, h01, h11, midH, depth: c.z });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const pts = [
      camera.project(q.x, Math.max(q.h00, 0), q.z),
      camera.project(q.x + step, Math.max(q.h10, 0), q.z),
      camera.project(q.x + step, Math.max(q.h11, 0), q.z + step),
      camera.project(q.x, Math.max(q.h01, 0), q.z + step),
    ];
    if (pts.some((p) => !p)) continue;
    // Slope shading: faces tilted toward the north-west sun read brighter.
    const shade = Math.max(0.78, Math.min(1.22, 1 + ((q.h01 + q.h11 - q.h00 - q.h10) / step) * 0.55
      - ((q.h10 + q.h11 - q.h00 - q.h01) / step) * 0.3));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.closePath();
    ctx.fillStyle = groundColour(q.x + step / 2, q.z + step / 2, q.midH, shade);
    ctx.fill();
    if (q.depth > 2600) {  // golden haze swallows the far islands
      ctx.fillStyle = `rgba(247,205,155,${Math.min(0.55, (q.depth - 2600) / 7000)})`;
      ctx.fill();
    }
  }
}


/** A river winding down the home island and the coast road to town — landmarks to navigate by. */
function drawRiverAndRoad(ctx, camera) {
  const ribbon = (points, width, colour) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i], [x2, z2] = points[i + 1];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len * width / 2, nz = dx / len * width / 2;
      const y = (x, z) => Math.max(groundHeight(x, z), 0) + 1.6;
      poly(ctx, [
        camera.project(x1 + nx, y(x1, z1), z1 + nz), camera.project(x1 - nx, y(x1, z1), z1 - nz),
        camera.project(x2 - nx, y(x2, z2), z2 - nz), camera.project(x2 + nx, y(x2, z2), z2 + nz),
      ], colour);
    }
  };
  ribbon([[-850, 2900], [-680, 1700], [-980, 500], [-760, -650], [-1150, -2000], [-1350, -3300]], 64, '#2b8aa6');
  ribbon([[60, -60], [330, 30], [620, 190], [900, 420]], 17, '#cbb086');
}

function drawTownAndTrees(ctx, camera) {
  for (const t of TREES) {
    const base = camera.project(t.x, t.h, t.z);
    if (!base || base.z > 3200 || base.x < -60 || base.x > innerWidth + 60) continue;
    const s = t.s * base.s;
    if (s < 2.5) continue;
    ctx.strokeStyle = '#5d4630';
    ctx.lineWidth = Math.max(1, s * 0.07);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - s * 0.55); ctx.stroke();
    if (t.palm) {
      ctx.strokeStyle = '#3f7d3a';
      ctx.lineWidth = Math.max(1, s * 0.06);
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (0.08 + k * 0.21);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y - s * 0.55);
        ctx.quadraticCurveTo(base.x + Math.cos(a) * s * 0.4, base.y - s * 0.55 - Math.sin(a) * s * 0.34,
          base.x + Math.cos(a) * s * 0.62, base.y - s * 0.55 - Math.sin(a) * s * 0.12);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#35663a';
      ctx.beginPath();
      ctx.moveTo(base.x - s * 0.34, base.y - s * 0.3);
      ctx.lineTo(base.x, base.y - s * 1.15);
      ctx.lineTo(base.x + s * 0.34, base.y - s * 0.3);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const b of TOWN) {
    const corners = [[-b.w / 2, -b.d / 2], [b.w / 2, -b.d / 2], [b.w / 2, b.d / 2], [-b.w / 2, b.d / 2]];
    const g = Math.min(...corners.map(([dx, dz]) => groundHeight(b.x + dx, b.z + dz))) - 3;
    const top = corners.map(([dx, dz]) => camera.project(b.x + dx, g + b.h, b.z + dz));
    const bot = corners.map(([dx, dz]) => camera.project(b.x + dx, g, b.z + dz));
    const ridge = camera.project(b.x, g + b.h * 1.38, b.z);
    if (top.some((p) => !p) || bot.some((p) => !p) || !ridge || top[0].z > 4200) continue;
    const walls = ['#e3d0aa', '#d9bd8f', '#cdb28a', '#e8dcc0'];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      ctx.fillStyle = walls[k];
      ctx.beginPath();
      ctx.moveTo(bot[k].x, bot[k].y); ctx.lineTo(bot[k2].x, bot[k2].y);
      ctx.lineTo(top[k2].x, top[k2].y); ctx.lineTo(top[k].x, top[k].y);
      ctx.closePath(); ctx.fill();
      // Pitched roof: each eave rises to the ridge point.
      ctx.fillStyle = b.roof;
      ctx.beginPath();
      ctx.moveTo(top[k].x, top[k].y); ctx.lineTo(top[k2].x, top[k2].y); ctx.lineTo(ridge.x, ridge.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  return true;
}

function drawRunway(ctx, camera, f) {
  const { x, z0, z1, halfWidth, elev } = RUNWAY;
  const y = elev + 0.6;
  // Asphalt in segments so perspective and the far end read correctly.
  for (let z = z0; z < z1; z += 92) {
    poly(ctx, [
      camera.project(x - halfWidth, y, z), camera.project(x + halfWidth, y, z),
      camera.project(x + halfWidth, y, z + 92), camera.project(x - halfWidth, y, z + 92),
    ], '#3c4148');
  }
  // Apron and the little terminal by the town side.
  poly(ctx, [
    camera.project(x + halfWidth, y, -140), camera.project(x + 190, y, -140),
    camera.project(x + 190, y, 170), camera.project(x + halfWidth, y, 170),
  ], '#565b61');
  // Threshold stripes, centreline dashes and edge lines.
  for (let i = 0; i < 8; i++) {
    const sx = x - halfWidth + 6 + i * ((halfWidth * 2 - 12) / 8);
    poly(ctx, [
      camera.project(sx, y + 0.2, z0 + 14), camera.project(sx + 4.4, y + 0.2, z0 + 14),
      camera.project(sx + 4.4, y + 0.2, z0 + 74), camera.project(sx, y + 0.2, z0 + 74),
    ], '#f4f1e6');
  }
  for (let z = z0 + 110; z < z1 - 40; z += 92) {
    poly(ctx, [
      camera.project(x - 1.6, y + 0.2, z), camera.project(x + 1.6, y + 0.2, z),
      camera.project(x + 1.6, y + 0.2, z + 46), camera.project(x - 1.6, y + 0.2, z + 46),
    ], '#f4f1e6');
  }
  for (const side of [-1, 1]) {
    const a = camera.project(x + side * (halfWidth - 2), y + 0.2, z0);
    const b = camera.project(x + side * (halfWidth - 2), y + 0.2, z1);
    if (a && b) {
      ctx.strokeStyle = 'rgba(244,241,230,0.85)';
      ctx.lineWidth = Math.max(1, a.s * 1.4);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Amber edge lights.
    for (let z = z0; z <= z1; z += 115) {
      const p = camera.project(x + side * (halfWidth + 4), y + 1.6, z);
      if (!p) continue;
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.s * 1.7), 0, 7); ctx.fill();
    }
  }
  // Runway number, readable on approach.
  const num = camera.project(x, y + 0.3, z0 + 150);
  if (num && num.z > 380 && num.z < 2600) {
    ctx.fillStyle = 'rgba(244,241,230,0.92)';
    ctx.font = `700 ${Math.min(46, Math.max(9, num.s * 34))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', num.x, num.y);
  }
  // PAPI: four lights beside the threshold, red/white by glidepath.
  const dist = Math.hypot(f.x - x, f.z - (z0 + 220));
  const glide = dist > 60 ? Math.atan2(f.y - elev, dist) * 180 / Math.PI : 3;
  const reds = glide < 2.2 ? 4 : glide < 2.8 ? 3 : glide < 3.4 ? 2 : glide < 4 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    const p = camera.project(x - halfWidth - 16 - i * 9, y + 2, z0 + 220);
    if (!p) continue;
    ctx.fillStyle = i < reds ? '#ff4444' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.s * 2.4), 0, 7); ctx.fill();
  }
  // Windsock: orange cone streaming in the sea breeze.
  const pole = camera.project(x + halfWidth + 42, y, z0 + 300);
  const top = camera.project(x + halfWidth + 42, y + 17, z0 + 300);
  const tip = camera.project(x + halfWidth + 42 + 15, y + 15, z0 + 306);
  if (pole && top && tip) {
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, pole.s * 1.2);
    ctx.beginPath(); ctx.moveTo(pole.x, pole.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = '#ff7a33';
    ctx.beginPath(); ctx.moveTo(top.x, top.y - 3); ctx.lineTo(tip.x, tip.y); ctx.lineTo(top.x, top.y + 3);
    ctx.closePath(); ctx.fill();
  }
}

function drawMailTarget(ctx, camera, mission, now) {
  const { x, z, radius } = MAIL_TARGET;
  const gy = groundHeight(x, z) + 0.8;
  for (let ring = 3; ring >= 0; ring--) {
    const r = radius * (ring + 1) / 4;
    const pts = [];
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * Math.PI * 2;
      pts.push(camera.project(x + Math.cos(a) * r, gy, z + Math.sin(a) * r));
    }
    poly(ctx, pts, ring % 2 ? '#f4f1e6' : '#c93b2e');
  }
  // Beacon column so the meadow can be found from miles out.
  const base = camera.project(x, gy, z);
  const top = camera.project(x, gy + 330, z);
  if (base && top && mission.index === 1) {
    const grad = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
    grad.addColorStop(0, 'rgba(255,190,70,0.4)');
    grad.addColorStop(1, 'rgba(255,190,70,0)');
    ctx.fillStyle = grad;
    const w = Math.max(3, base.s * 26);
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y); ctx.lineTo(base.x + w, base.y);
    ctx.lineTo(top.x + w * 0.25, top.y); ctx.lineTo(top.x - w * 0.25, top.y);
    ctx.closePath(); ctx.fill();
  }
  if (base && base.z < 2600 && mission.index === 1) {
    ctx.fillStyle = '#fff7e0';
    ctx.font = `700 ${Math.max(11, Math.min(30, base.s * 30))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('MAIL DROP', base.x, base.y - Math.max(14, base.s * 60));
  }
}

function drawRings(ctx, camera, mission, now) {
  for (let i = 0; i < RINGS.length; i++) {
    const [x, y, z, r] = RINGS[i];
    // Rings face the pilot flying the course: axis from where you come from to where you go.
    const prev = i === 0 ? [0, 300, 250] : RINGS[i - 1];
    const next = i === RINGS.length - 1 ? [0, 200, 0] : RINGS[i + 1];
    let axis = { x: next[0] - prev[0], y: next[1] - prev[1], z: next[2] - prev[2] };
    const al = Math.hypot(axis.x, axis.y, axis.z) || 1;
    axis = { x: axis.x / al, y: axis.y / al, z: axis.z / al };
    const u0 = Math.abs(axis.y) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    let u = cross(axis, u0);
    const ul = Math.hypot(u.x, u.y, u.z) || 1;
    u = { x: u.x / ul, y: u.y / ul, z: u.z / ul };
    const v = cross(axis, u);
    const centre = camera.project(x, y, z);
    if (!centre || centre.z > 9000) continue;
    const isNext = mission.index === 0 && mission.ring === i;
    const passed = mission.index === 0 && i < mission.ring;
    const pulse = isNext ? 1 + Math.sin(now * 4) * 0.035 : 1;
    ctx.beginPath();
    let started = false;
    for (let k = 0; k <= 44; k++) {
      const a = k / 44 * Math.PI * 2;
      const p = camera.project(
        x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r * pulse,
        y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r * pulse,
        z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r * pulse);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = passed ? 'rgba(90,220,140,0.4)'
      : isNext ? '#ffc93c' : 'rgba(110,220,255,0.55)';
    ctx.lineWidth = Math.max(2.5, centre.s * (isNext ? 7.5 : 4.5));
    ctx.shadowColor = isNext ? 'rgba(255,180,40,0.9)' : 'transparent';
    ctx.shadowBlur = isNext ? 22 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (centre.z < 5200) {
      ctx.fillStyle = isNext ? '#ffe9a8' : 'rgba(220,245,255,0.8)';
      ctx.font = `800 ${Math.max(12, Math.min(34, centre.s * 46))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y - r * centre.s - 10);
    }
  }
}

function drawClouds(ctx, camera) {
  const sorted = CLOUDS.map((c) => ({ c, p: camera.project(c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p.z < 11000)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of sorted) {
    const w = c.s * p.s;
    if (w < 14) continue;
    ctx.fillStyle = 'rgba(255,244,226,0.82)';
    for (const [dx, dy, rx, ry] of [[0, 0, 0.42, 0.2], [-0.3, 0.06, 0.3, 0.15], [0.32, 0.05, 0.32, 0.16], [0.02, -0.13, 0.28, 0.18], [-0.14, -0.09, 0.22, 0.14]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + dx * w, p.y + dy * w, rx * w, ry * w, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(244,183,140,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.1, w * 0.46, w * 0.1, 0, 0, 7);
    ctx.fill();
  }
}

function drawShadow(ctx, camera, f) {
  const g = Math.max(groundHeight(f.x, f.z), 0);
  const p = camera.project(f.x + 14, g + 1.2, f.z + 6);
  if (!p) return;
  const agl = f.y - g;
  const r = Math.max(4, p.s * 17) * (1 + agl / 900);
  ctx.fillStyle = `rgba(20,35,30,${Math.max(0.05, 0.34 - agl / 1600)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, 7);
  ctx.fill();
}

function drawParcel(ctx, camera, pos) {
  const p = camera.project(pos.x, pos.y, pos.z);
  if (!p) return;
  const s = Math.max(5, p.s * 7);
  ctx.strokeStyle = 'rgba(255,247,224,0.9)';
  ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 1.25, Math.PI, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - s * 1.25, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x + s * 1.25, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = '#b5523c';
  ctx.fillRect(p.x - s * 0.55, p.y, s * 1.1, s * 0.85);
  ctx.fillStyle = '#f4e3bb';
  ctx.fillRect(p.x - s * 0.55, p.y + s * 0.34, s * 1.1, s * 0.18);
}
