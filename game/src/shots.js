// Deterministic screenshot scenes. ?shot=start|play|drift|finish&seed=N
// parks the race in a composed moment — grid, mid-race pack with items,
// a charged drift, the finish — so screenshots are real renders of the
// game's own code, identical on every run with the same seed.

import { SAMPLE_COUNT, START_INDEX, pointAt } from './track.js';
import { updateStandings, showMessage } from './race.js';
import { burst, confettiBurst } from './particles.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') || 7) || 7 };
}

// Place a kart at a track fraction with a lateral offset and a speed,
// keeping its progress bookkeeping consistent with where it sits.
function placeKart(race, kart, fraction, lateral, speed, lap) {
  const index = START_INDEX + SAMPLE_COUNT * fraction;
  const spot = pointAt(index, lateral);
  kart.x = spot.x;
  kart.y = spot.y;
  kart.heading = spot.angle;
  kart.vx = Math.cos(spot.angle) * speed;
  kart.vy = Math.sin(spot.angle) * speed;
  kart.speed = speed;
  kart.sampleIndex = ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  kart.lap = lap;
  kart.progress = (lap - 1) * SAMPLE_COUNT + SAMPLE_COUNT * fraction;
  kart.lapStartTime = 0;
  kart.steerVisual = 0;
}

function orderByGrid(race) {
  return race.karts.slice().sort((a, b) => a.gridSlot - b.gridSlot);
}

