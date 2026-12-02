// ABYSSAL HOOK — everything the eye sees. One canvas, all procedural:
// the sea, the boat, the hook, the fish, the mines and the HUD are drawn
// from the world state, so a screenshot is always a real game frame.

import { BOAT, FIELD, FISH, HOOK, MINE } from './config.js';
import { waveQuota } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = '"Verdana", "DejaVu Sans", sans-serif';
const GOLD = '#ffd23f';
const INK = '#f4fbff';
const DIM = '#9fc4d4';

// ---- text helpers ----

function text(ctx, str, x, y, size, color, weight = 800, align = 'center') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = 'rgba(2, 12, 22, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- the sea ----

function drawBackground(ctx, world) {
  const { width, height } = FIELD;
  const t = world.time;

  // Deep water: near-black at the floor, teal toward the surface.
  const water = ctx.createLinearGradient(0, 0, 0, height);
  water.addColorStop(0, '#0e4a56');
  water.addColorStop(0.35, '#0a2e3d');
  water.addColorStop(1, '#020c16');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, width, height);

  // God rays from the surface, swaying slowly.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i += 1) {
    const x = 180 + i * 240 + Math.sin(t * 0.24 + i * 1.7) * 36;
    const ray = ctx.createLinearGradient(x, 0, x + 90, height);
    ray.addColorStop(0, 'rgba(120, 220, 235, 0.13)');
    ray.addColorStop(1, 'rgba(120, 220, 235, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 70, 0);
    ctx.lineTo(x + 190, height);
    ctx.lineTo(x + 60, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // The seabed: dark rocky hills with a few stones.
  ctx.fillStyle = '#06121d';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, 668);
  ctx.bezierCurveTo(220, 640, 420, 676, 640, 656);
  ctx.bezierCurveTo(860, 636, 1060, 672, 1280, 650);
  ctx.lineTo(1280, height);
  ctx.closePath();
  ctx.fill();

  // Seaweed swaying on the floor.
  ctx.strokeStyle = '#0f5b4a';
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const x = 90 + i * 185;
    const sway = Math.sin(t * 0.9 + i * 1.3) * 14;
    const h = 44 + (i % 3) * 18;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, 700);
    ctx.quadraticCurveTo(x + sway, 700 - h * 0.6, x + sway * 1.6, 700 - h);
    ctx.stroke();
  }

  // Drifting plankton motes, fixed seeds so the frame is stable.
  ctx.fillStyle = 'rgba(140, 230, 255, 0.5)';
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 173 + 41) % width;
    const y = ((i * 97 + 53) % 560) + 110 + Math.sin(t * 0.4 + i) * 8;
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t + i * 2.1);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The surface: a bright band with a moving shimmer.
  const surface = ctx.createLinearGradient(0, FIELD.surfaceY - 14, 0, FIELD.surfaceY + 6);
  surface.addColorStop(0, 'rgba(125, 225, 240, 0.05)');
  surface.addColorStop(0.6, 'rgba(125, 225, 240, 0.5)');
  surface.addColorStop(1, 'rgba(125, 225, 240, 0.08)');
  ctx.fillStyle = surface;
  ctx.fillRect(0, FIELD.surfaceY - 14, width, 20);
  ctx.strokeStyle = 'rgba(190, 245, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 16) {
    const y = FIELD.surfaceY + Math.sin(x * 0.02 + t * 2.2) * 2.5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// ---- the boat, the hook, the catch ----

