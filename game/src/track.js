// Circuit construction: a closed loop of road segments with curves, hills,
// roadside decoration, prism item boxes, boost pads and oil-slick hazards.

import { SEG_LEN, RUMBLE, ROAD_W, clamp, lerp } from "./config.js";

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

export class Track {
  constructor(theme, rng) {
    this.theme = theme;
    this.segments = [];
    this.build(rng);
    this.length = this.segments.length * SEG_LEN;
    this.scatterPickups(rng);
  }

  lastY() {
    return this.segments.length === 0 ? 0 : this.segments[this.segments.length - 1].p2.world.y;
  }

  addSegment(curve, y) {
    const n = this.segments.length;
    this.segments.push({
      index: n,
      curve,
      p1: { world: { y: this.lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], karts: [], boxes: [], pads: [], slicks: [],
      colour: Math.floor(n / RUMBLE) % 2,
      fog: 0, clip: 0, looped: false,
    });
  }

  addRoad(enter, hold, leave, curve, y) {
    const startY = this.lastY();
    const endY = startY + (y * SEG_LEN);
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) this.addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) this.addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) this.addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  straight(n = 40) { this.addRoad(n, n, n, 0, 0); }
  hill(n, h) { this.addRoad(n, n, n, 0, h); }
  curve(n, c, h = 0) { this.addRoad(n, n, n, c, h); }
  sCurves() {
    this.addRoad(30, 30, 30, -3, 8);
    this.addRoad(30, 30, 30, 4, -6);
    this.addRoad(30, 30, 30, 2, 10);
    this.addRoad(30, 30, 30, -4, -8);
  }

  build(rng) {
    // A lap with a story: launch straight, coastal sweepers, an S-bend climb,
    // the brave hairpin, a crest you cannot see over, then home.
    this.straight(28);
    this.curve(36, 2.2, 6);
    this.straight(18);
    this.curve(40, -3.4, -4);
    this.sCurves();
    this.hill(34, 22);
    this.curve(30, 4.6, -14);      // the hairpin — drift country
    this.straight(16);
    this.curve(38, -2.4, 12);
    this.hill(30, -26);            // blind crest, stomach drop
    this.curve(34, 3.2, 4);
    this.straight(20);
    this.curve(36, -4.2, 8);
    this.curve(36, 2.8, -18);
    this.straight(24);
    // Ease the loop shut: blend the final heights back to the start line.
    const total = this.segments.length;
    const tail = 60;
    for (let i = 0; i < tail; i++) {
      const seg = this.segments[total - tail + i];
      const t = (i + 1) / tail;
      seg.p2.world.y = lerp(seg.p2.world.y, 0, t * t);
      if (i + 1 < tail) this.segments[total - tail + i + 1].p1.world.y = seg.p2.world.y;
    }
    this.segments[total - 1].p2.world.y = 0;
    this.decorate(rng);
    // Start/finish gantry colours on the first segments.
    for (let i = 0; i < 4; i++) this.segments[i].startLine = true;
  }

  decorate(rng) {
    const kinds = this.theme.deco === "palm"
      ? ["palm", "palm", "lamp", "rock", "sign", "umbrella"]
      : ["cactus", "cactus", "rock", "lamp", "sign", "bones"];
    for (let n = 8; n < this.segments.length; n += 2) {
      const seg = this.segments[n];
      if (rng() < 0.82) {
        const side = rng() < 0.5 ? -1 : 1;
        seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], offset: side * (2.1 + rng() * 2.6), scale: 0.8 + rng() * 0.7, seed: rng() });
      }
      if (rng() < 0.4) {
        const side = rng() < 0.5 ? -1 : 1;
        seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], offset: side * (3.4 + rng() * 3.2), scale: 0.9 + rng() * 0.9, seed: rng() });
      }
      if (n > 140 && n % 230 === 0) { // chequered arches, kept clear of the start grid
        seg.sprites.push({ kind: "arch", offset: 0, scale: 1, seed: rng() });
      }
    }
  }

  scatterPickups(rng) {
    // Prism boxes in rows of three, so the whole pack can grab one; boost pads
    // sit off the racing line — a shortcut you earn by committing to the edge.
    const n = this.segments.length;
    for (let at = 70; at < n - 30; at += 95 + Math.floor(rng() * 40)) {
      for (const off of [-0.55, 0, 0.55]) {
        this.segments[at].boxes.push({ offset: off, taken: 0, bob: rng() * Math.PI * 2 });
      }
    }
    for (let at = 120; at < n - 30; at += 150 + Math.floor(rng() * 70)) {
      const side = rng() < 0.5 ? -0.78 : 0.78;
      for (let k = 0; k < 3; k++) this.segments[at + k].pads.push({ offset: side });
    }
  }

  segmentAt(z) {
    const n = this.segments.length;
    const idx = Math.floor(z / SEG_LEN) % n;
    return this.segments[(idx + n) % n];
  }

  // Percent through the current lap for a total distance travelled.
  lapFraction(distance) {
    const within = ((distance % this.length) + this.length) % this.length;
    return within / this.length;
  }

  curveAhead(z, lookaheadSegs) {
    let worst = 0;
    const base = Math.floor(z / SEG_LEN);
    for (let i = 4; i < lookaheadSegs; i += 4) {
      const seg = this.segments[((base + i) % this.segments.length + this.segments.length) % this.segments.length];
      if (Math.abs(seg.curve) > Math.abs(worst)) worst = seg.curve;
    }
    return worst;
  }
}

export function project(p, cameraX, cameraY, cameraZ, width, height) {
  const dz = p.world.z - cameraZ;
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = dz;
  const scale = dz > 0 ? 0.84 / dz : 0.0001;
  p.screen.scale = scale;
  p.screen.x = Math.round(width / 2 + scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - scale * p.camera.y * height / 2);
  p.screen.w = Math.round(scale * ROAD_W * width / 2);
}

export { clamp };
