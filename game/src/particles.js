// Particles and skid marks: drift sparks that change colour as the boost
// charges, boost flames, dust on dirt, grass clippings, confetti, splash
// rings and the dark arcs a sliding kart paints on the asphalt.

export function createParticleField() {
  return { particles: [], skidMarks: [] };
}

export function spawnParticle(field, spec) {
  if (field.particles.length > 900) field.particles.shift();
  field.particles.push({
    x: spec.x, y: spec.y,
    vx: spec.vx || 0, vy: spec.vy || 0,
    life: spec.life || 0.6,
    age: 0,
    size: spec.size || 5,
    colour: spec.colour || '#ffffff',
    gravity: spec.gravity || 0,
    drag: spec.drag ?? 1.6,
    shape: spec.shape || 'circle',
    spin: spec.spin || 0,
    angle: spec.angle || 0,
  });
}

export function burst(field, x, y, count, colours, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    spawnParticle(field, {
      x, y,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      life: life * (0.6 + Math.random() * 0.7),
      size: size * (0.6 + Math.random() * 0.9),
      colour: colours[i % colours.length],
    });
  }
}

export function confettiBurst(field, x, y, count) {
  const colours = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#e599f7', '#ffa94d'];
  for (let i = 0; i < count; i++) {
    spawnParticle(field, {
      x: x + (Math.random() - 0.5) * 320,
      y: y - Math.random() * 60,
      vx: (Math.random() - 0.5) * 160,
      vy: -60 - Math.random() * 220,
      life: 1.8 + Math.random() * 1.4,
      size: 5 + Math.random() * 5,
      colour: colours[i % colours.length],
      gravity: 300,
      drag: 0.55,
      shape: 'rect',
      spin: (Math.random() - 0.5) * 14,
      angle: Math.random() * Math.PI,
    });
  }
}

// Called every step for each kart: emits whatever its current state calls
// for (sparks, flames, dust) and lays skid marks while sliding.
export function emitKartParticles(field, kart, dt) {
  const backX = kart.x - Math.cos(kart.heading) * 24;
  const backY = kart.y - Math.sin(kart.heading) * 24;
  const sideX = -Math.sin(kart.heading);
  const sideY = Math.cos(kart.heading);

  if (kart.drifting) {
    const charged = kart.driftCharge >= 1.15;
    const strong = kart.driftCharge >= 2.18;
    const colour = strong ? '#ff922b' : charged ? '#4dabf7' : '#e7f5ff';
    for (const side of [-1, 1]) {
      spawnParticle(field, {
        x: backX + sideX * 15 * side, y: backY + sideY * 15 * side,
        vx: -kart.vx * 0.22 + (Math.random() - 0.5) * 130,
        vy: -kart.vy * 0.22 + (Math.random() - 0.5) * 130,
        life: 0.32, size: charged ? 5.5 : 3.6, colour, drag: 2.4,
      });
    }
    field.skidMarks.push({
      x1: backX + sideX * 15, y1: backY + sideY * 15,
      x2: backX - sideX * 15, y2: backY - sideY * 15,
      alpha: 0.34,
    });
    if (field.skidMarks.length > 1400) field.skidMarks.splice(0, 120);
  }

  if ((kart.boostTimer > 0 || kart.meteorTimer > 0) && Math.abs(kart.speed) > 120) {
    const meteor = kart.meteorTimer > 0;
    for (const side of [-1, 1]) {
      spawnParticle(field, {
        x: backX + sideX * 11 * side, y: backY + sideY * 11 * side,
        vx: -Math.cos(kart.heading) * 260 + (Math.random() - 0.5) * 70,
        vy: -Math.sin(kart.heading) * 260 + (Math.random() - 0.5) * 70,
        life: 0.3, size: meteor ? 11 : 8,
        colour: meteor ? '#ffd43b' : kart.boostKind === 'drift-strong' ? '#ff922b' : '#ffa94d',
        drag: 3.2,
      });
    }
  }

  if (kart.surface === 'grass' && Math.abs(kart.speed) > 140 && Math.random() < 0.75) {
    spawnParticle(field, {
      x: backX, y: backY,
      vx: -kart.vx * 0.3 + (Math.random() - 0.5) * 90,
      vy: -kart.vy * 0.3 - 30,
      life: 0.5, size: 5, colour: '#7ac74f', drag: 2,
    });
  }
  if (kart.surface === 'dirt' && Math.abs(kart.speed) > 160 && Math.random() < 0.85) {
    spawnParticle(field, {
      x: backX, y: backY,
      vx: -kart.vx * 0.25 + (Math.random() - 0.5) * 110,
      vy: -kart.vy * 0.25 + (Math.random() - 0.5) * 60,
      life: 0.65, size: 7, colour: '#c9a36a', drag: 1.7,
    });
  }
  if (kart.spinTimer > 0 && Math.random() < 0.6) {
    spawnParticle(field, {
      x: kart.x + (Math.random() - 0.5) * 50,
      y: kart.y - 26 + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 60, vy: -40,
      life: 0.55, size: 5, colour: '#ffe066', shape: 'star', drag: 1,
    });
  }
  void dt;
}

export function stepParticles(field, dt) {
  for (const p of field.particles) {
    p.age += dt;
    p.vy += p.gravity * dt;
    const dragFactor = Math.exp(-p.drag * dt);
    p.vx *= dragFactor;
    p.vy *= dragFactor;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
  }
  field.particles = field.particles.filter((p) => p.age < p.life);
  for (const mark of field.skidMarks) mark.alpha -= dt * 0.016;
  field.skidMarks = field.skidMarks.filter((m) => m.alpha > 0.02);
}

export function drawSkidMarks(ctx, field) {
  ctx.lineCap = 'round';
  for (const mark of field.skidMarks) {
    ctx.strokeStyle = 'rgba(24,26,30,' + mark.alpha.toFixed(3) + ')';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
}

export function drawParticles(ctx, field) {
  for (const p of field.particles) {
    const fade = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, Math.min(1, fade * 1.4));
    ctx.fillStyle = p.colour;
    if (p.shape === 'rect') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else if (p.shape === 'star') {
      drawStar(ctx, p.x, p.y, p.size, p.angle);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.55 + 0.45 * fade), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawStar(ctx, x, y, radius, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = rotation + (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