function drawBoat(ctx, world) {
  const t = world.time;
  const x = world.boat.x;
  const y = FIELD.surfaceY + Math.sin(t * 1.3) * 2.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 1.1) * 0.02);

  // Hull: warm wood, dark outline.
  ctx.fillStyle = '#8a5a2b';
  ctx.strokeStyle = '#4a2c12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-BOAT.width / 2, -6);
  ctx.lineTo(BOAT.width / 2, -6);
  ctx.lineTo(BOAT.width / 2 - 14, 20);
  ctx.quadraticCurveTo(0, 28, -BOAT.width / 2 + 14, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#a9743a';
  ctx.fillRect(-BOAT.width / 2 + 8, -6, BOAT.width - 16, 5);

  // Lantern post and its warm glow at the stern.
  ctx.strokeStyle = '#4a2c12';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-BOAT.width / 2 + 16, -6);
  ctx.lineTo(-BOAT.width / 2 + 16, -30);
  ctx.stroke();
  const glow = ctx.createRadialGradient(-BOAT.width / 2 + 16, -34, 2, -BOAT.width / 2 + 16, -34, 30);
  glow.addColorStop(0, 'rgba(255, 214, 90, 0.85)');
  glow.addColorStop(1, 'rgba(255, 214, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(-BOAT.width / 2 + 16, -34, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd65a';
  ctx.beginPath();
  ctx.arc(-BOAT.width / 2 + 16, -34, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHook(ctx, world) {
  const hook = world.hook;
  const topX = world.boat.x;
  const topY = FIELD.surfaceY + 6;
  // The chain: links from the boat down to the hook.
  const dx = hook.x - topX;
  const dy = hook.y - topY;
  const length = Math.hypot(dx, dy);
  const links = Math.max(2, Math.floor(length / HOOK.linkGap));
  ctx.fillStyle = '#c9a227';
  for (let i = 1; i < links; i += 1) {
    const px = topX + (dx * i) / links;
    const py = topY + (dy * i) / links;
    ctx.beginPath();
    ctx.arc(px, py, i % 2 === 0 ? 3.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The hook itself: a golden J with a barb. The shank runs down to
  // (0, 6); the arc starts exactly there and sweeps through the bottom
  // to the upper right, where a short barb turns back.
  ctx.save();
  ctx.translate(hook.x, hook.y);
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(0, 6);
  ctx.arc(11, 6, 11, Math.PI, Math.PI * 1.85, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20.8, 1);
  ctx.lineTo(15, -5);
  ctx.stroke();
  ctx.restore();
}

function drawFish(ctx, world, fish) {
  const spec = FISH[fish.kind];
  const t = world.time;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  if (fish.caught) ctx.rotate(0.5);
  ctx.scale(fish.dir, 1);
  ctx.shadowColor = spec.glow;
  ctx.shadowBlur = 16;
  const size = fish.size;
  // Tail, wagging.
  const wag = Math.sin(t * 7 + fish.phase) * 0.35;
  ctx.fillStyle = spec.body;
  ctx.beginPath();
  ctx.moveTo(-size * 1.1, 0);
  ctx.lineTo(-size * 2, -size * 0.62 + wag * size);
  ctx.lineTo(-size * 2, size * 0.62 + wag * size);
  ctx.closePath();
  ctx.fill();
  // Body: a bright belly fading to the glow colour.
  const body = ctx.createLinearGradient(0, -size, 0, size);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, spec.body);
  body.addColorStop(1, spec.glow);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.55, size * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Eye.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size * 0.85, -size * 0.18, size * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#06121d';
  ctx.beginPath();
  ctx.arc(size * 0.92, -size * 0.18, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  // Kind marks: the angler's lure, the lanternfish's belly lights,
  // the golden fish's crown fin.
  if (fish.kind === 'angler') {
    ctx.strokeStyle = spec.body;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(size * 0.7, -size * 0.55);
    ctx.quadraticCurveTo(size * 1.2, -size * 1.3, size * 1.7, -size * 1.1);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = spec.glow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(size * 1.7, -size * 1.1, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (fish.kind === 'lantern') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(-size * 0.4 + i * size * 0.45, size * 0.34, size * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fish.kind === 'golden') {
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-size * 0.2, -size * 0.62);
    ctx.lineTo(0, -size * 1.25);
    ctx.lineTo(size * 0.2, -size * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMine(ctx, world, mine) {
  const t = world.time;
  const pulse = 0.65 + 0.35 * Math.sin(t * 5 + mine.phase);
  ctx.save();
  ctx.translate(mine.x, mine.y);
  ctx.shadowColor = MINE.glow;
  ctx.shadowBlur = 18 * pulse;
  // Spikes.
  ctx.fillStyle = MINE.spike;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + mine.phase * 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.16) * mine.radius * 0.7, Math.sin(a - 0.16) * mine.radius * 0.7);
    ctx.lineTo(Math.cos(a) * (mine.radius + 11), Math.sin(a) * (mine.radius + 11));
    ctx.lineTo(Math.cos(a + 0.16) * mine.radius * 0.7, Math.sin(a + 0.16) * mine.radius * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  // Body and hot core.
  ctx.shadowBlur = 0;
  const body = ctx.createRadialGradient(-6, -8, 2, 0, 0, mine.radius);
  body.addColorStop(0, '#4a4a5e');
  body.addColorStop(1, MINE.body);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, mine.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 59, 48, ${0.55 + 0.45 * pulse})`;
  ctx.beginPath();
  ctx.arc(0, 0, mine.radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(190, 240, 255, 0.55)';
  ctx.lineWidth = 1.5;
  for (const b of world.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPopups(ctx, world) {
  for (const popup of world.popups) {
    const alpha = Math.max(0, popup.life / popup.maxLife);
    ctx.globalAlpha = alpha;
    text(ctx, popup.text, popup.x, popup.y, 30, popup.color, 900);
    if (popup.sub) text(ctx, popup.sub, popup.x, popup.y + 26, 16, GOLD, 800);
    ctx.globalAlpha = 1;
  }
}

// ---- the HUD: score top, lives left, wave right, all large ----

function drawHookIcon(ctx, x, y, size, filled) {
  const s = size;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = filled ? GOLD : 'rgba(160, 190, 205, 0.4)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  // A small J: shank down to (0, 0.3s), arc through the bottom to the
  // upper right, barb turning back.
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s * 0.3);
  ctx.arc(s * 0.45, s * 0.3, s * 0.45, Math.PI, Math.PI * 1.85, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.85, s * 0.1);
  ctx.lineTo(s * 0.62, -s * 0.12);
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, world) {
  const { width } = FIELD;
  // Band.
  ctx.fillStyle = 'rgba(2, 14, 24, 0.78)';
  ctx.fillRect(0, 0, width, FIELD.hudHeight);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, FIELD.hudHeight, width, 2);

  // Lives, top left: the word plus one hook per life.
  text(ctx, 'LIVES', 24, 30, 16, DIM, 800, 'left');
  for (let i = 0; i < 3; i += 1) {
    drawHookIcon(ctx, 108 + i * 34, 29, 13, i < world.lives);
  }

  // Score, top centre: huge and gold.
  text(ctx, `SCORE  ${world.score.toLocaleString('en-US')}`, width / 2, 30, 40, GOLD, 900);
  // Combo, just under the score while it lasts.
  if (world.combo > 1) {
    text(ctx, `COMBO x${world.combo}`, width / 2, 76, 20, '#ffb347', 900);
  }

  // Wave, top right: the number plus the quota progress under it.
  text(ctx, `WAVE ${world.wave}`, width - 24, 30, 36, INK, 900, 'right');
  text(
    ctx,
    `CAUGHT ${world.caughtThisWave}/${waveQuota(world.wave)}`,
    width - 24,
    76,
    16,
    DIM,
    800,
    'right',
  );
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const alpha = Math.min(1, world.banner.t * 2, (2.2 - world.banner.t) * 4);
  ctx.globalAlpha = Math.max(0, alpha);
  text(ctx, world.banner.text, FIELD.width / 2, 250, 64, GOLD, 900);
  text(ctx, world.banner.sub, FIELD.width / 2, 300, 22, INK, 800);
  ctx.globalAlpha = 1;
}

// ---- title and game over ----

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(2, 12, 22, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const pulse = 0.75 + 0.25 * Math.sin(world.time * 3);
  ctx.save();
  ctx.shadowColor = GOLD;
  ctx.shadowBlur = 34;
  text(ctx, 'ABYSSAL HOOK', FIELD.width / 2, 208, 88, GOLD, 900);
  ctx.restore();
  text(ctx, 'A  B I O L U M I N E S C E N T   F I S H I N G   A R C A D E', FIELD.width / 2, 268, 21, '#7de8ff', 800);

  // The four fish and what each is worth.
  const kinds = ['guppy', 'lantern', 'angler', 'golden'];
  const labels = ['GUPPY  10', 'LANTERNFISH  25', 'ANGLERFISH  50', 'GOLDEN SUNFISH  150'];
  for (let i = 0; i < kinds.length; i += 1) {
    const x = 320 + i * 220;
    const spec = FISH[kinds[i]];
    ctx.save();
    ctx.translate(x, 350);
    ctx.shadowColor = spec.glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = spec.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-52, -14);
    ctx.lineTo(-52, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, labels[i], x, 392, 17, INK, 800);
  }

  text(ctx, 'MOVE  —  MOUSE  or  ARROW KEYS', FIELD.width / 2, 452, 22, INK, 800);
  text(ctx, 'DROP THE HOOK  —  SPACE  or  CLICK', FIELD.width / 2, 486, 22, INK, 800);
  text(ctx, 'CATCH FISH  ·  DODGE THE MINES  ·  3 LIVES  ·  DEEPER PAYS MORE', FIELD.width / 2, 520, 22, '#ffb347', 800);

  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO START', FIELD.width / 2, 592, 26, GOLD, 900);
  ctx.globalAlpha = 1;
  if (best > 0) text(ctx, `BEST  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 648, 20, DIM, 800);
}

function drawGameOver(ctx, world, best, isNewBest) {
  ctx.fillStyle = 'rgba(12, 4, 8, 0.74)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.save();
  ctx.shadowColor = '#ff3b30';
  ctx.shadowBlur = 30;
  text(ctx, 'GAME OVER', FIELD.width / 2, 208, 92, '#ff5a5a', 900);
  ctx.restore();
  text(ctx, 'F I N A L   S C O R E', FIELD.width / 2, 300, 20, DIM, 800);
  text(ctx, world.score.toLocaleString('en-US'), FIELD.width / 2, 372, 76, GOLD, 900);
  if (isNewBest) {
    text(ctx, '★  NEW BEST  ★', FIELD.width / 2, 440, 26, GOLD, 900);
  }
  text(
    ctx,
    `WAVE ${world.wave}  ·  ${world.caughtTotal} FISH CAUGHT  ·  BEST COMBO x${Math.max(1, world.bestCombo)}`,
    FIELD.width / 2,
    492,
    22,
    INK,
    800,
  );
  if (best > 0 && !isNewBest) {
    text(ctx, `BEST  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 536, 20, DIM, 800);
  }
  const pulse = 0.75 + 0.25 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS R TO PLAY AGAIN', FIELD.width / 2, 606, 26, GOLD, 900);
  ctx.globalAlpha = 1;
}

// ---- the frame ----

/**
 * Draw one frame. `screen` is SCREEN_TITLE, SCREEN_PLAY or SCREEN_OVER;
 * `best` is the best score this session. The world is always drawn
 * underneath, so every screen is a real game frame.
 */
export function drawScene(ctx, world, screen, best, isNewBest) {
  ctx.save();
  // Screen shake after a mine hit: deterministic, from the clock.
  if (world.shake > 0) {
    const mag = world.shake * 22;
    ctx.translate(Math.sin(world.time * 91.7) * mag, Math.cos(world.time * 113.3) * mag);
  }
  drawBackground(ctx, world);
  drawBoat(ctx, world);
  for (const mine of world.mines) drawMine(ctx, world, mine);
  for (const fish of world.fish) drawFish(ctx, world, fish);
  drawHook(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  drawHud(ctx, world);
  drawBanner(ctx, world);
  ctx.restore();

  if (screen === SCREEN_TITLE) drawTitle(ctx, world, best);
  else if (screen === SCREEN_OVER) drawGameOver(ctx, world, best, isNewBest);

  // Red flash after a mine hit.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 30, ${Math.min(0.32, world.flash * 0.9)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}
