// Sunspill Grand Prix — game shell: states (title, countdown, race, pause,
// results), keyboard + mouse input, event fan-out to sound and banners, and
// deterministic ?shot= setups used for the entry screenshots.

import { W, H, SEG_LEN, MAX_SPEED, TOTAL_LAPS, TRACKS, DIFFICULTIES, RACERS, ITEMS, clamp, makeRng } from "./config.js";
import { Track } from "./track.js";
import { makeKart, gridOrder, stepRace, updatePlaces, useItem } from "./karts.js";
import { drawScene } from "./render.js";
import { drawHud, drawCountdown, drawTitle, drawPause, drawResults } from "./hud.js";
import { SoundBank } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get("seed") || "7", 10) || 7;
const shot = params.get("shot");
const sound = new SoundBank();

const menu = { tracks: TRACKS, difficulties: DIFFICULTIES, track: 0, difficulty: 1, row: 0 };
const input = { up: false, down: false, left: false, right: false, drift: false, mouseSteer: 0, mouseActive: 0 };

let race = null;
let state = "title"; // title | countdown | racing | paused | finished
let skyOffset = 0;
let hillOffset = 0;
let particles = [];
let lastCountBeep = 4;

function newRace(trackIndex, difficultyIndex) {
  const rng = makeRng(seed * 1000 + trackIndex * 77 + difficultyIndex);
  const track = new Track(TRACKS[trackIndex], rng);
  const order = gridOrder();
  const karts = order.map((racerIdx, slot) => makeKart(RACERS[racerIdx], slot, track.length));
  const player = karts.find((k) => k.isPlayer);
  race = {
    track, karts, player, rng, orbs: [], time: 0, dt: 0,
    difficulty: DIFFICULTIES[difficultyIndex],
    countdown: 3.6, banner: null, standings: updatePlaces(karts),
    finishShownAt: null,
  };
  particles = [];
  skyOffset = 0; hillOffset = 0; lastCountBeep = 4;
  return race;
}

function banner(text, colour = "#ffd98a", size = 34, hold = 2.2) {
  race.banner = { text, colour, size, until: race.time + hold };
}

function burst(x, y, colour, count = 16, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, life: 0.55 + Math.random() * 0.5, colour, size: 2.5 + Math.random() * 3.5 });
  }
}

function handleEvents(events) {
  for (const ev of events) {
    const mine = ev.kart && ev.kart.isPlayer;
    if (ev.type === "pickup" && mine) { sound.pickup(); burst(W / 2, H - 150, "#ffd98a", 12, 150); }
    if (ev.type === "itemReady" && mine) { sound.itemReady(); banner(ITEMS[ev.item].label + "!", "#aee9ff", 30, 1.4); }
    if (ev.type === "boost" && mine) { sound.boost(); burst(W / 2, H - 60, "#ffb35c", 18, 230); }
    if (ev.type === "pad" && mine) { sound.boost(); banner("BOOST PAD!", "#ffd23f", 28, 1.1); }
    if (ev.type === "driftLevel" && mine) sound.driftCharge(ev.level);
    if (ev.type === "orb" && mine) { sound.orbLaunch(); banner("TIDE ORB AWAY!", "#7ad4ff", 30, 1.4); }
    if (ev.type === "slick" && mine) banner("OIL SLICK DROPPED", "#c9b8ff", 27, 1.3);
    if (ev.type === "shield" && mine) { sound.shieldPop(); banner("AEGIS UP", "#aee9ff", 28, 1.2); }
    if (ev.type === "shieldPop") { if (mine) { sound.shieldPop(); banner("AEGIS SAVED YOU!", "#aee9ff", 30, 1.6); } }
    if (ev.type === "spin") {
      if (mine) { sound.spin(); banner("SPUN OUT!", "#ff8f8f", 38, 1.8); burst(W / 2, H - 130, "#ff8f8f", 20, 210); }
      else if (ev.source === "orb" || ev.source === "slick") banner(`${ev.kart.racer.name} SPINS!`, "#7dff9a", 28, 1.5);
    }
    if (ev.type === "bump" && mine) sound.bump();
    if (ev.type === "lap" && mine) {
      sound.lap();
      if (ev.lap === TOTAL_LAPS) banner("FINAL LAP!", "#ffd23f", 42, 2.4);
      else if (ev.lap > 1 && ev.lap <= TOTAL_LAPS) banner(`LAP ${ev.lap}`, "#fff3e0", 36, 1.8);
    }
    if (ev.type === "finish" && mine) {
      sound.finish(race.player.place === 1);
      state = "finished";
      race.finishShownAt = race.time;
      for (let i = 0; i < 5; i++) burst(140 + i * 170, 120 + (i % 2) * 60, ["#ffd23f", "#ff7a2f", "#e6397a", "#2ec4b6", "#7b5cff"][i], 26, 260);
    }
  }
}