export function setupShot(race, shotName) {
  race.phase = 'racing';
  race.countdown = 0;
  race.message = null;
  const grid = orderByGrid(race);
  const player = race.player;
  const rivals = grid.filter((k) => k !== player);

  if (shotName === 'start') {
    // The grid moments after GO: everyone launching, gantry overhead,
    // item boxes visible up the straight. Karts keep their grid spots.
    race.time = 0.4;
    race.wallTime = 4.2;
    grid.forEach((kart, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const index = START_INDEX - 4 - row * 6.5;
      const spot = pointAt(index, col === 0 ? -47 : 47);
      kart.x = spot.x;
      kart.y = spot.y;
      kart.heading = spot.angle;
      const speed = 150 - row * 18;
      kart.vx = Math.cos(spot.angle) * speed;
      kart.vy = Math.sin(spot.angle) * speed;
      kart.speed = speed;
      kart.sampleIndex = ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
      kart.progress = -4 - row * 6.5;
      kart.lap = 1;
    });
    showMessage(race, 'GO!', '', 60);
    race.cameraFocus = { x: pointAt(START_INDEX + 6, 0).x, y: pointAt(START_INDEX + 6, 0).y, zoom: 0.86 };
  } else if (shotName === 'play') {
    // Lap 2, player third in a tight pack approaching an item row, a comet
    // dart in flight and a bubble slick waiting on the racing line.
    race.time = 31.2;
    race.wallTime = 78;
    const base = 0.108;
    placeKart(race, rivals[0], base + 0.028, -38, 520, 2);
    placeKart(race, rivals[1], base + 0.019, 42, 512, 2);
    placeKart(race, player, base + 0.008, -16, 528, 2);
    placeKart(race, rivals[2], base - 0.002, 55, 505, 2);
    placeKart(race, rivals[3], base - 0.011, -58, 498, 2);
    placeKart(race, rivals[4], base - 0.021, 18, 490, 2);
    placeKart(race, rivals[5], base - 0.032, -30, 478, 2);
    placeKart(race, rivals[6], base - 0.045, 48, 462, 2);
    player.heldItem = 'seeker';
    player.itemCount = 1;
    player.bestLap = 26.4;
    player.lapTimes = [26.4];
    rivals[1].shieldTimer = 6;
    // A dart already chasing the leader.
    const dartSpot = pointAt(START_INDEX + SAMPLE_COUNT * (base + 0.02), -30);
    race.projectiles.push({
      x: dartSpot.x, y: dartSpot.y,
      vx: Math.cos(dartSpot.angle) * 660, vy: Math.sin(dartSpot.angle) * 660,
      heading: dartSpot.angle, owner: player, seeking: true, life: 4, trailTimer: 0,
    });
    const slickSpot = pointAt(START_INDEX + SAMPLE_COUNT * (base + 0.042), 34);
    race.slicks.push({
      x: slickSpot.x, y: slickSpot.y, owner: rivals[0],
      bornAt: race.time - 3, radius: 34, wobble: 1.4,
    });
    showMessage(race, 'LAP 2 / 3', 'Last lap 0:26.4', 60);
  } else if (shotName === 'drift') {
    // The summit hairpin: player mid-drift with a charged blue boost,
    // sparks flying, a rival boosting past on the outside.
    race.time = 58.7;
    race.wallTime = 136;
    const base = 0.372;
    placeKart(race, rivals[0], base + 0.03, 52, 470, 3);
    placeKart(race, player, base + 0.012, -30, 455, 3);
    placeKart(race, rivals[1], base + 0.004, 66, 610, 3);
    placeKart(race, rivals[2], base - 0.008, -52, 440, 3);
    placeKart(race, rivals[3], base - 0.02, 24, 428, 3);
    placeKart(race, rivals[4], base - 0.033, -18, 415, 3);
    placeKart(race, rivals[5], base - 0.047, 58, 402, 3);
    placeKart(race, rivals[6], base - 0.062, -44, 388, 3);
    player.drifting = true;
    player.driftDirection = 1;
    player.driftCharge = 1.55;
    player.heading += 0.52;
    player.steerVisual = 1;
    player.heldItem = 'flare';
    player.itemCount = 1;
    player.bestLap = 25.9;
    rivals[1].boostTimer = 0.9;
    rivals[1].boostKind = 'flare';
    // Pre-lay sparks and skid marks so the slide reads in a still frame.
    // The trail follows where the kart has actually travelled (its velocity
    // direction, not where its nose points mid-slide) and curves with the
    // bend it is sliding through.
    const travelAngle = Math.atan2(player.vy, player.vx);
    const perpX = -Math.sin(travelAngle);
    const perpY = Math.cos(travelAngle);
    for (let i = 0; i < 38; i++) {
      const back = i * 6;
      const curve = back * back * 0.0011;
      const px = player.x - Math.cos(travelAngle) * back - perpX * curve;
      const py = player.y - Math.sin(travelAngle) * back - perpY * curve;
      race.particles.skidMarks.push({
        x1: px + perpX * 15, y1: py + perpY * 15,
        x2: px - perpX * 15, y2: py - perpY * 15,
        alpha: 0.36 - i * 0.006,
      });
      if (i < 16 && i % 2 === 0) {
        burst(race.particles, px, py, 2, ['#4dabf7', '#e7f5ff'], 90, 0.5, 4.2);
      }
    }
    showMessage(race, 'FINAL LAP!', 'Bring it home, ' + player.name, 60);
  } else if (shotName === 'finish') {
    // Crossing the line first on the final lap, confetti up, the pack
    // streaming in behind under the gantry.
    race.time = 79.4;
    race.wallTime = 188;
    placeKart(race, player, 0.008, -22, 585, 3);
    placeKart(race, rivals[0], 0.984, 40, 548, 3);
    placeKart(race, rivals[1], 0.974, -48, 536, 3);
    placeKart(race, rivals[2], 0.963, 22, 524, 3);
    placeKart(race, rivals[3], 0.951, -30, 508, 3);
    placeKart(race, rivals[4], 0.938, 56, 492, 3);
    placeKart(race, rivals[5], 0.924, -58, 474, 3);
    placeKart(race, rivals[6], 0.908, 14, 455, 3);
    // Bookkeeping: the player has just finished, rivals still racing.
    player.progress = 3 * SAMPLE_COUNT + 2;
    player.lap = 4;
    player.finished = true;
    player.finishTime = 79.4;
    player.bestLap = 25.6;
    player.boostTimer = 0.7;
    player.boostKind = 'drift-strong';
    race.finishOrder = [player];
    race.playerFinishPlace = 1;
    player.place = 1;
    // Frame the line with the pack streaming in behind the winner.
    const focus = pointAt(START_INDEX + 10, 0);
    race.cameraFocus = { x: focus.x, y: focus.y, zoom: 0.86 };
    race.phase = 'finished';
    race.finishedAt = race.wallTime;
    race.showResults = false; // the crossing itself is the picture
    confettiBurst(race.particles, player.x, player.y - 90, 130);
    burst(race.particles, player.x, player.y, 26, ['#ffd43b', '#ff922b', '#ffffff'], 300, 0.8, 6);
    showMessage(race, 'FINISH!', '1st place — Prism Peak champion', 60);
  }

  updateStandings(race);
  // Frozen scenes: main.js renders without stepping the simulation.
  race.frozen = true;
  return race;
}
