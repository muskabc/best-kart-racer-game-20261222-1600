// Prism Peak Kart Rally — boot, the fixed-step game loop, screen flow
// (menu -> countdown -> race -> results), event-to-sound/particle wiring,
// and the world render pipeline. Game rules live in race.js; this file
// only orchestrates.

import { VIEW_W, VIEW_H } from './config.js';
import { createRace, stepRace, showMessage, ordinal } from './race.js';
import { createInput, pointInRect } from './input.js';
import { createAudioEngine } from './audio.js';
import { useHeldItem } from './items.js';
import { burst, confettiBurst, drawParticles, drawSkidMarks } from './particles.js';
import {
  makeCamera, applyCamera, drawMeadow, drawTrackSurface, drawStartGantry,
  drawItemBoxes, drawScenery, drawGrandstand, drawCloudShadows,
} from './render-track.js';
import { drawKart, drawProjectiles, drawSlicks } from './render-karts.js';
import { drawHud } from './hud.js';
import {
  drawMenu, drawPause, drawResults, MENU_BUTTONS, RESULTS_BUTTONS,
  racerCardRect, difficultyRect,
} from './screens.js';
import { parseShotParams, setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudioEngine();

const shot = parseShotParams(window.location.search);

const ui = {
  screen: 'menu',           // menu | race | results
  paused: false,
  playerIndex: 0,
  difficultyIndex: 1,
  muted: false,
  hover: null,
  time: 0,
  shake: 0,
  seedCounter: 7,
};

let race = null;
let camera = { x: 0, y: 0, zoom: 1 };
let itemKeyWasHeld = false;

if (shot) {
  race = setupShot(createRace({
    seed: shot.seed, playerIndex: 0, difficultyIndex: 1,
  }), shot.shot);
  ui.screen = 'race';
  snapCameraToPlayer();
}

function startRace() {
  ui.seedCounter += 1;
  race = createRace({
    seed: ui.seedCounter * 131 + 17,
    playerIndex: ui.playerIndex,
    difficultyIndex: ui.difficultyIndex,
  });
  ui.screen = 'race';
  ui.paused = false;
  audio.unlock();
  audio.startMusic();
  snapCameraToPlayer();
}

function snapCameraToPlayer() {
  if (!race) return;
  if (race.cameraFocus) {
    camera = { ...race.cameraFocus };
    return;
  }
  camera = makeCamera(race.player, 0.98);
}

function quitToMenu() {
  ui.screen = 'menu';
  ui.paused = false;
  race = null;
  audio.stopMusic();
  audio.updateEngine(0, false, false);
}

// --- per-frame update ------------------------------------------------------

const STEP = 1 / 60;
let accumulator = 0;
let lastTimestamp = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  if (elapsed > 0.25) elapsed = 0.25;
  ui.time += elapsed;

  handlePressedKeys();
  updateHover();

  if (ui.screen === 'menu') {
    handleMenuClicks();
    drawMenu(ctx, ui, ui.time);
    input.clearTransient();
    return;
  }

  if (!race) return;

  if (ui.screen === 'results') {
    handleResultsClicks();
    renderRace(0);
    drawResults(ctx, race, ui, ui.time);
    input.clearTransient();
    return;
  }

  // Racing (or counting down).
  if (!ui.paused && !race.frozen) {
    accumulator += elapsed;
    const controls = input.drivingControls();
    const itemHeld = input.itemKeyHeld();
    if (itemHeld && !itemKeyWasHeld && race.phase === 'racing') {
      const events = [];
      if (useHeldItem(race.player, race, events)) reactToEvents(events);
    }
    itemKeyWasHeld = itemHeld;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepRace(race, controls, STEP);
      reactToEvents(events);
      if (race.phase === 'finished' && race.wallTime - race.finishedAt > 2.6) {
        ui.screen = 'results';
        break;
      }
    }
    updateCamera(elapsed);
    audio.updateEngine(
      race.player.speed / 700, race.player.drifting, race.phase === 'racing');
  }

  renderRace(elapsed);
  drawHud(ctx, race, ui);
  if (ui.paused) drawPause(ctx);
  input.clearTransient();
}

