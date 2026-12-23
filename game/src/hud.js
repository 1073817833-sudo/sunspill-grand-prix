// Heads-up display and screens: position, lap counter, item slot, race
// progress ribbon, countdown, title menu, pause and the finish standings.

import { W, H, TOTAL_LAPS, ITEMS, clamp, fmtTime } from "./config.js";
import { roundRect } from "./render.js";

const FONT = `"Trebuchet MS", "Segoe UI", sans-serif`;
const ord = (n) => n + (["th", "st", "nd", "rd"][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || "th");

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(26,13,48,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,183,102,0.5)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function text(ctx, str, x, y, size, colour = "#fff3e0", align = "left", weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(20,8,36,0.65)";
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function drawItemIcon(ctx, id, cx, cy, s, time) {
  ctx.save();
  ctx.translate(cx, cy);
  if (id === "sunburst") {
    ctx.fillStyle = "#ffb35c";
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 4 + time * 0.6);
      ctx.beginPath(); ctx.moveTo(-s * 0.09, -s * 0.3); ctx.lineTo(s * 0.09, -s * 0.3); ctx.lineTo(0, -s * 0.52); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (id === "tideorb") {
    const grad = ctx.createRadialGradient(-s * 0.12, -s * 0.14, s * 0.05, 0, 0, s * 0.42);
    grad.addColorStop(0, "#d8fbff"); grad.addColorStop(0.55, "#35b6e8"); grad.addColorStop(1, "#1668b8");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.29, 0.4, 2.6); ctx.stroke();
  } else if (id === "oilslick") {
    ctx.fillStyle = "#241a3d";
    ctx.beginPath(); ctx.ellipse(0, s * 0.12, s * 0.46, s * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(140,110,255,0.55)";
    ctx.beginPath(); ctx.ellipse(-s * 0.14, s * 0.05, s * 0.2, s * 0.1, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a2c5e";
    ctx.beginPath(); ctx.moveTo(0, -s * 0.46); ctx.quadraticCurveTo(s * 0.2, -s * 0.05, 0, s * 0.02); ctx.quadraticCurveTo(-s * 0.2, -s * 0.05, 0, -s * 0.46); ctx.fill();
  } else if (id === "aegis") {
    ctx.strokeStyle = "#aee9ff"; ctx.lineWidth = s * 0.08;
    ctx.fillStyle = "rgba(170,240,255,0.22)";
    ctx.beginPath(); ctx.arc(0, 0, s * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.ellipse(-s * 0.18, -s * 0.22, s * 0.13, s * 0.07, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (id === "comet") {
    ctx.fillStyle = "#ffe97a";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.2 : s * 0.46;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(140,230,255,0.9)"; ctx.lineWidth = s * 0.07; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-s * 0.3, s * (0.14 + i * 0.16)); ctx.lineTo(-s * (0.52 + i * 0.06), s * (0.3 + i * 0.16)); ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawHud(ctx, race) {
  const p = race.player;
  // Position, huge, top-left.
  panel(ctx, 18, 16, 150, 92);
  text(ctx, ord(p.place), 36, 56, 54, p.place === 1 ? "#ffd23f" : "#fff3e0");
  text(ctx, `of ${race.karts.length}`, 132, 84, 19, "#e8c9a8", "center", 800);
  // Lap counter + times, top-centre.
  panel(ctx, W / 2 - 132, 16, 264, 66);
  text(ctx, `LAP ${clamp(p.lap, 1, TOTAL_LAPS)}/${TOTAL_LAPS}`, W / 2, 38, 30, "#fff3e0", "center");
  text(ctx, `${fmtTime(race.time)}   best ${fmtTime(p.bestLap)}`, W / 2, 66, 16.5, "#e8c9a8", "center", 700);
  // Track name, top-right under the item slot.
  panel(ctx, W - 168, 16, 150, 118);
  text(ctx, "ITEM", W - 93, 34, 15, "#e8c9a8", "center", 800);
  ctx.strokeStyle = "rgba(255,243,224,0.55)";
  ctx.lineWidth = 2.5;
  roundRect(ctx, W - 133, 46, 80, 64, 12); ctx.stroke();
  if (p.roulette > 0) {
    const ids = Object.keys(ITEMS);
    const spinId = ids[Math.floor(race.time * 14) % ids.length];
    drawItemIcon(ctx, spinId, W - 93, 78, 62, race.time);
  } else if (p.item) {
    const pulse = 1 + Math.sin(race.time * 5) * 0.05;
    drawItemIcon(ctx, p.item, W - 93, 78, 66 * pulse, race.time);
    text(ctx, ITEMS[p.item].label, W - 93, 124, 13.5, "#ffd98a", "center", 900);
  } else {
    text(ctx, "—", W - 93, 78, 30, "rgba(255,243,224,0.4)", "center");
    text(ctx, "grab a prism box", W - 93, 124, 12.5, "#cdb49a", "center", 700);
  }
  // Speed, bottom-right.
  const kmh = Math.round(p.speed / (200 * 62) * 148);
  panel(ctx, W - 168, H - 96, 150, 78, 0.45);
  text(ctx, String(kmh), W - 116, H - 58, 44, p.boost > 0 ? "#ffd23f" : "#fff3e0", "center");
  text(ctx, "km/h", W - 52, H - 44, 16, "#e8c9a8", "center", 800);
  if (p.boost > 0) text(ctx, "BOOST!", W - 93, H - 86, 16, "#ffb35c", "center");
  // Drift charge meter, bottom-left.
  panel(ctx, 18, H - 96, 196, 78, 0.45);
  text(ctx, "DRIFT", 36, H - 80, 15, "#e8c9a8", "left", 800);
  ctx.fillStyle = "rgba(255,243,224,0.18)";
  roundRect(ctx, 34, H - 62, 164, 16, 8); ctx.fill();
  const charge = clamp(p.driftCharge / 1.6, 0, 1);
  if (charge > 0) {
    ctx.fillStyle = p.driftCharge >= 1.6 ? "#ff9e3d" : p.driftCharge >= 0.8 ? "#54c8ff" : "#ffe9a8";
    roundRect(ctx, 34, H - 62, 164 * charge, 16, 8); ctx.fill();
  }
  text(ctx, p.driftCharge >= 1.6 ? "release for MEGA boost" : p.driftCharge >= 0.8 ? "release for boost" : "SHIFT + steer in bends", 36, H - 32, 13, "#cdb49a", "left", 700);
  // Race progress ribbon: every kart as a coloured dot over the full distance.
  const rx = 240, rw = W - 480, ry = H - 34;
  ctx.fillStyle = "rgba(26,13,48,0.55)";
  roundRect(ctx, rx - 14, ry - 15, rw + 28, 30, 15); ctx.fill();
  ctx.strokeStyle = "rgba(255,243,224,0.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + rw, ry); ctx.stroke();
  for (let lap = 1; lap < TOTAL_LAPS; lap++) {
    const lx = rx + rw * lap / TOTAL_LAPS;
    ctx.strokeStyle = "rgba(255,243,224,0.55)";
    ctx.beginPath(); ctx.moveTo(lx, ry - 7); ctx.lineTo(lx, ry + 7); ctx.stroke();
  }
  ctx.fillStyle = "#f6f2e8";
  for (let i = 0; i < 4; i++) ctx.fillRect(rx + rw - 2, ry - 8 + i * 4, 4, 2);
  const total = race.track.length * TOTAL_LAPS;
  for (const kart of [...race.karts].sort((a, b) => a.isPlayer - b.isPlayer)) {
    const fx = rx + rw * clamp(kart.dist / total, 0, 1);
    ctx.fillStyle = kart.racer.body;
    ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(20,8,36,0.7)";
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(fx, ry, kart.isPlayer ? 9 : 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Transient banner (lap calls, item names, spin warnings).
  if (race.banner && race.banner.until > race.time) {
    const a = clamp((race.banner.until - race.time) / 0.5, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, race.banner.text, W / 2, 128, race.banner.size || 34, race.banner.colour || "#ffd98a", "center");
    ctx.globalAlpha = 1;
  }
}

export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  const label = race.countdown > 0.25 ? String(clamp(n, 1, 3)) : "GO!";
  const frac = 1 - (race.countdown % 1);
  const size = 92 + frac * 26;
  ctx.globalAlpha = clamp(1.4 - frac, 0, 1);
  text(ctx, label, W / 2, H * 0.36, size, label === "GO!" ? "#7dff9a" : "#ffd98a", "center");
  ctx.globalAlpha = 1;
  text(ctx, `${race.track.theme.name} · ${TOTAL_LAPS} laps · finish first`, W / 2, H * 0.36 + 74, 21, "#fff3e0", "center", 800);
  // Starting lights.
  for (let i = 0; i < 3; i++) {
    const lit = race.countdown <= 3 - i;
    ctx.fillStyle = lit ? (race.countdown <= 0.25 ? "#37e08b" : "#ff5a5a") : "rgba(40,24,64,0.8)";
    ctx.strokeStyle = "rgba(255,243,224,0.6)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(W / 2 + (i - 1) * 58, H * 0.36 - 92, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

export function drawTitle(ctx, race, menu) {
  ctx.fillStyle = "rgba(22,10,44,0.42)";
  ctx.fillRect(0, 0, W, H);
  text(ctx, "SUNSPILL", W / 2, 104, 84, "#ffd98a", "center");
  text(ctx, "G R A N D   P R I X", W / 2, 158, 40, "#fff3e0", "center");
  text(ctx, "Eight karts. Three laps. One sunset to steal.", W / 2, 198, 20, "#e8c9a8", "center", 700);
  // Track + difficulty selectors.
  const rows = [
    { label: "TRACK", value: menu.tracks[menu.track].name, sub: menu.tracks[menu.track].tag },
    { label: "CUP", value: menu.difficulties[menu.difficulty].name, sub: ["a gentle evening drive", "the real race", "rivals at full song"][menu.difficulty] },
  ];
  rows.forEach((row, i) => {
    const y = 258 + i * 74;
    const selected = menu.row === i;
    panel(ctx, W / 2 - 250, y - 32, 500, 64, selected ? 0.78 : 0.5);
    if (selected) { ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3; roundRect(ctx, W / 2 - 250, y - 32, 500, 64, 14); ctx.stroke(); }
    text(ctx, row.label, W / 2 - 228, y - 8, 15, "#e8c9a8", "left", 800);
    text(ctx, `‹  ${row.value}  ›`, W / 2 + 40, y - 8, 27, "#fff3e0", "center");
    text(ctx, row.sub, W / 2 + 40, y + 17, 14.5, "#cdb49a", "center", 700);
  });
  const pulse = 1 + Math.sin(race.time * 4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 438); ctx.scale(pulse, pulse);
  ctx.fillStyle = "#ff7a2f";
  roundRect(ctx, -170, -27, 340, 54, 27); ctx.fill();
  text(ctx, "START RACE  ⏎", 0, 1, 27, "#ffffff", "center");
  ctx.restore();
  text(ctx, "W/↑ drive · A D steer · SHIFT drift for boost · E / click item · mouse steers too", W / 2, 496, 16, "#e8c9a8", "center", 700);
  text(ctx, "Prism boxes hold comebacks. Gold pads reward the brave line. Oil spins exactly once.", W / 2, 520, 15, "#cdb49a", "center", 700);
}

export function drawPause(ctx) {
  ctx.fillStyle = "rgba(22,10,44,0.55)";
  ctx.fillRect(0, 0, W, H);
  text(ctx, "PAUSED", W / 2, H / 2 - 40, 56, "#ffd98a", "center");
  text(ctx, "P or Esc to resume · R restart race · Q back to title", W / 2, H / 2 + 14, 20, "#fff3e0", "center", 700);
}

export function drawResults(ctx, race) {
  ctx.fillStyle = "rgba(22,10,44,0.5)";
  ctx.fillRect(0, 0, W, H);
  const p = race.player;
  const headline = p.place === 1 ? "🏆 YOU WIN THE SUNSET!" : p.place <= 3 ? `PODIUM — ${ord(p.place)} PLACE` : `${ord(p.place)} PLACE`;
  text(ctx, headline, W / 2, 66, 46, p.place === 1 ? "#ffd23f" : "#fff3e0", "center");
  text(ctx, `${race.track.theme.name} · your time ${fmtTime(p.finishTime)} · best lap ${fmtTime(p.bestLap)}`, W / 2, 104, 19, "#e8c9a8", "center", 700);
  panel(ctx, W / 2 - 252, 128, 504, 318, 0.72);
  race.standings.forEach((kart, i) => {
    const y = 156 + i * 37;
    if (kart.isPlayer) {
      ctx.fillStyle = "rgba(255,122,47,0.3)";
      roundRect(ctx, W / 2 - 238, y - 16, 476, 33, 9); ctx.fill();
    }
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(W / 2 - 204, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, ord(i + 1), W / 2 - 168, y, 21, i === 0 ? "#ffd23f" : "#fff3e0", "left");
    text(ctx, kart.racer.name, W / 2 - 104, y, 21, kart.isPlayer ? "#ffd98a" : "#fff3e0", "left");
    text(ctx, kart.finished ? fmtTime(kart.finishTime) : `lap ${clamp(kart.lap, 1, TOTAL_LAPS)} · racing`, W / 2 + 222, y, 19, "#e8c9a8", "right", 700);
  });
  const pulse = 1 + Math.sin(race.time * 4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 492); ctx.scale(pulse, pulse);
  ctx.fillStyle = "#ff7a2f";
  roundRect(ctx, -190, -25, 380, 50, 25); ctx.fill();
  text(ctx, "RACE AGAIN  ⏎", 0, 1, 25, "#ffffff", "center");
  ctx.restore();
}
