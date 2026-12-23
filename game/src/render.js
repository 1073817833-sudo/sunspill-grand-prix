// Canvas rendering: sunset sky and parallax coast, the segmented road,
// roadside sprites, prism boxes, boost pads, slicks, orbs and every kart
// drawn as a little vector machine in its racer's colours.

import { W, H, SEG_LEN, ROAD_W, CAM_H, PLAYER_Z, DRAW_DIST, FOG_DENSITY, clamp, lerp } from "./config.js";
import { project } from "./track.js";

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSky(ctx, theme, skyOffset, hillOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(0.42, theme.sky[1]);
  grad.addColorStop(0.74, theme.sky[2]);
  grad.addColorStop(1, theme.sky[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stars fading in at the top of the dusk.
  ctx.fillStyle = "rgba(255,244,220,0.8)";
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 173.3 - skyOffset * 14) % W + W) % W;
    const sy = (i * 47.7) % (H * 0.3);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - sy / (H * 0.34));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The sun, low and huge, with a halo.
  const sunX = W * 0.5 - skyOffset * 60;
  const sunY = H * 0.47;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, "rgba(255,214,140,0.85)");
  halo.addColorStop(0.35, "rgba(255,160,90,0.38)");
  halo.addColorStop(1, "rgba(255,140,90,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 250, sunY - 250, 500, 500);
  ctx.fillStyle = theme.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,170,90,0.55)";
  for (let i = 0; i < 4; i++) ctx.fillRect(sunX - 62, sunY + 14 + i * 13, 124, 4 + i * 2);

  // Sea glitter band, then two parallax headlands.
  ctx.fillStyle = theme.sea;
  ctx.fillRect(0, H * 0.5, W, H * 0.075);
  ctx.fillStyle = "rgba(255,220,160,0.5)";
  for (let i = 0; i < 26; i++) {
    const gx = ((i * 89.7 - skyOffset * 90 + time * 12) % W + W) % W;
    ctx.fillRect(gx, H * 0.512 + (i % 5) * 7, 16 + (i % 3) * 9, 2);
  }
  drawHeadland(ctx, theme.far, hillOffset * 0.4, H * 0.54, 46, 0.9);
  drawHeadland(ctx, theme.near, hillOffset, H * 0.565, 58, 1.7);
}