function attractInput() {
  // Title-screen autopilot: keep the kart centred and let the pack race itself.
  const seg = race.track.segmentAt(race.player.dist + SEG_LEN * 14);
  const want = clamp(-seg.curve * 0.16 - race.player.offset * 0.9, -1, 1);
  return { up: true, down: false, left: want < -0.18, right: want > 0.18, drift: Math.abs(seg.curve) > 3.4, mouseSteer: 0 };
}

function update(dt) {
  if (!race) return;
  race.time += 0; // race clock advances inside stepRace / countdown below
  const seg = race.track.segmentAt(race.player.dist);
  const speedFrac = race.player.speed / MAX_SPEED;
  skyOffset += seg.curve * speedFrac * dt * 0.55;
  hillOffset += seg.curve * speedFrac * dt * 1.35;

  if (state === "title") {
    race.time += dt;
    const events = stepRace(race, attractInput(), dt);
    race.time -= dt; // attract mode does not burn the race clock
    handleEvents(events.filter((e) => e.type !== "finish"));
    if (race.player.dist > race.track.length * 0.9) newRace(menu.track, menu.difficulty);
  } else if (state === "countdown") {
    race.countdown -= dt;
    race.time += dt * 0; // clock starts at GO
    const beep = Math.ceil(race.countdown);
    if (beep !== lastCountBeep && beep >= 0 && beep <= 3) { lastCountBeep = beep; sound.countBeep(beep === 0); }
    // Karts rev on the grid; a jump start is impossible, the field launches at GO.
    for (const kart of race.karts) kart.wobble += dt * 3;
    if (race.countdown <= 0) {
      state = "racing";
      race.time = 0;
      for (const kart of race.karts) { kart.lapStart = 0; }
      banner("GO!", "#7dff9a", 54, 1.1);
    }
  } else if (state === "racing" || state === "finished") {
    const drive = state === "finished" ? attractInput() : { ...input, mouseSteer: input.mouseActive > 0 ? input.mouseSteer : 0 };
    const events = stepRace(race, drive, dt);
    handleEvents(events);
    if (race.player.roulette > 0 && Math.random() < dt * 16) sound.roulette();
  }

  for (const p of particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
  }
  particles = particles.filter((p) => p.life > 0);
  sound.engineAt(speedFrac, race.player.drift > 0.3, state === "racing" || state === "countdown");
  sound.music(dt, state === "racing");
}

function draw() {
  drawScene(ctx, race, { skyOffset, hillOffset });
  if (state === "title") drawTitle(ctx, race, menu);
  else if (state === "finished") drawResults(ctx, race);
  else {
    drawHud(ctx, race);
    if (state === "countdown") drawCountdown(ctx, race);
    if (state === "paused") drawPause(ctx);
  }
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) { draw(); return; }
  if (state !== "paused") {
    accumulator += dt;
    const step = 1 / 60;
    while (accumulator >= step) { update(step); accumulator -= step; }
  }
  draw();
}

function startRace() {
  sound.ensure();
  newRace(menu.track, menu.difficulty);
  state = "countdown";
}

function fireItem() {
  if (state !== "racing") return;
  sound.ensure();
  const events = [];
  if (useItem(race.player, race, events)) handleEvents(events);
}

