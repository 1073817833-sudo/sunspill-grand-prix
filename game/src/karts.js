// Kart state and race simulation: player driving with drift boost, seven rival
// drivers with temperaments, item effects, collisions and lap/position maths.

import {
  SEG_LEN, ROAD_W, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT,
  CENTRIFUGAL, PLAYER_Z, TOTAL_LAPS, RACERS, clamp, overlap, rollItem,
} from "./config.js";

export function makeKart(racer, gridSlot, trackLength) {
  // Grid: two columns behind the line, player starts last and earns the win.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -0.42 : 0.42;
  const startDist = -(row * SEG_LEN * 4.8 + SEG_LEN * 3);
  return {
    racer, isPlayer: racer.name === "YOU",
    dist: startDist,               // total distance travelled (can be negative on the grid)
    offset: col,                   // lateral position, -1..1 across the road half-width
    speed: 0, steerVis: 0, drift: 0, driftCharge: 0, driftDir: 0,
    boost: 0, spin: 0, shield: 0, comet: 0, item: null, roulette: 0,
    lap: 1, finished: false, finishTime: null, place: gridSlot + 1,
    laneTarget: col, think: Math.random() * 2, wobble: Math.random() * Math.PI * 2,
    bestLap: null, lapStart: 0, lastLapAt: 0, bumpCool: 0, trackLength,
  };
}

export function gridOrder() {
  // Rivals fill slots 1-7 in a shuffled-but-seeded order; YOU take slot 8.
  return [3, 6, 1, 2, 5, 4, 7, 0];
}

export function updatePlaces(karts) {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  sorted.forEach((k, i) => { k.place = i + 1; });
  return sorted;
}

function applyHit(kart, events, source) {
  if (kart.comet > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    events.push({ type: "shieldPop", kart });
    return true;
  }
  if (kart.spin > 0) return false; // one spin per hit, never a stun-lock
  kart.spin = 1.25;
  kart.speed *= 0.32;
  kart.boost = 0;
  kart.driftCharge = 0;
  events.push({ type: "spin", kart, source });
  return true;
}

export function useItem(kart, race, events) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const id = kart.item;
  kart.item = null;
  if (id === "sunburst") { kart.boost = Math.max(kart.boost, 1.5); events.push({ type: "boost", kart }); }
  if (id === "comet") { kart.comet = 4.2; kart.boost = Math.max(kart.boost, 4.2); events.push({ type: "boost", kart }); }
  if (id === "aegis") { kart.shield = 999; events.push({ type: "shield", kart }); }
  if (id === "tideorb") {
    race.orbs.push({ dist: kart.dist + SEG_LEN * 2.2, offset: kart.offset, speed: MAX_SPEED * 1.45, owner: kart, life: 6 });
    events.push({ type: "orb", kart });
  }
  if (id === "oilslick") {
    const seg = race.track.segmentAt(kart.dist - SEG_LEN * 2.4);
    seg.slicks.push({ offset: kart.offset, owner: kart, age: 0 });
    events.push({ type: "slick", kart });
  }
  return true;
}

function drivePlayer(kart, input, dt, race, events) {
  const seg = race.track.segmentAt(kart.dist + PLAYER_Z);
  const speedFrac = kart.speed / MAX_SPEED;
  const dx = dt * 2.15 * speedFrac;
  const startOffset = kart.offset;

  const steering = input.left ? -1 : input.right ? 1 : input.mouseSteer || 0;
  kart.steerVis += ((steering) - kart.steerVis) * Math.min(1, dt * 10);

  // Drift: hold SHIFT while steering at speed. Charge builds through the slide;
  // releasing fires a boost scaled by how brave the drift was.
  const wantsDrift = input.drift && steering !== 0 && speedFrac > 0.42 && kart.spin <= 0;
  if (wantsDrift) {
    if (kart.drift === 0) kart.driftDir = steering;
    kart.drift = Math.min(1, kart.drift + dt * 5);
    const before = kart.driftCharge;
    kart.driftCharge = Math.min(2.2, kart.driftCharge + dt * (0.75 + Math.abs(seg.curve) * 0.12));
    if (before < 0.8 && kart.driftCharge >= 0.8) events.push({ type: "driftLevel", kart, level: 1 });
    if (before < 1.6 && kart.driftCharge >= 1.6) events.push({ type: "driftLevel", kart, level: 2 });
    kart.offset += kart.driftDir * dx * 1.55;
    kart.speed += DECEL * 0.35 * dt;
  } else {
    if (kart.drift > 0.4 && kart.driftCharge >= 0.8) {
      kart.boost = Math.max(kart.boost, kart.driftCharge >= 1.6 ? 1.9 : 1.05);
      events.push({ type: "boost", kart, drift: true });
    }
    kart.drift = Math.max(0, kart.drift - dt * 6);
    kart.driftCharge = 0;
    kart.offset += steering * dx;
  }

  // Centrifugal push throws you wide; drifting leans into it instead.
  kart.offset -= dx * speedFrac * seg.curve * CENTRIFUGAL * (kart.drift > 0 ? 0.35 : 1);

  const boosting = kart.boost > 0;
  const topSpeed = boosting ? MAX_SPEED * 1.34 : MAX_SPEED;
  if (input.up || boosting) kart.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
  else if (input.down) kart.speed += BRAKE * dt;
  else kart.speed += DECEL * dt;

  const offroad = Math.abs(kart.offset) > 1;
  if (offroad && kart.speed > OFFROAD_LIMIT && !boosting) kart.speed += OFFROAD_DECEL * dt;
  if (offroad && Math.abs(kart.offset) > 1.55) kart.offset = clamp(kart.offset, -1.55, 1.55);
  kart.offset = clamp(kart.offset, -2.1, 2.1);
  kart.speed = clamp(kart.speed, 0, topSpeed);
  if (kart.spin > 0) { kart.speed = Math.min(kart.speed, MAX_SPEED * 0.18); kart.offset = startOffset; }
  kart.dist += kart.speed * dt;
}

