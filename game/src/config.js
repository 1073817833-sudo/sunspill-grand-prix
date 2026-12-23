// Sunspill Grand Prix — shared constants, racer roster, items and track themes.

export const W = 960;
export const H = 540;
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per rumble-strip colour swap
export const ROAD_W = 2150;          // half-width of the road in world units
export const LANES = 3;
export const CAM_H = 1180;           // camera height above the road
export const CAM_DEPTH = 0.84;       // 1 / tan(fieldOfView / 2)
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 150;        // segments drawn ahead
export const FOG_DENSITY = 5;
export const MAX_SPEED = SEG_LEN * 62;
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED / 1.15;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED / 1.1;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const CENTRIFUGAL = 0.31;
export const TOTAL_LAPS = 3;
export const STEP = 1 / 60;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (pct / 2);
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
};
export const fmtTime = (t) => {
  if (!isFinite(t) || t == null) return "--:--.-";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
};

// A tiny seeded RNG so ?seed= races and screenshots are reproducible.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The eight racers. The player is YOU (sunset orange); rivals each keep a colour
// and a temperament: pace is their cruising fraction of top speed, nerve is how
// late they brake for curves, wander is how much they hunt for a racing line.
export const RACERS = [
  { name: "YOU",    body: "#ff7a2f", trim: "#ffd23f", helmet: "#fff3e0", pace: 1.0,   nerve: 1.0,  wander: 0 },
  { name: "MIRA",   body: "#e6397a", trim: "#ffd6e8", helmet: "#ffeef6", pace: 0.965, nerve: 0.92, wander: 0.5 },
  { name: "KOBO",   body: "#2ec4b6", trim: "#d8fff8", helmet: "#eafffb", pace: 0.955, nerve: 0.85, wander: 0.8 },
  { name: "VESPER", body: "#7b5cff", trim: "#e2dbff", helmet: "#f1ecff", pace: 0.975, nerve: 0.97, wander: 0.35 },
  { name: "TALO",   body: "#3fa7ff", trim: "#d9efff", helmet: "#eef7ff", pace: 0.945, nerve: 0.8,  wander: 0.9 },
  { name: "JUNIPER",body: "#57cc5e", trim: "#e4ffd9", helmet: "#f2ffe9", pace: 0.95,  nerve: 0.88, wander: 0.65 },
  { name: "ONYX",   body: "#39415e", trim: "#ffb35c", helmet: "#ffd9a8", pace: 0.97,  nerve: 1.0,  wander: 0.25 },
  { name: "PIPPA",  body: "#ffd23f", trim: "#8a5a12", helmet: "#fff8dd", pace: 0.935, nerve: 0.78, wander: 1.0 },
];

// Items rolled from a prism box. Weights shift with race position: leaders mostly
// draw defence, the back of the pack draws comebacks.
export const ITEMS = {
  sunburst: { label: "SUNBURST", icon: "burst", blurb: "A pocket of sunset — instant boost." },
  tideorb:  { label: "TIDE ORB", icon: "orb",   blurb: "Rolls ahead and spins the first kart it meets." },
  oilslick: { label: "OIL SLICK", icon: "slick", blurb: "Dropped behind you. One spin, no mercy." },
  aegis:    { label: "AEGIS BUBBLE", icon: "aegis", blurb: "A soap-bright shield that eats one hit." },
  comet:    { label: "COMET STAR", icon: "comet", blurb: "Briefly untouchable, and very fast." },
};

export function rollItem(rng, place, fieldSize) {
  const back = (place - 1) / Math.max(1, fieldSize - 1); // 0 leader … 1 last
  const table = [
    ["sunburst", 26 + back * 10],
    ["tideorb", 20 + back * 16],
    ["oilslick", 30 - back * 14],
    ["aegis", 18 - back * 6],
    ["comet", 2 + back * 26],
  ];
  let total = 0;
  for (const [, w] of table) total += w;
  let r = rng() * total;
  for (const [id, w] of table) { r -= w; if (r <= 0) return id; }
  return "sunburst";
}

// Two circuits, same skeleton builder, different temperaments and palettes.
export const TRACKS = [
  {
    id: "coast", name: "Sunspill Coast", tag: "Sea air, long sweepers, one brave hairpin",
    sky: ["#2a1450", "#7a2d6e", "#e85d75", "#ffb35c"], sun: "#ffd98a",
    sea: "#2a6f97", far: "#4a2566", near: "#33194f",
    grass: ["#2e8b6e", "#27805f"], road: ["#5b5566", "#554f60"], rumble: ["#f4f1ea", "#e6397a"],
    lane: "#ffe9c9", fog: "#e88ca0", deco: "palm",
  },
  {
    id: "dunes", name: "Dusk Dunes", tag: "Blind crests and a canyon squeeze",
    sky: ["#160f38", "#4b2a72", "#b84a6e", "#ff9e5e"], sun: "#ffc46b",
    sea: "#7a4a8f", far: "#5e2f52", near: "#3d1e42",
    grass: ["#c98a4b", "#bd7f42"], road: ["#6b5a52", "#63534c"], rumble: ["#fff3e0", "#2ec4b6"],
    lane: "#ffe9c9", fog: "#d98a7a", deco: "cactus",
  },
];

export const DIFFICULTIES = [
  { id: "cruise", name: "CRUISE", paceScale: 0.93, rubber: 0.012 },
  { id: "grand", name: "GRAND PRIX", paceScale: 1.0, rubber: 0.02 },
  { id: "sunset", name: "SUNSET CUP", paceScale: 1.06, rubber: 0.028 },
];
