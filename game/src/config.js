// Prism Peak Kart Rally — shared tuning, the racer roster and the item table.
// Everything visual is drawn in code; names, colours and items are original.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const RACE_LAPS = 3;
export const RACER_COUNT = 8;

// Kart handling. Speeds are world units per second; the track is roughly
// 2600 x 1900 units, so a clean lap takes a little under a minute.
export const KART = {
  topSpeed: 560,
  reverseTopSpeed: 170,
  accel: 430,
  brakeDecel: 720,
  coastDecel: 130,
  turnRate: 3.35,          // radians per second at full lock
  grip: 7.5,               // how fast sideways velocity bleeds off
  driftGrip: 1.55,         // sideways velocity kept while drifting
  driftTurnBoost: 1.42,    // steering authority multiplier in a drift
  driftChargeSeconds: 1.15,
  driftBoostSpeed: 760,
  driftBoostSeconds: 0.85,
  offroadTopSpeed: 235,
  offroadDrag: 1.9,
  boostTopSpeed: 830,
  boostAccel: 900,
  spinSeconds: 1.25,       // a hit spins you exactly once
  radius: 24,
  length: 52,
  width: 36,
};

// The eight racers. The player picks one on the menu; the rest are AI.
export const RACERS = [
  { name: 'Pippa',  body: '#e63b4e', trim: '#ffd23f', helmet: '#fff3d6', skill: 0.97, aggression: 0.55 },
  { name: 'Bram',   body: '#2f7fe0', trim: '#bfe3ff', helmet: '#10365e', skill: 0.99, aggression: 0.7 },
  { name: 'Suki',   body: '#ff8a2a', trim: '#5b2d8e', helmet: '#ffe9d2', skill: 0.95, aggression: 0.45 },
  { name: 'Otto',   body: '#37b24d', trim: '#fff3bf', helmet: '#173d22', skill: 0.93, aggression: 0.35 },
  { name: 'Vera',   body: '#9775fa', trim: '#ffe3f1', helmet: '#2b1650', skill: 1.0,  aggression: 0.8 },
  { name: 'Milo',   body: '#12b5a5', trim: '#083f3a', helmet: '#e6fffb', skill: 0.94, aggression: 0.5 },
  { name: 'Tova',   body: '#f5c518', trim: '#8a4b08', helmet: '#fff8db', skill: 0.96, aggression: 0.6 },
  { name: 'Ren',    body: '#495057', trim: '#ff6b9d', helmet: '#f1f3f5', skill: 0.98, aggression: 0.65 },
];

// Items are weighted by race position: leaders get defensive tools,
// tail-enders get the comeback rockets. Weights are [front, mid, back].
export const ITEMS = {
  flare:   { label: 'Sunflare Boost',  icon: 'flare',   weights: [3, 5, 6],  colour: '#ff922b' },
  triple:  { label: 'Triple Sunflare', icon: 'triple',  weights: [0, 2, 4],  colour: '#ff6b1a' },
  dart:    { label: 'Comet Dart',      icon: 'dart',    weights: [4, 5, 3],  colour: '#4dabf7' },
  seeker:  { label: 'Seeker Comet',    icon: 'seeker',  weights: [0, 3, 5],  colour: '#b197fc' },
  slick:   { label: 'Bubble Slick',    icon: 'slick',   weights: [6, 3, 1],  colour: '#63e6be' },
  shield:  { label: 'Prism Shield',    icon: 'shield',  weights: [5, 4, 2],  colour: '#66d9e8' },
  meteor:  { label: 'Meteor Rush',     icon: 'meteor',  weights: [0, 1, 4],  colour: '#ffd43b' },
  storm:   { label: 'Static Storm',    icon: 'storm',   weights: [0, 1, 3],  colour: '#e599f7' },
};

export const ITEM_KEYS = Object.keys(ITEMS);

export function itemWeightsForPlace(place, fieldSize) {
  const band = place <= 2 ? 0 : place >= fieldSize - 1 ? 2 : 1;
  return ITEM_KEYS.map((key) => ({ key, weight: ITEMS[key].weights[band] }));
}

// Menu difficulty scales AI pace and how sharply they use items.
export const DIFFICULTIES = [
  { id: 'cruise', label: 'Sunday Cruise', aiPace: 0.9,  aiItemDelay: 2.6 },
  { id: 'rally',  label: 'Rally',         aiPace: 0.965, aiItemDelay: 1.6 },
  { id: 'summit', label: 'Summit Cup',    aiPace: 1.015, aiItemDelay: 0.9 },
];

export const PALETTE = {
  grassLight: '#57a047',
  grassDark: '#4c8f3e',
  grassStripe: '#5fab4e',
  asphalt: '#4a4f57',
  asphaltEdge: '#3a3e45',
  kerbRed: '#d64550',
  kerbWhite: '#f4f1e6',
  dirt: '#b08954',
  dirtDark: '#96703f',
  water: '#3d9bd6',
  sand: '#ecd9a0',
  ink: '#17242e',
  paper: '#fff8ea',
};