function driveRival(kart, dt, race, events, difficulty) {
  const track = race.track;
  const seg = track.segmentAt(kart.dist + PLAYER_Z);
  const player = race.karts.find((k) => k.isPlayer);
  kart.think -= dt;
  kart.wobble += dt * (0.7 + kart.racer.wander);

  // Pick a lane: hunt item boxes sometimes, otherwise wander the racing line,
  // and swerve away from a kart directly ahead.
  if (kart.think <= 0) {
    kart.think = 0.7 + race.rng() * 1.4;
    kart.laneTarget = clamp(Math.sin(kart.wobble) * 0.62 * kart.racer.wander + (race.rng() - 0.5) * 0.4, -0.8, 0.8);
    for (const other of race.karts) {
      if (other === kart) continue;
      const gap = other.dist - kart.dist;
      if (gap > 0 && gap < SEG_LEN * 7 && Math.abs(other.offset - kart.offset) < 0.42) {
        kart.laneTarget = clamp(kart.offset + (kart.offset <= other.offset ? -0.62 : 0.62), -0.85, 0.85);
      }
    }
  }
  const steerRate = 0.85 + kart.racer.nerve * 0.5;
  kart.offset += clamp(kart.laneTarget - kart.offset, -steerRate * dt, steerRate * dt);
  kart.steerVis = clamp((kart.laneTarget - kart.offset) * 2.2, -1, 1);
  kart.drift = Math.abs(seg.curve) > 3.2 && kart.speed > MAX_SPEED * 0.55 ? Math.min(1, kart.drift + dt * 4) : Math.max(0, kart.drift - dt * 5);
  kart.driftDir = seg.curve > 0 ? 1 : -1;

  // Pace: temperament × difficulty, braking for the curve ahead, gentle
  // rubber-banding so the pack stays a race instead of a parade.
  const curveAhead = Math.abs(track.curveAhead(kart.dist, 26));
  const curveLimit = MAX_SPEED * clamp(1.06 - curveAhead * 0.085 * (1.25 - kart.racer.nerve), 0.52, 1);
  let target = MAX_SPEED * kart.racer.pace * difficulty.paceScale;
  const gapToPlayer = player.dist - kart.dist;
  target *= 1 + clamp(gapToPlayer / (SEG_LEN * 220), -1, 1) * difficulty.rubber * 8;
  target = Math.min(target, curveLimit);
  if (kart.boost > 0) target = MAX_SPEED * 1.3;
  if (kart.spin > 0) target = MAX_SPEED * 0.16;
  if (kart.finished) target = MAX_SPEED * 0.55;
  const rate = kart.speed < target ? ACCEL * 0.82 : BRAKE * 0.55;
  kart.speed = clamp(kart.speed + rate * dt, 0, MAX_SPEED * 1.36);
  if (Math.abs(kart.speed - target) < ACCEL * dt) kart.speed = target;
  kart.dist += kart.speed * dt;

  // Rivals use what they pick up: boosts on straights, orbs when someone is in
  // range ahead, slicks when someone is breathing down their neck.
  if (kart.item && kart.spin <= 0 && !kart.finished && race.rng() < dt * 0.55) {
    const ahead = race.karts.some((o) => o !== kart && o.dist > kart.dist && o.dist - kart.dist < SEG_LEN * 42 && Math.abs(o.offset - kart.offset) < 0.5);
    const behind = race.karts.some((o) => o !== kart && kart.dist > o.dist && kart.dist - o.dist < SEG_LEN * 16);
    if (kart.item === "tideorb" && !ahead) { /* hold it */ }
    else if (kart.item === "oilslick" && !behind && race.rng() < 0.6) { /* hold it */ }
    else useItem(kart, race, events);
  }
}

