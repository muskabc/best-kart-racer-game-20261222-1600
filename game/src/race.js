// Race state and rules: the grid, the countdown, unwrapped progress and
// lap counting, live standings, boost pads, finish order and the results
// table. Rendering and driving live elsewhere; this module owns "what is
// true about the race right now".

import { RACERS, RACE_LAPS, DIFFICULTIES } from './config.js';
import { SAMPLES, SAMPLE_COUNT, BOOST_PADS, makeItemBoxes, makeScenery } from './track.js';
import { createKart, stepKart, collideKarts, grantBoost } from './physics.js';
import { makeAiBrain, aiControls } from './ai.js';
import { checkItemBoxPickups, useHeldItem, stepProjectiles, stepSlicks } from './items.js';
import { createParticleField, emitKartParticles, stepParticles } from './particles.js';
import { makeRng, shuffleWithRng } from './rng.js';

export function createRace(options) {
  const seed = options.seed ?? 1;
  const rng = makeRng(seed * 2654435761);
  const difficulty = DIFFICULTIES[options.difficultyIndex ?? 1];
  const playerRacer = RACERS[options.playerIndex ?? 0];

  // Grid order: the player starts mid-pack so there is racing to do,
  // rivals shuffled around them by the seed.
  const rivals = shuffleWithRng(rng, RACERS.filter((r) => r !== playerRacer));
  const gridOrder = [];
  let rivalCursor = 0;
  for (let slot = 0; slot < RACERS.length; slot++) {
    if (slot === 5) gridOrder.push(playerRacer);
    else gridOrder.push(rivals[rivalCursor++]);
  }

  const karts = gridOrder.map((racer, slot) => {
    const kart = createKart(racer, slot, racer === playerRacer);
    if (!kart.isPlayer) kart.ai = makeAiBrain(kart, difficulty);
    return kart;
  });

  return {
    seed,
    rng,
    difficulty,
    karts,
    player: karts.find((k) => k.isPlayer),
    phase: 'countdown',       // countdown -> racing -> finished (player done)
    countdown: 3.6,           // 3, 2, 1, GO
    countdownShown: 4,
    time: 0,                  // seconds since GO
    wallTime: 0,              // seconds since the race object existed
    laps: RACE_LAPS,
    itemBoxes: makeItemBoxes(),
    projectiles: [],
    slicks: [],
    scenery: makeScenery(seed),
    particles: createParticleField(),
    events: [],
    message: null,            // { text, sub, until }
    finishOrder: [],
    playerFinishPlace: null,
    padCooldowns: new Map(),
    lastLeader: null,
  };
}

export function showMessage(race, text, sub, seconds) {
  race.message = { text, sub: sub || '', until: race.wallTime + (seconds || 2.2) };
}

// Advance the whole simulation one fixed step. playerControls comes from
// the keyboard (or a shot scene); item presses are edge-triggered outside.
export function stepRace(race, playerControls, dt) {
  race.wallTime += dt;
  const events = race.events;
  events.length = 0;

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown - 0.6);
    if (shown !== race.countdownShown && shown >= 0 && shown <= 3) {
      race.countdownShown = shown;
      events.push({ type: 'countdown', value: shown });
    }
    // Karts may rev but not move: a held throttle at GO is a clean launch,
    // and jumping the start simply does nothing.
    for (const kart of race.karts) {
      kart.steerVisual = kart.isPlayer ? playerControls.steer : 0;
      kart.wheelSpin += (kart.isPlayer && playerControls.throttle > 0 ? 9 : 1.5) * dt;
    }
    stepParticles(race.particles, dt);
    if (race.countdown <= 0.6) {
      race.phase = 'racing';
      race.time = 0;
      for (const kart of race.karts) kart.lapStartTime = 0;
      showMessage(race, 'GO!', '', 1.1);
    }
    return events;
  }

  race.time += dt;

  for (const kart of race.karts) {
    let controls;
    if (kart.isPlayer && !kart.finished) {
      controls = playerControls;
    } else {
      controls = aiControls(kart, race, dt);
      if (controls.useItem) useHeldItem(kart, race, events);
    }
    stepKart(kart, controls, dt, events);
    updateProgress(kart, race, events);
    emitKartParticles(race.particles, kart, dt);
  }

  collideKarts(race.karts, events);
  checkBoostPads(race, events);
  checkItemBoxPickups(race, dt, events);
  stepProjectiles(race, dt, events);
  stepSlicks(race, dt, events);
  stepParticles(race.particles, dt);
  updateStandings(race);

  if (race.player.finished && race.phase === 'racing') {
    race.phase = 'finished';
    race.finishedAt = race.wallTime;
  }
  return events;
}

