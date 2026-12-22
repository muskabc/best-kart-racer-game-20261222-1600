// Kart bodies and the driving model: velocity split into forward and
// sideways parts so grip, drifting and off-road drag all read clearly.
// A drift is deliberate (hold the drift key while steering), charges a
// boost in two stages, and releases it when you let go.

import { KART } from './config.js';
import { pointAt, surfaceAt, START_INDEX, SAMPLE_COUNT } from './track.js';

let nextKartId = 1;

export function createKart(racer, gridSlot, isPlayer) {
  // Two-by-four starting grid behind the line, pole on the inside.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const index = START_INDEX - 6 - row * 7;
  const lateral = col === 0 ? -46 : 46;
  const spot = pointAt(index, lateral);
  return {
    id: nextKartId++,
    racer,
    name: racer.name,
    isPlayer,
    gridSlot,
    x: spot.x, y: spot.y,
    vx: 0, vy: 0,
    heading: spot.angle,
    steerVisual: 0,
    sampleIndex: ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT,
    progress: -6 - row * 7,   // samples past the line, unwrapped
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    place: gridSlot + 1,
    finished: false,
    finishTime: null,
    // driving state
    drifting: false,
    driftDirection: 0,
    driftCharge: 0,
    boostTimer: 0,
    boostKind: null,
    spinTimer: 0,
    spinAngle: 0,
    shieldTimer: 0,
    meteorTimer: 0,
    shrunkTimer: 0,
    surface: 'asphalt',
    speed: 0,
    // items
    heldItem: null,
    itemCount: 0,
    rouletteTimer: 0,
    // ai personality, filled by ai.js
    ai: null,
    // presentation
    wheelSpin: 0,
    squash: 0,
    nameFlash: 0,
  };
}

// controls: { throttle: -1..1, steer: -1..1, drift: bool }
export function stepKart(kart, controls, dt, events) {
  const forwardX = Math.cos(kart.heading);
  const forwardY = Math.sin(kart.heading);
  const rightX = -forwardY;
  const rightY = forwardX;
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;
  let sideSpeed = kart.vx * rightX + kart.vy * rightY;

  kart.surface = surfaceAt(kart.x, kart.y, kart.sampleIndex);
  const offroad = kart.surface === 'grass';
  const onDirt = kart.surface === 'dirt';

  // --- spin-out: exactly one full rotation, no steering, then control back
  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    const t = Math.max(0, kart.spinTimer) / KART.spinSeconds;
    kart.spinAngle = (1 - t) * Math.PI * 2;
    forwardSpeed *= Math.pow(0.12, dt);
    sideSpeed *= Math.pow(0.12, dt);
    kart.drifting = false;
    kart.driftCharge = 0;
    writeVelocity(kart, forwardX, forwardY, rightX, rightY, forwardSpeed, sideSpeed);
    integrate(kart, dt);
    return;
  }
  kart.spinAngle = 0;

  // --- steering authority grows with speed, fades at a standstill
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 190);
  const reversing = forwardSpeed < -12;
  let turn = controls.steer * KART.turnRate * speedFactor * (reversing ? -1 : 1);

  // --- drift: enter with steer + drift key at speed, hold the slide
  const wantsDrift = controls.drift && Math.abs(controls.steer) > 0.25 &&
    forwardSpeed > 250 && !offroad;
  if (wantsDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDirection = Math.sign(controls.steer);
    kart.driftCharge = 0;
    events.push({ type: 'drift-start', kart });
  }
  if (kart.drifting) {
    if (!controls.drift || forwardSpeed < 150) {
      releaseDriftBoost(kart, events);
    } else {
      // Steering into the slide tightens it, counter-steering opens it up.
      const into = controls.steer * kart.driftDirection;
      turn = kart.driftDirection * KART.turnRate * KART.driftTurnBoost *
        (0.72 + 0.45 * Math.max(-1, Math.min(1, into)));
      kart.driftCharge += dt * (0.75 + 0.5 * Math.abs(controls.steer));
      if (kart.driftCharge >= KART.driftChargeSeconds && !kart.driftChargedPing) {
        kart.driftChargedPing = true;
        events.push({ type: 'drift-charged', kart });
      }
    }
  }

  kart.heading += turn * dt;
  kart.steerVisual += (controls.steer - kart.steerVisual) * Math.min(1, dt * 14);

  // Re-split velocity along the new heading.
  const nfx = Math.cos(kart.heading);
  const nfy = Math.sin(kart.heading);
  const nrx = -nfy;
  const nry = nfx;
  forwardSpeed = kart.vx * nfx + kart.vy * nfy;
  sideSpeed = kart.vx * nrx + kart.vy * nry;

  // --- grip kills sideways slide; a drift keeps most of it
  const grip = kart.drifting ? KART.driftGrip : KART.grip;
  sideSpeed *= Math.exp(-grip * dt);

  // --- engine, brakes, boost, surface drag
  const boosting = kart.boostTimer > 0 || kart.meteorTimer > 0;
  if (kart.boostTimer > 0) kart.boostTimer -= dt;
  if (kart.meteorTimer > 0) kart.meteorTimer -= dt;
  if (kart.shieldTimer > 0) kart.shieldTimer -= dt;
  if (kart.shrunkTimer > 0) kart.shrunkTimer -= dt;

  let top = KART.topSpeed;
  if (kart.shrunkTimer > 0) top *= 0.62;
  if (offroad) top = Math.min(top, KART.offroadTopSpeed);
  if (onDirt) top = Math.min(top, KART.topSpeed * 0.82);
  if (boosting) top = Math.max(top, KART.boostTopSpeed);

  if (controls.throttle > 0) {
    const accel = boosting ? KART.boostAccel : KART.accel;
    forwardSpeed += accel * controls.throttle * dt * (1 - Math.max(0, forwardSpeed) / (top * 1.35));
  } else if (controls.throttle < 0) {
    if (forwardSpeed > 30) forwardSpeed -= KART.brakeDecel * dt;
    else forwardSpeed = Math.max(-KART.reverseTopSpeed, forwardSpeed - KART.accel * 0.55 * dt);
  } else {
    forwardSpeed -= Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed), KART.coastDecel * dt);
  }
  if (boosting && forwardSpeed < KART.boostTopSpeed * 0.92) {
    forwardSpeed += KART.boostAccel * 0.8 * dt;
  }
  if (forwardSpeed > top) {
    const bleed = offroad ? KART.offroadDrag * 260 : 300;
    forwardSpeed = Math.max(top, forwardSpeed - bleed * dt);
  }
  if (kart.drifting) forwardSpeed -= 26 * dt; // a slide costs a little pace

  writeVelocity(kart, nfx, nfy, nrx, nry, forwardSpeed, sideSpeed);
  integrate(kart, dt);
  kart.speed = forwardSpeed;
  kart.wheelSpin += forwardSpeed * dt * 0.09;
  kart.squash = Math.max(0, kart.squash - dt * 3.2);
}