function drawHeadland(ctx, colour, offset, baseY, amp, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 24) {
    const t = (x + offset * 220) / 190;
    const y = baseY - Math.abs(Math.sin(t * seed)) * amp - Math.sin(t * 2.7 + seed) * amp * 0.28;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, theme, seg, x1, y1, w1, x2, y2, w2) {
  const c = seg.colour;
  ctx.fillStyle = theme.grass[c];
  ctx.fillRect(0, y2, W, y1 - y2);
  const r1 = w1 / 7.5, r2 = w2 / 7.5;
  const l1 = w1 / 42, l2 = w2 / 42;
  poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, theme.rumble[c]);
  poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, theme.rumble[c]);
  poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.startLine ? (c ? "#3d3a44" : "#494552") : theme.road[c]);
  if (seg.startLine) {
    // Chequered start line across the road.
    const rows = 2, cols = 8;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if ((r + col) % 2) continue;
        const t0 = col / cols, t1 = (col + 1) / cols;
        const ax = lerp(x1 - w1, x1 + w1, t0), bx = lerp(x1 - w1, x1 + w1, t1);
        const cx = lerp(x2 - w2, x2 + w2, t1), dx = lerp(x2 - w2, x2 + w2, t0);
        const yy1 = r === 0 ? y1 : (y1 + y2) / 2, yy2 = r === 0 ? (y1 + y2) / 2 : y2;
        poly(ctx, ax, yy1, bx, yy1, cx, yy2, dx, yy2, "#f6f2e8");
      }
    }
  } else if (c === 0) {
    const laneW1 = w1 * 2 / 3, laneW2 = w2 * 2 / 3;
    poly(ctx, x1 - laneW1 - l1 / 2, y1, x1 - laneW1 + l1 / 2, y1, x2 - laneW2 + l2 / 2, y2, x2 - laneW2 - l2 / 2, y2, theme.lane);
    poly(ctx, x1 + laneW1 - l1 / 2, y1, x1 + laneW1 + l1 / 2, y1, x2 + laneW2 + l2 / 2, y2, x2 + laneW2 - l2 / 2, y2, theme.lane);
    poly(ctx, x1 - l1 / 2, y1, x1 + l1 / 2, y1, x2 + l2 / 2, y2, x2 - l2 / 2, y2, "rgba(255,233,201,0.55)");
  }
  // Boost pads glow gold on the road surface.
  for (const pad of seg.pads) {
    const px1 = x1 + pad.offset * w1, px2 = x2 + pad.offset * w2;
    const pw1 = w1 * 0.3, pw2 = w2 * 0.3;
    poly(ctx, px1 - pw1, y1, px1 + pw1, y1, px2 + pw2, y2, px2 - pw2, y2, "rgba(255,190,60,0.85)");
    poly(ctx, px1 - pw1 * 0.55, y1, px1 + pw1 * 0.55, y1, px2 + pw2 * 0.55, y2, px2 - pw2 * 0.55, y2, "rgba(255,240,180,0.95)");
  }
  // Oil slicks: a dark rainbow sheen.
  for (const slick of seg.slicks) {
    const sx = x1 + slick.offset * w1;
    const sw = w1 * 0.34;
    ctx.fillStyle = "rgba(24,16,40,0.88)";
    ctx.beginPath(); ctx.ellipse(sx, (y1 + y2) / 2, sw, Math.max(2, (y1 - y2) * 0.7), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(120,90,255,0.35)";
    ctx.beginPath(); ctx.ellipse(sx - sw * 0.25, (y1 + y2) / 2, sw * 0.45, Math.max(1.5, (y1 - y2) * 0.4), 0, 0, Math.PI * 2); ctx.fill();
  }
}

