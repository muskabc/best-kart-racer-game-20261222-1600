// Deterministic seeded random numbers, so a ?seed= replay and the
// screenshot scenes always lay out the same way.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  // mulberry32: tiny, fast, good enough for scenery and item rolls.
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, low, high) {
  return low + rng() * (high - low);
}

export function rngInt(rng, low, highInclusive) {
  return low + Math.floor(rng() * (highInclusive - low + 1));
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function shuffleWithRng(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

// A stable hash of a string, used to seed per-racer personality quirks.
export function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