// Progress is measured in centreline samples past the start line, unwrapped
// across laps. Each kart searches a window around its last index; the
// shortcut chord still resolves because the nearest sample along the bulge
// moves forward as you cut across it.
function updateProgress(kart, race, events) {
  const window = 56;
  let bestIndex = kart.sampleIndex;
  let bestDist = Infinity;
  for (let offset = -window; offset <= window; offset++) {
    const i = ((kart.sampleIndex + offset) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT;
    const dx = kart.x - SAMPLES[i].x;
    const dy = kart.y - SAMPLES[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; bestIndex = i; }
  }
  let delta = bestIndex - kart.sampleIndex;
  if (delta > SAMPLE_COUNT / 2) delta -= SAMPLE_COUNT;
  if (delta < -SAMPLE_COUNT / 2) delta += SAMPLE_COUNT;
  kart.sampleIndex = bestIndex;
  // A kart moves at most a sample or two per step; clamping the delta
  // keeps a wide off-road excursion near another part of the circuit from
  // teleporting progress, while the shortcut still advances briskly.
  kart.progress += Math.max(-7, Math.min(7, delta));

  // Laps derive from unwrapped progress thresholds (one lap of samples
  // past the line starts lap 2, and so on), so a crossing can never be
  // missed however wide the kart runs over the line.
  const derivedLap = kart.progress < 0
    ? 1
    : 1 + Math.floor(kart.progress / SAMPLE_COUNT);
  if (derivedLap > kart.lap && race.phase !== 'countdown' && !kart.finished) {
    onLapCrossing(kart, race, events, derivedLap);
  }
}

function onLapCrossing(kart, race, events, newLap) {
  const lapTime = race.time - kart.lapStartTime;
  if (lapTime > 8) {
    kart.lapTimes.push(lapTime);
    if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
  }
  kart.lap = newLap;
  kart.lapStartTime = race.time;
  if (kart.lap > race.laps) {
    kart.finished = true;
    kart.finishTime = race.time;
    race.finishOrder.push(kart);
    kart.place = race.finishOrder.length;
    if (kart.isPlayer) race.playerFinishPlace = kart.place;
    events.push({ type: 'finish', kart, place: kart.place });
  } else {
    events.push({ type: 'lap', kart, lap: kart.lap });
    if (kart.isPlayer && kart.lap === race.laps) {
      showMessage(race, 'FINAL LAP!', 'Bring it home, ' + kart.name, 2.4);
    } else if (kart.isPlayer) {
      showMessage(race, 'LAP ' + kart.lap + ' / ' + race.laps,
        'Last lap ' + formatTime(lapTime), 2.0);
    }
  }
}

function checkBoostPads(race, events) {
  for (const kart of race.karts) {
    if (kart.finished || kart.spinTimer > 0) continue;
    for (const pad of BOOST_PADS) {
      const dx = kart.x - pad.x;
      const dy = kart.y - pad.y;
      if (dx * dx + dy * dy > pad.radius * pad.radius) continue;
      const key = kart.id + ':' + pad.index;
      if ((race.padCooldowns.get(key) || 0) > race.time) continue;
      race.padCooldowns.set(key, race.time + 2.5);
      grantBoost(kart, 0.85, 'pad');
      events.push({ type: 'boost-pad', kart, pad });
    }
  }
}

export function updateStandings(race) {
  const sorted = race.karts.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => {
    if (!kart.finished) kart.place = i + 1;
  });
  race.standings = sorted;
  const leader = sorted[0];
  if (race.lastLeader && leader !== race.lastLeader && race.phase === 'racing') {
    race.events.push({ type: 'lead-change', kart: leader });
  }
  race.lastLeader = leader;
  return sorted;
}

// Final table: finishers by time, then everyone else by progress, with an
// estimated total time for racers still out on the course.
export function resultsTable(race) {
  const sorted = updateStandings(race);
  return sorted.map((kart, i) => ({
    place: i + 1,
    kart,
    time: kart.finished ? kart.finishTime : estimateFinishTime(kart, race),
    estimated: !kart.finished,
    bestLap: kart.bestLap,
  }));
}

function estimateFinishTime(kart, race) {
  const totalSamples = race.laps * SAMPLE_COUNT;
  const remaining = Math.max(0, totalSamples - kart.progress);
  const pace = Math.max(180, Math.min(560, Math.abs(kart.speed) || 380));
  return race.time + (remaining * 14) / pace;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return minutes + ':' + String(whole).padStart(2, '0') + '.' + tenth;
}

export function ordinal(place) {
  const suffix = place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th';
  return place + suffix;
}