// A kart seen from behind-above, drawn at (x, y) with pixel width w.
export function drawKart(ctx, kart, x, y, w, time) {
  const r = kart.racer;
  const h = w * 0.78;
  ctx.save();
  ctx.translate(x, y);
  const lean = kart.steerVis * 0.06 + kart.drift * kart.driftDir * 0.16;
  const spinAngle = kart.spin > 0 ? Math.sin((1.25 - kart.spin) * Math.PI * 3.2) * 0.9 : 0;
  ctx.rotate(lean + spinAngle);
  const bounce = Math.sin(time * 26 + kart.wobble * 7) * w * 0.006 * clamp(kart.speed / 4000, 0, 1);
  ctx.translate(0, bounce);

  // Shadow.
  ctx.fillStyle = "rgba(20,8,30,0.35)";
  ctx.beginPath(); ctx.ellipse(0, h * 0.06, w * 0.52, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();

  // Boost flames.
  if (kart.boost > 0) {
    const flick = 0.75 + Math.sin(time * 42 + kart.wobble) * 0.3;
    for (const s of [-1, 1]) {
      const fx = s * w * 0.3, fy = -h * 0.08;
      const grad = ctx.createLinearGradient(fx, fy, fx, fy + h * 0.62 * flick);
      grad.addColorStop(0, kart.comet > 0 ? "#b8f4ff" : "#fff3b0");
      grad.addColorStop(0.45, kart.comet > 0 ? "#54c8ff" : "#ff9e3d");
      grad.addColorStop(1, "rgba(255,90,40,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.09, fy); ctx.lineTo(fx + w * 0.09, fy);
      ctx.lineTo(fx, fy + h * 0.66 * flick);
      ctx.closePath(); ctx.fill();
    }
  }

  // Rear wheels, then body tub, side pods, seat and driver.
  ctx.fillStyle = "#221d2b";
  for (const s of [-1, 1]) {
    roundRect(ctx, s * w * 0.5 - w * 0.11, -h * 0.34, w * 0.22, h * 0.4, w * 0.07); ctx.fill();
    ctx.fillStyle = "#4a4358";
    roundRect(ctx, s * w * 0.5 - w * 0.055, -h * 0.27, w * 0.11, h * 0.26, w * 0.04); ctx.fill();
    ctx.fillStyle = "#221d2b";
  }
  ctx.fillStyle = r.body;
  roundRect(ctx, -w * 0.44, -h * 0.52, w * 0.88, h * 0.5, w * 0.16); ctx.fill();
  ctx.fillStyle = r.trim;
  roundRect(ctx, -w * 0.44, -h * 0.52, w * 0.88, h * 0.15, w * 0.07); ctx.fill();
  // Rear wing on struts.
  ctx.fillStyle = "#2b2438";
  ctx.fillRect(-w * 0.3, -h * 0.72, w * 0.07, h * 0.24);
  ctx.fillRect(w * 0.23, -h * 0.72, w * 0.07, h * 0.24);
  ctx.fillStyle = r.body;
  roundRect(ctx, -w * 0.47, -h * 0.86, w * 0.94, h * 0.17, w * 0.06); ctx.fill();
  ctx.fillStyle = r.trim;
  ctx.fillRect(-w * 0.47, -h * 0.86, w * 0.94, h * 0.055);
  // Exhausts.
  ctx.fillStyle = "#8d93a8";
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.3, -h * 0.1, w * 0.055, 0, Math.PI * 2); ctx.fill(); }
  // Driver: suit, arms to the wheel, helmet with a stripe.
  ctx.fillStyle = r.trim;
  roundRect(ctx, -w * 0.18, -h * 0.78, w * 0.36, h * 0.42, w * 0.12); ctx.fill();
  ctx.strokeStyle = r.trim;
  ctx.lineWidth = Math.max(2, w * 0.09);
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.18, -h * 0.62);
    ctx.lineTo(s * w * 0.3, -h * 0.42);
    ctx.stroke();
  }
  ctx.fillStyle = r.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = r.body;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.17, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillRect(-w * 0.04, -h * 1.09, w * 0.08, h * 0.17);
  // Number roundel on the back.
  ctx.fillStyle = "#fff8ec";
  ctx.beginPath(); ctx.arc(0, -h * 0.3, w * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#33254d";
  ctx.font = `900 ${Math.max(7, w * 0.17)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(kart.place || ""), 0, -h * 0.29);

  // Drift sparks.
  if (kart.drift > 0.25 && kart.speed > 3000) {
    const hot = kart.driftCharge >= 1.6 ? "#ff9e3d" : kart.driftCharge >= 0.8 ? "#54c8ff" : "#ffe9a8";
    ctx.fillStyle = hot;
    for (let i = 0; i < 7; i++) {
      const sx = (i % 2 ? 1 : -1) * w * (0.42 + (i * 37 % 10) / 60);
      const sy = -h * 0.04 + ((i * 53) % 10) / 10 * h * 0.16;
      ctx.fillRect(sx, sy, Math.max(2, w * 0.035), Math.max(2, w * 0.035));
    }
  }
  // Aegis bubble / comet aura.
  if (kart.shield > 0 || kart.comet > 0) {
    const pulse = 1 + Math.sin(time * 6) * 0.03;
    ctx.strokeStyle = kart.comet > 0 ? "rgba(140,230,255,0.95)" : "rgba(170,240,255,0.85)";
    ctx.lineWidth = Math.max(2, w * 0.035);
    ctx.fillStyle = kart.comet > 0 ? "rgba(120,210,255,0.16)" : "rgba(170,240,255,0.12)";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.66 * pulse, h * 0.72 * pulse, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath(); ctx.ellipse(-w * 0.34, -h * 0.92, w * 0.13, h * 0.07, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawSprite(ctx, theme, sprite, x, y, scale, time) {
  const s = scale * sprite.scale;
  if (s < 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  if (sprite.kind === "palm") {
    ctx.strokeStyle = "#7a4a2b"; ctx.lineWidth = Math.max(1.5, s * 0.09); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.16, -s * 0.55, s * 0.34, -s * 1.02); ctx.stroke();
    ctx.strokeStyle = "#1f7a4d";
    for (let i = 0; i < 6; i++) {
      const a = -0.25 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(s * 0.34, -s * 1.02);
      ctx.quadraticCurveTo(s * 0.34 + Math.cos(a) * s * 0.5, -s * 1.02 + Math.sin(a) * s * 0.34 - s * 0.12,
        s * 0.34 + Math.cos(a) * s * 0.78, -s * 1.02 + Math.sin(a) * s * 0.5 + s * 0.16);
      ctx.stroke();
    }
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.96, s * 0.07, 0, Math.PI * 2); ctx.fill();
  } else if (sprite.kind === "cactus") {
    ctx.fillStyle = "#2e7d5b";
    roundRect(ctx, -s * 0.11, -s * 1.05, s * 0.22, s * 1.05, s * 0.11); ctx.fill();
    roundRect(ctx, -s * 0.34, -s * 0.78, s * 0.15, s * 0.42, s * 0.07); ctx.fill();
    roundRect(ctx, s * 0.19, -s * 0.92, s * 0.15, s * 0.5, s * 0.07); ctx.fill();
    ctx.fillStyle = "#ff8fab";
    ctx.beginPath(); ctx.arc(0, -s * 1.08, s * 0.07, 0, Math.PI * 2); ctx.fill();
  } else if (sprite.kind === "lamp") {
    ctx.fillStyle = "#33254d";
    ctx.fillRect(-s * 0.035, -s * 0.95, s * 0.07, s * 0.95);
    const glow = ctx.createRadialGradient(0, -s, 2, 0, -s, s * 0.42);
    glow.addColorStop(0, "rgba(255,226,160,0.95)");
    glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -s, s * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe9b0";
    ctx.beginPath(); ctx.arc(0, -s, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (sprite.kind === "rock") {
    ctx.fillStyle = "#6b5a72";
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, 0); ctx.lineTo(-s * 0.26, -s * 0.4); ctx.lineTo(s * 0.05, -s * 0.56);
    ctx.lineTo(s * 0.38, -s * 0.3); ctx.lineTo(s * 0.44, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,200,150,0.35)";
    ctx.beginPath(); ctx.moveTo(-s * 0.26, -s * 0.4); ctx.lineTo(s * 0.05, -s * 0.56); ctx.lineTo(s * 0.12, -s * 0.2); ctx.lineTo(-s * 0.1, -s * 0.14); ctx.closePath(); ctx.fill();
  } else if (sprite.kind === "sign") {
    ctx.fillStyle = "#4a3566"; ctx.fillRect(-s * 0.04, -s * 0.72, s * 0.08, s * 0.72);
    ctx.fillStyle = "#ff7a2f";
    roundRect(ctx, -s * 0.34, -s * 1.02, s * 0.68, s * 0.34, s * 0.06); ctx.fill();
    ctx.fillStyle = "#fff3e0";
    ctx.font = `900 ${s * 0.24}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(sprite.seed < 0.5 ? "»" : "«", 0, -s * 0.84);
  } else if (sprite.kind === "umbrella") {
    ctx.strokeStyle = "#f4f1ea"; ctx.lineWidth = Math.max(1.5, s * 0.045);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.08, -s * 0.72); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#f4f1ea" : "#e6397a";
      ctx.beginPath();
      ctx.moveTo(s * 0.08, -s * 0.78);
      const a0 = Math.PI + i * Math.PI / 5, a1 = Math.PI + (i + 1) * Math.PI / 5;
      ctx.lineTo(s * 0.08 + Math.cos(a0) * s * 0.62, -s * 0.78 - Math.sin(a0) * -s * 0.3);
      ctx.lineTo(s * 0.08 + Math.cos(a1) * s * 0.62, -s * 0.78 - Math.sin(a1) * -s * 0.3);
      ctx.closePath(); ctx.fill();
    }
  } else if (sprite.kind === "bones") {
    ctx.strokeStyle = "#f0e6d2"; ctx.lineWidth = Math.max(2, s * 0.07); ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc((i - 1) * s * 0.3, 0, s * (0.34 - i * 0.05), Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  } else if (sprite.kind === "arch") {
    // A chequered banner spanning the road.
    const half = s * 1.28;
    ctx.fillStyle = "#33254d";
    ctx.fillRect(-half - s * 0.05, -s * 1.5, s * 0.1, s * 1.5);
    ctx.fillRect(half - s * 0.05, -s * 1.5, s * 0.1, s * 1.5);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? "#2b2438" : "#f6f2e8";
      ctx.fillRect(-half + (i * half * 2) / 12, -s * 1.52, half * 2 / 12, s * 0.17);
      ctx.fillStyle = i % 2 ? "#f6f2e8" : "#2b2438";
      ctx.fillRect(-half + (i * half * 2) / 12, -s * 1.35, half * 2 / 12, s * 0.17);
    }
  }
  ctx.restore();
}