function writeVelocity(kart, fx, fy, rx, ry, forwardSpeed, sideSpeed) {
  kart.vx = fx * forwardSpeed + rx * sideSpeed;
  kart.vy = fy * forwardSpeed + ry * sideSpeed;
  kart.speed = forwardSpeed;
}

function integrate(kart, dt) {
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
}

function releaseDriftBoost(kart, events) {
  const charge = kart.driftCharge;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftChargedPing = false;
  if (charge >= KART.driftChargeSeconds) {
    const strong = charge >= KART.driftChargeSeconds * 1.9;
    kart.boostTimer = Math.max(kart.boostTimer, strong ? 1.25 : KART.driftBoostSeconds);
    kart.boostKind = strong ? 'drift-strong' : 'drift';
    events.push({ type: 'drift-boost', kart, strong });
  } else {
    events.push({ type: 'drift-fizzle', kart });
  }
}

// Kart-on-kart contact: soft push apart plus a speed exchange, so a nudge
// costs momentum but never launches anyone. A Meteor Rush kart barges
// through and spins whoever it touches.
export function collideKarts(karts, events) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = KART.radius * 1.72;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        a.squash = Math.min(1, Math.abs(rel) / 320);
        b.squash = a.squash;
        if (Math.abs(rel) > 90) events.push({ type: 'bump', a, b, strength: Math.abs(rel) });
      }
      if (a.meteorTimer > 0 && b.spinTimer <= 0 && b.shieldTimer <= 0) {
        spinOut(b, events, a);
      } else if (b.meteorTimer > 0 && a.spinTimer <= 0 && a.shieldTimer <= 0) {
        spinOut(a, events, b);
      }
    }
  }
}

export function spinOut(kart, events, byKart) {
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    events.push({ type: 'shield-block', kart });
    return false;
  }
  if (kart.meteorTimer > 0 || kart.spinTimer > 0) return false;
  kart.spinTimer = KART.spinSeconds;
  kart.boostTimer = 0;
  events.push({ type: 'spin', kart, by: byKart || null });
  return true;
}

export function grantBoost(kart, seconds, kind) {
  kart.boostTimer = Math.max(kart.boostTimer, seconds);
  kart.boostKind = kind;
}
