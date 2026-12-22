// Rival drivers. Each AI follows a racing line (apex offsets derived from
// track curvature), brakes for corners it can see coming, drifts the long
// bends, occasionally tries the dirt shortcut, defends its line when a
// rival is close behind, and fires items with human-ish hesitation.

import {
  sampleAt, pointAt, SAMPLE_COUNT, START_INDEX, SHORTCUT, TRACK_HALF_WIDTH,
} from './track.js';
import { hashString } from './rng.js';

export function makeAiBrain(kart, difficulty) {
  const seed = hashString(kart.name);
  return {
    pace: kart.racer.skill * difficulty.aiPace,
    itemDelay: difficulty.aiItemDelay * (0.7 + (seed % 60) / 100),
    itemTimer: 1 + (seed % 100) / 50,
    laneBias: ((seed >> 3) % 100) / 100 - 0.5,   // preferred side of the road
    bravery: 0.75 + ((seed >> 5) % 50) / 100,    // corner entry commitment
    shortcutMood: (seed >> 7) % 3 === 0,          // some rivals love the dirt
    wobblePhase: (seed % 628) / 100,
    stuckTimer: 0,
    reverseTimer: 0,
    driftHold: 0,
  };
}

// Racing-line lateral offset at a sample: swing wide before a bend, clip
// the apex through it, run wide again on exit. Curvature sign tells which
// side the apex is on.
function racingLineOffset(index, laneBias) {
  const here = sampleAt(index).curvature;
  const ahead = sampleAt(index + 16).curvature;
  const blend = here * 0.45 + ahead * 0.55;
  const offset = Math.max(-1, Math.min(1, blend * 2.6)) * (TRACK_HALF_WIDTH - 42);
  return offset + laneBias * 26;
}

// How fast the corner ahead can be taken, from the sharpest curvature in
// the braking window. Curvature is radians of heading change over about
// ten samples (140 units), so the corner radius is roughly 140/curvature
// and a kart that can turn at ~2.3 rad/s holds radius*speed accordingly.
function cornerSpeedLimit(index, bravery) {
  let sharpest = 0;
  for (let step = 4; step <= 40; step += 4) {
    // Bends further away matter less: there is still road to brake on.
    const weight = 1 - step / 95;
    sharpest = Math.max(sharpest, Math.abs(sampleAt(index + step).curvature) * weight);
  }
  if (sharpest < 0.06) return 640;
  const limit = (2.35 * bravery * 140) / sharpest;
  return Math.max(250, Math.min(640, limit));
}

export function aiControls(kart, race, dt) {
  const brain = kart.ai;
  const controls = { throttle: 1, steer: 0, drift: false, useItem: false };
  if (kart.spinTimer > 0 || kart.finished) {
    controls.throttle = kart.finished ? 0.55 : 0;
    if (kart.finished) steerTowardLine(kart, controls, 26);
    return controls;
  }

  // Recovery: if we have barely moved while trying, reverse out and retry.
  if (Math.abs(kart.speed) < 26 && race.phase === 'racing') {
    brain.stuckTimer += dt;
    if (brain.stuckTimer > 1.1) brain.reverseTimer = 0.7;
  } else {
    brain.stuckTimer = 0;
  }
  if (brain.reverseTimer > 0) {
    brain.reverseTimer -= dt;
    controls.throttle = -1;
    controls.steer = -Math.sign(angleToLine(kart, 18)) || 0.6;
    return controls;
  }

  const lookAhead = 9 + Math.abs(kart.speed) * 0.026;
  steerTowardLine(kart, controls, lookAhead);

  // Defend: a rival close behind and alongside means we cover the inside.
  const threat = nearestRivalBehind(kart, race.karts);
  if (threat && threat.gap < 130 && Math.abs(kart.speed) > 200) {
    controls.steer += Math.sign(threat.lateral) * 0.35;
  }

  // Pace: rubber-banding is gentle and capped, so a good player escapes
  // and a struggling one still sees the pack.
  const player = race.player;
  const gapToPlayer = (player.progress - kart.progress) * 14;
  let pace = brain.pace;
  if (gapToPlayer > 900) pace *= 1.045;
  else if (gapToPlayer < -900) pace *= 0.955;

  const limit = cornerSpeedLimit(kart.sampleIndex, brain.bravery) * pace;
  const targetTop = 560 * pace;
  if (kart.speed > limit + 26) controls.throttle = -0.55;
  else if (kart.speed > limit - 10) controls.throttle = 0.25;
  else controls.throttle = 1;
  if (kart.boostTimer > 0 || kart.meteorTimer > 0) controls.throttle = 1;
  if (kart.speed > targetTop + 130 && kart.boostTimer <= 0) controls.throttle = 0;

  // Drift the committed bends: sharp, fast and already turning.
  const bend = sampleAt(kart.sampleIndex + 12).curvature;
  if (brain.driftHold > 0) {
    brain.driftHold -= dt;
    controls.drift = true;
    controls.steer = kart.driftDirection || Math.sign(bend) || controls.steer;
  } else if (Math.abs(bend) > 0.34 && kart.speed > 380 && Math.abs(controls.steer) > 0.5) {
    brain.driftHold = 1.25 + brain.bravery * 0.5;
    controls.drift = true;
  }

  // Item use: wait out the hesitation timer, then check the item makes
  // sense (a dart needs someone ahead, a slick someone behind).
  if (kart.heldItem && kart.rouletteTimer <= 0) {
    brain.itemTimer -= dt;
    if (brain.itemTimer <= 0 && itemMakesSense(kart, race)) {
      controls.useItem = true;
      brain.itemTimer = brain.itemDelay * (0.8 + Math.random() * 0.7);
    }
  }
  return controls;
}