function drawBox(ctx, x, y, size, time, bob) {
  const s = size;
  if (s < 3) return;
  const floatY = y - s * 0.72 + Math.sin(time * 3.2 + bob) * s * 0.1;
  ctx.save();
  ctx.translate(x, floatY);
  ctx.rotate(Math.sin(time * 2 + bob) * 0.14);
  const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  const hue = (time * 60 + bob * 90) % 360;
  grad.addColorStop(0, `hsl(${hue} 92% 72%)`);
  grad.addColorStop(0.5, `hsl(${(hue + 70) % 360} 92% 62%)`);
  grad.addColorStop(1, `hsl(${(hue + 150) % 360} 92% 66%)`);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  roundRect(ctx, -s * 0.58, -s * 0.58, s * 1.16, s * 1.16, s * 0.2); ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${s * 0.72}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, s * 0.03);
  ctx.restore();
}

function drawOrb(ctx, x, y, size, time) {
  const r = Math.max(3, size * 0.3);
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  grad.addColorStop(0, "#d8fbff");
  grad.addColorStop(0.55, "#35b6e8");
  grad.addColorStop(1, "#1668b8");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y - r, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.beginPath(); ctx.arc(x, y - r, r * 0.72, time * 7 % (Math.PI * 2), time * 7 % (Math.PI * 2) + 2.2); ctx.stroke();
}