const KEYMAP = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ShiftLeft: "drift", ShiftRight: "drift", Space: "drift",
};
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  sound.ensure();
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = true;
  if (e.repeat) return;
  if (e.code === "KeyE" || e.code === "KeyF") fireItem();
  if (e.code === "KeyM") banner(sound.toggleMute() ? "MUTED" : "SOUND ON", "#e8c9a8", 24, 1.1);
  if (state === "title") {
    if (e.code === "ArrowUp" || e.code === "KeyW") menu.row = (menu.row + 1) % 2;
    if (e.code === "ArrowDown" || e.code === "KeyS") menu.row = (menu.row + 1) % 2;
    if (e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "ArrowRight" || e.code === "KeyD") {
      const dir = (e.code === "ArrowRight" || e.code === "KeyD") ? 1 : -1;
      if (menu.row === 0) { menu.track = (menu.track + dir + TRACKS.length) % TRACKS.length; newRace(menu.track, menu.difficulty); }
      else menu.difficulty = (menu.difficulty + dir + DIFFICULTIES.length) % DIFFICULTIES.length;
    }
    if (e.code === "Enter") startRace();
  } else if (state === "racing" || state === "countdown") {
    if (e.code === "KeyP" || e.code === "Escape") state = "paused";
    if (e.code === "KeyR") startRace();
  } else if (state === "paused") {
    if (e.code === "KeyP" || e.code === "Escape") state = race.countdown > 0 ? "countdown" : "racing";
    if (e.code === "KeyR") startRace();
    if (e.code === "KeyQ") { newRace(menu.track, menu.difficulty); state = "title"; }
  } else if (state === "finished") {
    if (e.code === "Enter" || e.code === "KeyR") startRace();
    if (e.code === "KeyQ") { newRace(menu.track, menu.difficulty); state = "title"; }
  }
});
window.addEventListener("keyup", (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
}
canvas.addEventListener("pointermove", (e) => {
  const { x } = canvasPos(e);
  const steer = clamp((x / W - 0.5) * 2.6, -1, 1);
  input.mouseSteer = Math.abs(steer) < 0.14 ? 0 : steer;
  input.mouseActive = 2.5;
});
canvas.addEventListener("pointerdown", (e) => {
  sound.ensure();
  const { x, y } = canvasPos(e);
  if (state === "title") {
    if (y > 404 && y < 472 && x > W / 2 - 180 && x < W / 2 + 180) { startRace(); return; }
    if (y > 222 && y < 292) { menu.row = 0; menu.track = (menu.track + 1) % TRACKS.length; newRace(menu.track, menu.difficulty); return; }
    if (y > 296 && y < 366) { menu.row = 1; menu.difficulty = (menu.difficulty + 1) % DIFFICULTIES.length; return; }
    startRace();
  } else if (state === "finished") {
    if (y > 462 && y < 522) startRace();
  } else if (state === "paused") {
    state = race.countdown > 0 ? "countdown" : "racing";
  } else {
    fireItem();
  }
});
setInterval(() => { if (input.mouseActive > 0) input.mouseActive -= 0.25; }, 250);

// ---- deterministic screenshot setups (real game states, frozen for capture) ----
function setupShot(name) {
  newRace(0, 1);
  const p = race.player;
  if (name === "grid") {
    state = "countdown";
    race.countdown = 2.35;
    race.time = 0;
    updatePlaces(race.karts);
  } else if (name === "race" || name === "item") {
    state = "racing";
    const base = race.track.length * 1.38;
    const spots = [
      { d: 26, off: -0.45 }, { d: 17, off: 0.38 }, { d: 10, off: -0.12 },
      { d: 4.5, off: 0.62 }, { d: -6, off: -0.55 }, { d: -13, off: 0.3 }, { d: -22, off: -0.2 },
    ];
    let i = 0;
    for (const kart of race.karts) {
      if (kart.isPlayer) continue;
      kart.dist = base + spots[i].d * SEG_LEN;
      kart.offset = spots[i].off;
      kart.speed = MAX_SPEED * (0.9 + i * 0.012);
      kart.lap = 2;
      i++;
    }
    p.dist = base;
    p.offset = 0.18;
    p.speed = MAX_SPEED * 1.12;
    p.boost = 1.4;
    p.lap = 2;
    p.bestLap = 61.4;
    p.item = "sunburst";
    race.time = 83.7;
    banner("LAP 2 — CHASE THE PACK!", "#ffd98a", 34, 99);
    if (name === "item") {
      p.shield = 999;
      p.item = "tideorb";
      p.boost = 0;
      p.speed = MAX_SPEED * 0.94;
      const spinner = race.karts.find((k) => !k.isPlayer && k.dist > p.dist);
      if (spinner) { spinner.spin = 0.85; spinner.speed = MAX_SPEED * 0.2; }
      race.orbs.push({ dist: p.dist + SEG_LEN * 9, offset: 0.66, speed: MAX_SPEED * 1.45, owner: p, life: 5 });
      banner("TIDE ORB AWAY — AEGIS UP!", "#7ad4ff", 34, 99);
    }
    updatePlaces(race.karts);
  } else if (name === "finish") {
    state = "finished";
    const total = race.track.length * TOTAL_LAPS;
    const times = [0, 2.8, 5.1, 8.4, 11.2, 15.6, 19.9];
    let i = 0;
    for (const kart of race.karts) {
      if (kart.isPlayer) continue;
      kart.dist = total + SEG_LEN * (30 - i * 4);
      kart.offset = [-0.5, 0.45, -0.15, 0.65, -0.7, 0.2, -0.35][i];
      kart.speed = MAX_SPEED * 0.6;
      kart.lap = TOTAL_LAPS + 1;
      kart.finished = true;
      kart.finishTime = 186.4 + times[i];
      i++;
    }
    p.dist = total + SEG_LEN * 8;
    p.offset = 0;
    p.speed = MAX_SPEED * 0.72;
    p.boost = 1.2;
    p.lap = TOTAL_LAPS + 1;
    p.finished = true;
    p.finishTime = 183.9;
    p.bestLap = 59.8;
    race.time = 196.2;
    race.standings = updatePlaces(race.karts);
  } else {
    state = "title";
    // Roll the attract race forward so the title sits over live action.
    for (let s = 0; s < 60 * 14; s++) stepRace(race, attractInput(), 1 / 60);
    race.time = 4.2;
  }
}

if (shot) setupShot(shot);
else { newRace(menu.track, menu.difficulty); state = "title"; }
requestAnimationFrame(frame);
