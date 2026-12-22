// Item boxes, the roulette, and every item's behaviour in the world:
// sunflare boosts, comet darts (straight and seeking), bubble slicks left
// behind, the prism shield, meteor rush and the static storm that slows
// everyone ahead of the racer who calls it.

import { ITEMS, itemWeightsForPlace } from './config.js';
import { grantBoost, spinOut } from './physics.js';
import { surfaceAt } from './track.js';

export function rollItem(rng, place, fieldSize) {
  const weighted = itemWeightsForPlace(place, fieldSize).filter((w) => w.weight > 0);
  const total = weighted.reduce((sum, w) => sum + w.weight, 0);
  let roll = rng() * total;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) return entry.key;
  }
  return weighted[weighted.length - 1].key;
}

export function checkItemBoxPickups(race, dt, events) {
  const now = race.time;
  for (const box of race.itemBoxes) {
    if (box.taken && now >= box.respawnAt) box.taken = false;
    if (box.taken) continue;
    for (const kart of race.karts) {
      if (kart.heldItem || kart.rouletteTimer > 0 || kart.finished) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < 46 * 46) {
        box.taken = true;
        box.respawnAt = now + 4.5;
        kart.rouletteTimer = 0.85;
        kart.pendingItem = rollItem(race.rng, kart.place, race.karts.length);
        events.push({ type: 'item-box', kart, box });
        break;
      }
    }
  }
  // Roulette settles into the held item.
  for (const kart of race.karts) {
    if (kart.rouletteTimer > 0) {
      kart.rouletteTimer -= dt;
      if (kart.rouletteTimer <= 0 && kart.pendingItem) {
        kart.heldItem = kart.pendingItem;
        kart.itemCount = kart.pendingItem === 'triple' ? 3 : 1;
        kart.pendingItem = null;
        events.push({ type: 'item-ready', kart, item: kart.heldItem });
      }
    }
  }
}

export function useHeldItem(kart, race, events) {
  if (!kart.heldItem || kart.rouletteTimer > 0 || kart.spinTimer > 0) return false;
  const item = kart.heldItem;
  events.push({ type: 'item-use', kart, item });
  switch (item) {
    case 'flare':
      grantBoost(kart, 1.15, 'flare');
      break;
    case 'triple':
      grantBoost(kart, 1.15, 'flare');
      kart.itemCount -= 1;
      if (kart.itemCount > 0) return true; // still holding the next charge
      break;
    case 'dart':
      race.projectiles.push(makeDart(kart, false));
      break;
    case 'seeker':
      race.projectiles.push(makeDart(kart, true));
      break;
    case 'slick': {
      const back = 52;
      race.slicks.push({
        x: kart.x - Math.cos(kart.heading) * back,
        y: kart.y - Math.sin(kart.heading) * back,
        owner: kart, bornAt: race.time, radius: 34, wobble: race.rng() * 6.28,
      });
      break;
    }
    case 'shield':
      kart.shieldTimer = 9;
      break;
    case 'meteor':
      kart.meteorTimer = 6.5;
      grantBoost(kart, 6.5, 'meteor');
      break;
    case 'storm': {
      let struck = 0;
      for (const other of race.karts) {
        if (other === kart || other.place >= kart.place || other.finished) continue;
        if (other.shieldTimer > 0 || other.meteorTimer > 0) continue;
        other.shrunkTimer = 4.2;
        struck++;
      }
      events.push({ type: 'storm', kart, struck });
      break;
    }
    default:
      break;
  }
  kart.heldItem = null;
  kart.itemCount = 0;
  return true;
}

function makeDart(kart, seeking) {
  const speed = seeking ? 640 : 820;
  return {
    x: kart.x + Math.cos(kart.heading) * 44,
    y: kart.y + Math.sin(kart.heading) * 44,
    vx: Math.cos(kart.heading) * speed + kart.vx * 0.35,
    vy: Math.sin(kart.heading) * speed + kart.vy * 0.35,
    heading: kart.heading,
    owner: kart,
    seeking,
    life: seeking ? 5.5 : 3.2,
    trailTimer: 0,
  };
}

export function stepProjectiles(race, dt, events) {
  for (const dart of race.projectiles) {
    dart.life -= dt;
    if (dart.seeking) steerSeeker(dart, race, dt);
    dart.x += dart.vx * dt;
    dart.y += dart.vy * dt;
    dart.heading = Math.atan2(dart.vy, dart.vx);
    dart.trailTimer -= dt;
    if (dart.trailTimer <= 0) {
      dart.trailTimer = 0.03;
      events.push({ type: 'dart-trail', x: dart.x, y: dart.y, seeking: dart.seeking });
    }
    // A dart dies on grass banks: only clean lines along the road count.
    if (surfaceAt(dart.x, dart.y) === 'grass') dart.life = Math.min(dart.life, 0.02);
    for (const kart of race.karts) {
      if (kart === dart.owner || kart.finished) continue;
      const dx = kart.x - dart.x;
      const dy = kart.y - dart.y;
      if (dx * dx + dy * dy < 40 * 40) {
        if (spinOut(kart, events, dart.owner)) {
          events.push({ type: 'dart-hit', kart, by: dart.owner });
        }
        dart.life = 0;
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((d) => d.life > 0);
}

function steerSeeker(dart, race, dt) {
  // Homes on the nearest racer ahead of its owner, with a limited turn rate
  // so a sharp corner or a shield still saves you.
  let target = null;
  let bestGap = Infinity;
  for (const kart of race.karts) {
    if (kart === dart.owner || kart.finished) continue;
    const gap = (kart.progress - dart.owner.progress) * 14;
    if (gap > 0 && gap < bestGap) { bestGap = gap; target = kart; }
  }
  if (!target) return;
  const wanted = Math.atan2(target.y - dart.y, target.x - dart.x);
  let diff = wanted - dart.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-2.5 * dt, Math.min(2.5 * dt, diff));
  const speed = Math.hypot(dart.vx, dart.vy);
  const heading = dart.heading + turn;
  dart.vx = Math.cos(heading) * speed;
  dart.vy = Math.sin(heading) * speed;
}

export function stepSlicks(race, dt, events) {
  for (const slick of race.slicks) {
    slick.wobble += dt * 3;
    const age = race.time - slick.bornAt;
    if (age < 0.8) continue; // grace period for whoever dropped it
    for (const kart of race.karts) {
      if (kart.finished || kart.spinTimer > 0) continue;
      const dx = kart.x - slick.x;
      const dy = kart.y - slick.y;
      if (dx * dx + dy * dy < (slick.radius + 16) ** 2) {
        if (spinOut(kart, events, slick.owner)) {
          events.push({ type: 'slick-hit', kart, by: slick.owner });
          slick.dead = true;
        }
        break;
      }
    }
  }
  race.slicks = race.slicks.filter((s) => !s.dead && race.time - s.bornAt < 26);
}

export function itemLabel(key) {
  return ITEMS[key] ? ITEMS[key].label : '';
}