// The full 3D-ish scene from the player's camera.
export function drawScene(ctx, race, view) {
  const { track, player, time } = race;
  const theme = track.theme;
  drawSky(ctx, theme, view.skyOffset, view.hillOffset, time);

  // World z lives inside one lap; total race distance folds back onto it.
  const lapDist = ((player.dist % track.length) + track.length) % track.length;
  const baseSeg = track.segmentAt(lapDist);
  const basePct = (lapDist % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segmentAt(lapDist + PLAYER_Z);
  const playerPct = ((lapDist + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  const cameraZ = lapDist - PLAYER_Z;

  // Bucket karts and orbs into their segments for painter's-order drawing.
  for (const seg of track.segments) seg.karts.length = 0;
  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    track.segmentAt(kart.dist).karts.push(kart);
  }
  const orbSegs = new Map();
  for (const orb of race.orbs) {
    const seg = track.segmentAt(orb.dist);
    if (!orbSegs.has(seg)) orbSegs.set(seg, []);
    orbSegs.get(seg).push(orb);
  }

  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * FOG_DENSITY / 5;
    seg.clip = maxY;
    const camZ = cameraZ - (seg.looped ? track.length : 0);
    project(seg.p1, player.offset * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, player.offset * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_H * 0.84 || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      // Behind the camera or hidden by a crest: still record for sprite pass.
      drawn.push({ seg, visible: false });
      continue;
    }
    drawSegment(ctx, theme, seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    maxY = seg.p1.screen.y;
    drawn.push({ seg, visible: true });
    if (seg.fog > 0.02) {
      ctx.globalAlpha = clamp(seg.fog, 0, 0.92);
      ctx.fillStyle = theme.fog;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
      ctx.globalAlpha = 1;
    }
  }

  // Sprites, boxes, rivals: far to near.
  for (let n = drawn.length - 1; n > 0; n--) {
    const { seg, visible } = drawn[n];
    if (!visible) continue;
    const scale = seg.p1.screen.scale;
    const destX = seg.p1.screen.x;
    const destY = seg.p1.screen.y;
    for (const sprite of seg.sprites) {
      const sx = destX + scale * sprite.offset * ROAD_W * W / 2;
      const size = seg.p1.screen.w * (sprite.kind === "arch" ? 0.92 : 0.3);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      drawSprite(ctx, theme, sprite, sx, destY, size, time);
      ctx.restore();
    }
    for (const box of seg.boxes) {
      if (box.taken > 0) continue;
      const bx = destX + scale * box.offset * ROAD_W * W / 2;
      drawBox(ctx, bx, destY, seg.p1.screen.w * 0.17, time, box.bob);
    }
    for (const orb of orbSegs.get(seg) || []) {
      const ox = destX + scale * orb.offset * ROAD_W * W / 2;
      drawOrb(ctx, ox, destY, seg.p1.screen.w * 0.22, time);
    }
    for (const kart of seg.karts) {
      const kx = destX + scale * kart.offset * ROAD_W * W / 2;
      const kw = clamp(seg.p1.screen.w * 0.36, 4, 340);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, seg.clip + kw * 0.2); ctx.clip();
      drawKart(ctx, kart, kx, destY, kw, time);
      ctx.restore();
      if (kw > 118 && !kart.finished) {
        ctx.font = `800 ${clamp(kw * 0.17, 10, 19)}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(30,14,50,0.55)";
        const label = `${kart.place} ${kart.racer.name}`;
        const tw = ctx.measureText(label).width + 14;
        roundRect(ctx, kx - tw / 2, destY - kw * 1.32, tw, clamp(kw * 0.24, 15, 25), 8); ctx.fill();
        ctx.fillStyle = "#fff3e0";
        ctx.textBaseline = "middle";
        ctx.fillText(label, kx, destY - kw * 1.32 + clamp(kw * 0.12, 8, 13));
      }
    }
  }

  // The player's own kart, big at the bottom of the frame.
  const speedFrac = player.speed / (SEG_LEN * 62);
  const playerW = 218;
  const playerX = W / 2 + player.steerVis * 26 - playerSeg.curve * speedFrac * 14;
  const playerScreenY = H - 26 + Math.sin(time * 30) * speedFrac * 2.2;
  drawKart(ctx, player, playerX, playerScreenY, playerW, time);

  // Boost speed-lines at the frame edges.
  if (player.boost > 0) {
    ctx.strokeStyle = "rgba(255,240,200,0.5)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const ly = ((i * 97 + time * 900) % H);
      const lx = side < 0 ? (i * 23) % 90 : W - ((i * 23) % 90);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + side * 46, ly + 14); ctx.stroke();
    }
  }
  // Vignette to seat the HUD.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, "rgba(20,8,36,0)");
  vig.addColorStop(1, "rgba(20,8,36,0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

export { roundRect };