function updateCamera(elapsed) {
  const speedZoom = 1.02 - Math.min(0.14, Math.abs(race.player.speed) / 7000);
  const target = makeCamera(race.player, speedZoom);
  const blend = Math.min(1, elapsed * 5.5);
  camera.x += (target.x - camera.x) * blend;
  camera.y += (target.y - camera.y) * blend;
  camera.zoom += (target.zoom - camera.zoom) * Math.min(1, elapsed * 2.5);
  ui.shake = Math.max(0, ui.shake - elapsed * 26);
}

function renderRace(elapsed) {
  void elapsed;
  const time = race.wallTime;
  ctx.save();
  applyCamera(ctx, camera, VIEW_W, VIEW_H, ui.shake);
  drawMeadow(ctx, camera, VIEW_W, VIEW_H, time);
  drawTrackSurface(ctx);
  drawSkidMarks(ctx, race.particles);
  drawGrandstand(ctx);
  drawSlicks(ctx, race.slicks);
  drawItemBoxes(ctx, race.itemBoxes, time);
  drawScenery(ctx, race.scenery, camera, VIEW_W, VIEW_H, time);
  drawStartGantry(ctx, time);
  drawProjectiles(ctx, race.projectiles, time);
  // Karts sorted by y so overlaps layer like a proper top-down scene.
  const ordered = race.karts.slice().sort((a, b) => a.y - b.y);
  for (const kart of ordered) drawKart(ctx, kart, time);
  drawParticles(ctx, race.particles);
  drawCloudShadows(ctx, camera, VIEW_W, VIEW_H, time);
  ctx.restore();
}

// --- events -> juice -------------------------------------------------------

