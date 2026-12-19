// aircraft.js — the Arunika Post mail plane herself, drawn as a detailed vector aircraft:
// cream-and-red livery, glass canopy, struts, spatted wheels, a blurred propeller disc and
// registration PK-ARU on the wing. Chase view shows her from behind-above, banking and
// pitching with the controls; cockpit view shows the cowl, prop arc and windshield frame.

/** Chase view: the whole aircraft in frame, centred low so the world ahead stays visible. */
export function drawAircraftChase(ctx, W, H, f) {
  const s = Math.min(W, H) / 720 * 0.9;           // design unit at 720p
  const cx = W / 2;
  const cy = H * 0.615 + f.pitch * H * 0.16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * 0.92);
  ctx.scale(s, s);
  const buffet = f.stall ? Math.sin(f.propAngle * 7) * 2.2 : 0;
  ctx.translate(0, buffet);

  // Propeller disc at the far end of the fuselage, blades a translucent blur.
  ctx.save();
  ctx.translate(0, -118);
  ctx.fillStyle = 'rgba(40,36,32,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 66, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(60,52,44,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 66, 0, 0, 7); ctx.stroke();
  ctx.rotate(0);
  ctx.fillStyle = 'rgba(52,44,38,0.55)';
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate(f.propAngle + k * Math.PI);
    ctx.beginPath(); ctx.ellipse(0, -36, 7.5, 34, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Main wing: long, slightly dihedral, red tips, aileron lines, registration.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, -34, side * 268, 6);
    grad.addColorStop(0, '#f3e7cf');
    grad.addColorStop(0.78, '#ecd9b8');
    grad.addColorStop(0.8, '#c93b2e');
    grad.addColorStop(1, '#a92f24');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 16, -46);
    ctx.lineTo(side * 262, -16);
    ctx.quadraticCurveTo(side * 276, -8, side * 264, 2);
    ctx.lineTo(side * 20, 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,86,52,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 150, -27); ctx.lineTo(side * 152, 7);
    ctx.moveTo(side * 214, -21); ctx.lineTo(side * 215, 4);
    ctx.stroke();
    // Navigation light: red port, green starboard.
    ctx.fillStyle = side < 0 ? '#ff4444' : '#39e07a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(side * 266, -7, 4.5, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    // Wing strut down to the fuselage.
    ctx.strokeStyle = '#8a6b4a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 108, -4); ctx.lineTo(side * 24, 62); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(90,58,36,0.85)';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save(); ctx.translate(-128, -6); ctx.rotate(0.045); ctx.fillText('PK-ARU', 0, 0); ctx.restore();
  ctx.save(); ctx.translate(128, -6); ctx.rotate(-0.045); ctx.fillText('ARUNIKA', 0, 0); ctx.restore();

  // Flaps droop when selected — the pilot can see the configuration change.
  if (f.flaps) {
    ctx.fillStyle = '#d9c49c';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 26, 15); ctx.lineTo(side * 142, 8);
      ctx.lineTo(side * 142, 24); ctx.lineTo(side * 26, 30);
      ctx.closePath(); ctx.fill();
    }
  }

  // Fuselage: tapered body from spinner (far) to tail (near), red cheatline.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#d8c39e');
  body.addColorStop(0.5, '#f7ecd4');
  body.addColorStop(1, '#cbb086');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.quadraticCurveTo(27, -104, 30, -52);
  ctx.quadraticCurveTo(33, 18, 25, 96);
  ctx.quadraticCurveTo(19, 138, 0, 146);
  ctx.quadraticCurveTo(-19, 138, -25, 96);
  ctx.quadraticCurveTo(-33, 18, -30, -52);
  ctx.quadraticCurveTo(-27, -104, 0, -128);
  ctx.fill();
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath();
  ctx.moveTo(-29, -18); ctx.quadraticCurveTo(0, -4, 29, -18);
  ctx.lineTo(27, 4); ctx.quadraticCurveTo(0, 17, -27, 4);
  ctx.closePath(); ctx.fill();
  // Engine cowl + spinner.
  ctx.fillStyle = '#b5523c';
  ctx.beginPath(); ctx.ellipse(0, -112, 19, 24, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3e7cf';
  ctx.beginPath(); ctx.ellipse(0, -124, 7, 11, 0, 0, 7); ctx.fill();

  // Glass canopy with a sky reflection and the pilot's headrest.
  const glass = ctx.createLinearGradient(-18, -84, 18, -30);
  glass.addColorStop(0, '#bfe6f2');
  glass.addColorStop(0.55, '#5d93ad');
  glass.addColorStop(1, '#33566b');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.quadraticCurveTo(19, -78, 18, -48);
  ctx.quadraticCurveTo(17, -26, 0, -22);
  ctx.quadraticCurveTo(-17, -26, -18, -48);
  ctx.quadraticCurveTo(-19, -78, 0, -86);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,34,0.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-7, -66, 5, 13, 0.35, 0, 7); ctx.fill();
  ctx.fillStyle = '#6d4a32';
  ctx.beginPath(); ctx.ellipse(0, -30, 8, 7, 0, 0, 7); ctx.fill();

  // Tail: horizontal stabiliser and tall red fin with the post horn mark.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ecd9b8';
    ctx.beginPath();
    ctx.moveTo(side * 8, 112);
    ctx.lineTo(side * 104, 128);
    ctx.quadraticCurveTo(side * 112, 134, side * 102, 140);
    ctx.lineTo(side * 10, 140);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c93b2e';
    ctx.beginPath();
    ctx.moveTo(side * 84, 124); ctx.lineTo(side * 104, 128);
    ctx.quadraticCurveTo(side * 112, 134, side * 102, 140);
    ctx.lineTo(side * 84, 138);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath();
  ctx.moveTo(-5, 138);
  ctx.quadraticCurveTo(-7, 82, 0, 58);
  ctx.quadraticCurveTo(8, 84, 6, 138);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('✉', 0, 108);

  // Spatted main wheels and tail wheel — gear is fixed, as on a proper bush mail plane.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 18, 34); ctx.lineTo(side * 46, 88); ctx.stroke();
    ctx.fillStyle = '#b5523c';
    ctx.beginPath(); ctx.ellipse(side * 50, 96, 13, 24, side * 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath(); ctx.ellipse(side * 50, 112, 10, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8c39e';
    ctx.beginPath(); ctx.arc(side * 50, 112, 4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.ellipse(0, 148, 6, 8, 0, 0, 7); ctx.fill();

  // Exhaust shimmer and a wisp of slipstream when the engine works hard.
  if (f.throttle > 0.55) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 30, -88);
      ctx.quadraticCurveTo(side * 44, -10, side * 34, 92);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Cockpit view: windshield frame, cowl and prop arc; the panel is drawn by instruments.js. */
export function drawCockpitFrame(ctx, W, H, f) {
  const s = Math.min(W, H) / 720;
  // Prop arc sweeping the top of the cowl.
  ctx.save();
  ctx.translate(W / 2, H * 0.78);
  ctx.fillStyle = 'rgba(40,36,32,0.13)';
  ctx.beginPath(); ctx.ellipse(0, -H * 0.3, 18 * s, H * 0.30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(52,44,38,0.34)';
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate(0, -H * 0.3);
    ctx.rotate(f.propAngle + k * Math.PI);
    ctx.beginPath(); ctx.ellipse(0, -H * 0.14, 7 * s, H * 0.14, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Engine cowl nose.
  const cowl = ctx.createLinearGradient(W / 2 - 130 * s, 0, W / 2 + 130 * s, 0);
  cowl.addColorStop(0, '#9c4230');
  cowl.addColorStop(0.5, '#c95f43');
  cowl.addColorStop(1, '#8a3a2a');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150 * s, H);
  ctx.quadraticCurveTo(W / 2 - 120 * s, H * 0.66, W / 2, H * 0.635);
  ctx.quadraticCurveTo(W / 2 + 120 * s, H * 0.66, W / 2 + 150 * s, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3e7cf';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.608, 15 * s, 10 * s, 0, 0, 7); ctx.fill();
  // Windshield pillars and top frame — the view is framed, never blocked.
  ctx.fillStyle = '#3a2e26';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + side * W * 0.5, H);
    ctx.lineTo(W / 2 + side * W * 0.5, 0);
    ctx.lineTo(W / 2 + side * (W * 0.5 - 16 * s), 0);
    ctx.lineTo(W / 2 + side * (W * 0.435), H * 0.72);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, W, 20 * s);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ARUNIKA POST · PK-ARU', W / 2, 15 * s);
}