function sharedWorld(kart, dt, race, events) {
  kart.boost = Math.max(0, kart.boost - dt);
  kart.spin = Math.max(0, kart.spin - dt);
  kart.comet = Math.max(0, kart.comet - dt);
  kart.bumpCool = Math.max(0, kart.bumpCool - dt);
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0 && !kart.item) {
      kart.item = rollItem(race.rng, kart.place, race.karts.length);
      events.push({ type: "itemReady", kart, item: kart.item });
    }
  }

  const seg = race.track.segmentAt(kart.dist);
  // Prism boxes.
  for (const box of seg.boxes) {
    if (box.taken > 0) continue;
    if (!kart.item && kart.roulette <= 0 && overlap(kart.offset, 0.55, box.offset, 0.5, 1)) {
      box.taken = 9;
      kart.roulette = kart.isPlayer ? 0.85 : 0.4;
      events.push({ type: "pickup", kart });
    }
  }
  // Boost pads: the edge-of-road shortcut.
  for (const pad of seg.pads) {
    if (overlap(kart.offset, 0.6, pad.offset, 0.55, 1) && kart.boost < 0.7) {
      kart.boost = Math.max(kart.boost, 1.15);
      events.push({ type: "pad", kart });
    }
  }
  // Oil slicks spin exactly once, then they are spent.
  for (const slick of seg.slicks) {
    if (slick.owner === kart && slick.age < 2.5) continue;
    if (!slick.spent && overlap(kart.offset, 0.55, slick.offset, 0.55, 1)) {
      if (applyHit(kart, events, "slick")) slick.spent = true;
    }
  }

  // Laps and the finish.
  const lapNow = Math.floor(kart.dist / race.track.length) + 1;
  if (lapNow > kart.lap && kart.dist > 0) {
    const lapTime = race.time - kart.lapStart;
    if (kart.lapStart > 0 && (kart.bestLap == null || lapTime < kart.bestLap)) kart.bestLap = lapTime;
    kart.lapStart = race.time;
    kart.lap = lapNow;
    events.push({ type: "lap", kart, lap: lapNow });
    if (lapNow > TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = race.time;
      events.push({ type: "finish", kart });
    }
  }
}

function collisions(race, events) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const gap = Math.abs(a.dist - b.dist);
      if (gap > SEG_LEN * 1.15) continue;
      if (!overlap(a.offset, 0.62, b.offset, 0.62, 0.92)) continue;
      const behind = a.dist < b.dist ? a : b;
      const ahead = behind === a ? b : a;
      if (behind.comet > 0 && ahead.spin <= 0) { applyHit(ahead, events, "comet"); continue; }
      if (ahead.comet > 0 && behind.spin <= 0) { applyHit(behind, events, "comet"); continue; }
      // A firm bump: the kart behind loses speed, both get shoved apart.
      if (behind.speed > ahead.speed) behind.speed = ahead.speed * 0.94;
      const push = (a.offset <= b.offset ? -1 : 1) * 0.16;
      a.offset = clamp(a.offset + push, -1.6, 1.6);
      b.offset = clamp(b.offset - push, -1.6, 1.6);
      if (behind.bumpCool <= 0) {
        behind.bumpCool = 0.5;
        events.push({ type: "bump", kart: behind, other: ahead });
      }
    }
  }
  // Tide orbs hunt the first kart in their lane.
  for (const orb of race.orbs) {
    orb.dist += orb.speed * race.dt;
    orb.life -= race.dt;
    for (const kart of karts) {
      if (kart === orb.owner || kart.finished) continue;
      if (Math.abs(kart.dist - orb.dist) < SEG_LEN * 1.2 && overlap(kart.offset, 0.62, orb.offset, 0.5, 1)) {
        applyHit(kart, events, "orb");
        orb.life = 0;
        break;
      }
    }
  }
  race.orbs = race.orbs.filter((o) => o.life > 0);
}

export function stepRace(race, input, dt) {
  const events = [];
  race.dt = dt;
  race.time += dt;
  for (const kart of race.karts) {
    if (kart.isPlayer) drivePlayer(kart, input, dt, race, events);
    else driveRival(kart, dt, race, events, race.difficulty);
    sharedWorld(kart, dt, race, events);
  }
  collisions(race, events);
  for (const seg of race.track.segments) {
    for (const box of seg.boxes) if (box.taken > 0) box.taken = Math.max(0, box.taken - dt);
    for (const slick of seg.slicks) slick.age += dt;
    seg.slicks = seg.slicks.filter((s) => !s.spent && s.age < 26);
  }
  race.standings = updatePlaces(race.karts);
  return events;
}

export { RACERS };