function reactToEvents(events) {
  for (const event of events) {
    const player = race.player;
    switch (event.type) {
      case 'countdown':
        audio.countdownBeep(event.value === 0);
        break;
      case 'item-box':
        burst(race.particles, event.box.x, event.box.y, 16,
          ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c'], 240, 0.6, 5);
        if (event.kart.isPlayer) audio.itemBox();
        break;
      case 'item-ready':
        if (event.kart.isPlayer) audio.driftCharged();
        break;
      case 'item-use':
        if (event.kart.isPlayer || nearPlayer(event.kart)) {
          if (event.item === 'flare' || event.item === 'triple' || event.item === 'meteor') audio.boost();
          else if (event.item === 'dart' || event.item === 'seeker') audio.dartFired();
          else if (event.item === 'slick') audio.slickDrop();
          else if (event.item === 'storm') audio.storm();
        }
        if (event.item === 'storm') {
          showMessage(race, 'STATIC STORM!',
            event.kart.isPlayer ? 'Everyone ahead is shrunk' : event.kart.name + ' called the storm', 1.8);
          ui.shake = Math.max(ui.shake, 7);
        }
        break;
      case 'drift-charged':
        if (event.kart.isPlayer) audio.driftCharged();
        break;
      case 'drift-boost':
        if (event.kart.isPlayer) audio.boost();
        burst(race.particles, event.kart.x, event.kart.y, 12,
          ['#ffa94d', '#ffd43b', '#ffffff'], 260, 0.45, 5);
        break;
      case 'boost-pad':
        if (event.kart.isPlayer) audio.boost();
        break;
      case 'dart-trail':
        burst(race.particles, event.x, event.y, 1,
          [event.seeking ? '#d0bfff' : '#a5d8ff'], 26, 0.4, 4);
        break;
      case 'dart-hit':
      case 'slick-hit':
      case 'spin':
        burst(race.particles, event.kart.x, event.kart.y, 20,
          ['#ffe066', '#ffffff', event.kart.racer.body], 300, 0.65, 6);
        if (event.kart.isPlayer) {
          audio.hit();
          ui.shake = Math.max(ui.shake, 11);
          showMessage(race, 'SPUN OUT!', 'One full turn — then go', 1.4);
        } else if (event.by && event.by.isPlayer) {
          audio.hit();
          showMessage(race, 'GOT ' + event.kart.name.toUpperCase() + '!', '', 1.3);
        }
        break;
      case 'shield-block':
        burst(race.particles, event.kart.x, event.kart.y, 14, ['#66d9e8', '#ffffff'], 240, 0.5, 5);
        if (event.kart.isPlayer) audio.shieldBlock();
        break;
      case 'bump':
        if (event.a.isPlayer || event.b.isPlayer) {
          audio.bump();
          ui.shake = Math.max(ui.shake, Math.min(8, event.strength / 55));
        }
        break;
      case 'lap':
        if (event.kart.isPlayer && event.lap < race.laps) audio.lapBell();
        if (event.kart.isPlayer && event.lap === race.laps) audio.finalLap();
        break;
      case 'finish':
        if (event.kart.isPlayer) {
          audio.finishFanfare();
          confettiBurst(race.particles, player.x, player.y - 80, 150);
          showMessage(race, 'FINISH!',
            ordinal(event.place) + ' place' + (event.place === 1 ? ' — champion!' : ''), 3.2);
        }
        break;
      case 'lead-change':
        if (event.kart.isPlayer && race.time > 4) {
          showMessage(race, 'IN THE LEAD!', 'Defend the inside', 1.6);
        }
        break;
      default:
        break;
    }
  }
}

function nearPlayer(kart) {
  const dx = kart.x - race.player.x;
  const dy = kart.y - race.player.y;
  return dx * dx + dy * dy < 700 * 700;
}

// --- keyboard and mouse flow ------------------------------------------------

function handlePressedKeys() {
  for (const code of input.takePressed()) {
    if (code === 'KeyM') toggleMute();
    if (ui.screen === 'menu') {
      if (code === 'Enter' || code === 'Space') { audio.unlock(); startRace(); }
      if (code === 'ArrowLeft' || code === 'KeyA') {
        ui.playerIndex = (ui.playerIndex + 7) % 8;
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        ui.playerIndex = (ui.playerIndex + 1) % 8;
      }
      if (code === 'ArrowUp' || code === 'KeyW') {
        ui.difficultyIndex = (ui.difficultyIndex + 2) % 3;
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        ui.difficultyIndex = (ui.difficultyIndex + 1) % 3;
      }
    } else if (ui.screen === 'race') {
      if (code === 'KeyP' || code === 'Escape') ui.paused = !ui.paused;
      if (ui.paused && code === 'KeyR') startRace();
      if (ui.paused && code === 'KeyQ') quitToMenu();
    } else if (ui.screen === 'results') {
      if (code === 'KeyR' || code === 'Enter') startRace();
      if (code === 'KeyQ' || code === 'Escape') quitToMenu();
    }
  }
}

function toggleMute() {
  ui.muted = !ui.muted;
  audio.setMuted(ui.muted);
  if (!ui.muted && ui.screen === 'race') audio.startMusic();
}

function updateHover() {
  const { x, y } = input.pointer;
  ui.hover = null;
  if (ui.screen === 'menu') {
    if (pointInRect(x, y, MENU_BUTTONS.start)) ui.hover = { kind: 'start' };
    else if (pointInRect(x, y, MENU_BUTTONS.sound)) ui.hover = { kind: 'sound' };
    else {
      for (let i = 0; i < 8; i++) {
        if (pointInRect(x, y, racerCardRect(i))) { ui.hover = { kind: 'racer', index: i }; break; }
      }
      if (!ui.hover) {
        for (let i = 0; i < 3; i++) {
          if (pointInRect(x, y, difficultyRect(i))) { ui.hover = { kind: 'difficulty', index: i }; break; }
        }
      }
    }
  } else if (ui.screen === 'results') {
    if (pointInRect(x, y, RESULTS_BUTTONS.again)) ui.hover = { kind: 'again' };
    else if (pointInRect(x, y, RESULTS_BUTTONS.menu)) ui.hover = { kind: 'menu' };
  }
}

function handleMenuClicks() {
  if (!input.takeClick()) return;
  audio.unlock();
  if (!ui.hover) return;
  audio.click();
  if (ui.hover.kind === 'start') startRace();
  else if (ui.hover.kind === 'sound') toggleMute();
  else if (ui.hover.kind === 'racer') ui.playerIndex = ui.hover.index;
  else if (ui.hover.kind === 'difficulty') ui.difficultyIndex = ui.hover.index;
}

function handleResultsClicks() {
  if (!input.takeClick()) return;
  if (!ui.hover) return;
  audio.click();
  if (ui.hover.kind === 'again') startRace();
  else if (ui.hover.kind === 'menu') quitToMenu();
}

requestAnimationFrame(frame);