function steerTowardLine(kart, controls, lookAhead) {
  const brain = kart.ai;
  const targetIndex = kart.sampleIndex + lookAhead;
  const lateral = racingLineOffset(targetIndex, brain ? brain.laneBias : 0);
  const target = shortcutTarget(kart) || pointAt(targetIndex, lateral);
  const wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = wanted - kart.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // A slow wander keeps the pack from driving in lockstep.
  const wobble = brain ? Math.sin(performance.now() * 0.0006 + brain.wobblePhase) * 0.05 : 0;
  controls.steer = Math.max(-1, Math.min(1, diff * 2.1 + wobble));
  return diff;
}

function angleToLine(kart, lookAhead) {
  const target = pointAt(kart.sampleIndex + lookAhead, 0);
  let diff = Math.atan2(target.y - kart.y, target.x - kart.x) - kart.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function nearestRivalBehind(kart, karts) {
  let best = null;
  for (const other of karts) {
    if (other === kart) continue;
    const gap = (kart.progress - other.progress) * 14;
    if (gap <= 0 || gap > 220) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const lateral = dx * -Math.sin(kart.heading) + dy * Math.cos(kart.heading);
    if (!best || gap < best.gap) best = { gap, lateral, kart: other };
  }
  return best;
}

function itemMakesSense(kart, race) {
  const ahead = race.karts.some((o) => o !== kart &&
    (o.progress - kart.progress) * 14 > 0 && (o.progress - kart.progress) * 14 < 900);
  const behind = race.karts.some((o) => o !== kart &&
    (kart.progress - o.progress) * 14 > 0 && (kart.progress - o.progress) * 14 < 700);
  switch (kart.heldItem) {
    case 'dart': case 'seeker': return ahead;
    case 'slick': return behind || kart.place <= 2;
    case 'storm': return kart.place >= 4;
    case 'shield': return true;
    default: return kart.surface !== 'grass';
  }
}

export function aiWantsShortcut(kart) {
  return kart.ai && kart.ai.shortcutMood && kart.boostTimer > 0;
}

// Shortcut-minded rivals with a boost burning peel off at the dirt chord
// mouth and aim for its exit; everyone else stays on the asphalt line.
function shortcutTarget(kart) {
  if (!aiWantsShortcut(kart)) return null;
  const relative = ((kart.sampleIndex - START_INDEX) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT;
  const fraction = relative / SAMPLE_COUNT;
  if (fraction < 0.318 || fraction > 0.44) return null;
  return { x: SHORTCUT.bx, y: SHORTCUT.by };
}
