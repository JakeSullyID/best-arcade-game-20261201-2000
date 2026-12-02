// ABYSSAL HOOK — the world: boat, hook, fish, mines, waves and score.
// Pure simulation, no drawing and no DOM: the same step() drives the
// live game and the screenshot scenes, so a staged frame is a real game.

import { BOAT, FIELD, FISH, HOOK, MINE, PLAYER, STEP, WAVES, fishPoints } from './config.js';
import { chance, intRange, makeRng, pick, range } from './random.js';

// Events step() reports, as a bitmask the caller reads each frame.
export const EVENT_NONE = 0;
export const EVENT_CATCH = 1;
export const EVENT_MINE = 2;
export const EVENT_WAVE = 4;
export const EVENT_OVER = 8;
export const EVENT_MISS = 16;

/** Build a fresh world. `seed` fixes the sea for screenshot scenes. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    time: 0,
    boat: { x: FIELD.width / 2 },
    hook: { state: 'ready', y: FIELD.surfaceY + 30, x: FIELD.width / 2, caught: null, pause: 0 },
    fish: [],
    mines: [],
    particles: [],
    bubbles: [],
    popups: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: PLAYER.lives,
    wave: 1,
    caughtThisWave: 0,
    caughtTotal: 0,
    banner: null,
    shake: 0,
    flash: 0,
    stun: 0,
    over: false,
    started: false,
  };
  resetWorld(world);
  return world;
}

/** Put a world back to wave 1 with a full school and a fresh hook. */
export function resetWorld(world) {
  world.time = 0;
  world.boat.x = FIELD.width / 2;
  world.hook.state = 'ready';
  world.hook.y = FIELD.surfaceY + 30;
  world.hook.x = FIELD.width / 2;
  world.hook.caught = null;
  world.hook.pause = 0;
  world.fish = [];
  world.mines = [];
  world.particles = [];
  world.bubbles = [];
  world.popups = [];
  world.score = 0;
  world.combo = 0;
  world.bestCombo = 0;
  world.lives = PLAYER.lives;
  world.wave = 1;
  world.caughtThisWave = 0;
  world.caughtTotal = 0;
  world.banner = null;
  world.shake = 0;
  world.flash = 0;
  world.stun = 0;
  world.over = false;
  world.started = false;
  fillSchool(world);
  fillMines(world);
}

/** How many fish the wave's quota asks for. */
export function waveQuota(wave) {
  return WAVES.quota(wave);
}

// ---- spawning ----

function kindForDepth(world, depth) {
  const wave = world.wave;
  if (chance(world.rng, WAVES.goldenChance(wave))) return 'golden';
  if (depth < 280) return 'guppy';
  if (depth < 480) return chance(world.rng, 0.75) ? 'lantern' : 'guppy';
  return chance(world.rng, 0.8) ? 'angler' : 'lantern';
}

function spawnFish(world, edge) {
  const rng = world.rng;
  // Pick a depth band first, then the kind that lives there, so golden
  // fish stay rare and deep fish stay deep.
  const band = pick(rng, ['shallow', 'mid', 'deep']);
  const depth =
    band === 'shallow' ? range(rng, 130, 270) : band === 'mid' ? range(rng, 280, 470) : range(rng, 480, 650);
  const kind = kindForDepth(world, depth);
  const spec = FISH[kind];
  const dir = edge === 'left' ? 1 : edge === 'right' ? -1 : chance(rng, 0.5) ? 1 : -1;
  const x = edge === 'left' ? -40 : edge === 'right' ? FIELD.width + 40 : range(rng, 60, FIELD.width - 60);
  return {
    kind,
    x,
    y: depth,
    baseY: depth,
    dir,
    speed: range(rng, spec.minSpeed, spec.maxSpeed) * WAVES.speedScale(world.wave),
    size: spec.size * range(rng, 0.9, 1.15),
    phase: range(rng, 0, Math.PI * 2),
    caught: false,
  };
}

function fillSchool(world) {
  const want = WAVES.school(world.wave);
  while (world.fish.length < want) world.fish.push(spawnFish(world, null));
}

function fillMines(world) {
  const want = WAVES.mines(world.wave);
  while (world.mines.length < want) {
    const rng = world.rng;
    const anchorX = range(rng, 80, FIELD.width - 80);
    world.mines.push({
      x: anchorX,
      anchorX,
      anchorY: range(rng, 300, 640),
      y: 0,
      phase: range(rng, 0, Math.PI * 2),
      radius: MINE.radius * range(rng, 0.9, 1.1),
    });
  }
  while (world.mines.length > want) world.mines.pop();
}

// ---- the hook ----

/** Drop the hook, if it is hanging ready under the boat. */
export function dropHook(world) {
  if (world.over || world.stun > 0) return false;
  if (world.hook.state !== 'ready') return false;
  world.hook.state = 'dropping';
  world.hook.x = world.boat.x;
  world.hook.caught = null;
  return true;
}

function reelHook(world) {
  world.hook.state = 'reeling';
  world.hook.pause = 0;
}

function bankCatch(world, fish) {
  // The combo rises first, so the second catch in a row already pays
  // double: risk-free streaks are worth building.
  world.combo = Math.min(world.combo + 1, PLAYER.maxCombo);
  const points = fishPoints(fish.kind, world.combo);
  world.score += points;
  world.popups.push({
    x: world.hook.x,
    y: world.hook.y - 10,
    text: `+${points}`,
    sub: world.combo > 1 ? `COMBO x${world.combo}` : null,
    color: FISH[fish.kind].body,
    life: 1.1,
    maxLife: 1.1,
  });
  if (world.combo > world.bestCombo) world.bestCombo = world.combo;
  world.caughtThisWave += 1;
  world.caughtTotal += 1;
  burst(world, world.hook.x, world.hook.y, FISH[fish.kind].glow, 14);
  return points;
}

function burst(world, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const speed = range(world.rng, 40, 190);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: range(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      size: range(world.rng, 2, 5),
      color,
    });
  }
}

function explodeMine(world, mine) {
  burst(world, mine.x, mine.y, '#ff6a3d', 26);
  burst(world, mine.x, mine.y, '#ffd23f', 12);
  world.shake = 0.5;
  world.flash = 0.35;
  world.stun = PLAYER.hitStun;
  world.lives -= 1;
  world.combo = 0;
  // A fish on the hook escapes in the blast and swims free.
  if (world.hook.caught) world.hook.caught.caught = false;
  world.hook.caught = null;
  world.hook.state = 'reeling';
  const index = world.mines.indexOf(mine);
  if (index >= 0) world.mines.splice(index, 1);
  if (world.lives <= 0) {
    world.over = true;
  }
}

// ---- the step ----

/**
 * Advance the world one fixed step. `control` is { steer, mouseX, drop }.
 * Returns a bitmask of EVENT_* for sounds and banners.
 */
export function stepWorld(world, control) {
  let events = EVENT_NONE;
  world.time += STEP;
  const dt = STEP;

  // Banner and hit effects count down on their own clock.
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
  if (world.flash > 0) world.flash -= dt;
  if (world.stun > 0) world.stun -= dt;
  if (world.shake > 0) world.shake -= dt;

  // The boat: keys steer, otherwise it chases the mouse.
  const boat = world.boat;
  if (control.steer !== 0) {
    boat.x += control.steer * BOAT.speed * dt;
  } else if (control.mouseX !== null && control.mouseX !== undefined) {
    const diff = control.mouseX - boat.x;
    const step = BOAT.speed * dt;
    boat.x += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
  }
  boat.x = Math.max(BOAT.margin, Math.min(FIELD.width - BOAT.margin, boat.x));

  // The hook hangs under the boat while it is ready.
  const hook = world.hook;
  if (hook.state === 'ready') {
    hook.x = boat.x;
    hook.y = FIELD.surfaceY + 30 + Math.sin(world.time * 1.6) * 3;
  }
  if (control.drop) dropHook(world);

  // The hook falls, pauses at the bottom, then reels home.
  if (hook.state === 'dropping') {
    hook.y += HOOK.dropSpeed * dt;
    if (hook.y >= FIELD.floorY) {
      hook.y = FIELD.floorY;
      hook.pause += dt;
      if (hook.pause >= HOOK.bottomPause) {
        reelHook(world);
        events |= EVENT_MISS;
        world.combo = 0;
      }
    }
  } else if (hook.state === 'reeling') {
    hook.y -= HOOK.reelSpeed * dt;
    if (hook.caught) {
      hook.caught.x = hook.x;
      hook.caught.y = hook.y + 16;
    }
    if (hook.y <= FIELD.surfaceY + 30) {
      hook.y = FIELD.surfaceY + 30;
      if (hook.caught) {
        bankCatch(world, hook.caught);
        events |= EVENT_CATCH;
        world.fish = world.fish.filter((f) => f !== hook.caught);
        hook.caught = null;
        fillSchool(world);
        if (world.caughtThisWave >= waveQuota(world.wave)) {
          const cleared = world.wave;
          world.score += WAVES.clearBonus(cleared);
          world.wave += 1;
          world.caughtThisWave = 0;
          world.banner = { text: `WAVE ${world.wave}`, sub: 'FASTER FISH · MORE MINES', t: 2.2 };
          fillSchool(world);
          fillMines(world);
          events |= EVENT_WAVE;
        }
      }
      hook.state = 'ready';
    }
  }

  // Fish swim, wobble, and wrap around the edges. When the hook drops,
  // fish just below it scatter away from the column: a camper's hook
  // finds empty water, and a good drop has to lead its target.
  for (const fish of world.fish) {
    fish.x += fish.dir * fish.speed * dt;
    if (hook.state === 'dropping') {
      const below = fish.y - hook.y;
      const dx = fish.x - hook.x;
      if (below > 0 && below < 170 && Math.abs(dx) < 120) {
        fish.x += Math.sign(dx || 1) * 100 * dt;
      }
    }
    fish.y = fish.baseY + Math.sin(world.time * 1.4 + fish.phase) * 9;
    if (fish.dir > 0 && fish.x > FIELD.width + 50) {
      Object.assign(fish, spawnFish(world, 'left'));
    } else if (fish.dir < 0 && fish.x < -50) {
      Object.assign(fish, spawnFish(world, 'right'));
    }
  }

  // Mines drift around their anchor depth, and slowly sideways too, so
  // no column stays safe forever: a camper's spot grows a mine.
  for (const mine of world.mines) {
    mine.y = mine.anchorY + Math.sin(world.time * MINE.driftSpeed + mine.phase) * MINE.drift;
    mine.x = mine.anchorX + Math.sin(world.time * 0.22 + mine.phase * 1.7) * 70;
  }

  // The hook grabs the first fish it touches on the way down.
  if (hook.state === 'dropping' && !hook.caught) {
    for (const fish of world.fish) {
      const dx = fish.x - hook.x;
      const dy = fish.y - hook.y;
      const reach = HOOK.grabRadius + fish.size * 0.6;
      if (dx * dx + dy * dy < reach * reach) {
        fish.caught = true;
        hook.caught = fish;
        reelHook(world);
        break;
      }
    }
  }

  // A mine ends the drop the hard way.
  if ((hook.state === 'dropping' || hook.state === 'reeling') && !world.over) {
    for (const mine of [...world.mines]) {
      const dx = mine.x - hook.x;
      const dy = mine.y - hook.y;
      const reach = HOOK.grabRadius * 0.55 + mine.radius;
      if (dx * dx + dy * dy < reach * reach) {
        explodeMine(world, mine);
        events |= EVENT_MINE;
        if (world.over) events |= EVENT_OVER;
        break;
      }
    }
  }

  // Ambient bubbles rise from the deep; particles fade and drift.
  if (chance(world.rng, 0.25) && world.bubbles.length < 40) {
    world.bubbles.push({
      x: range(world.rng, 30, FIELD.width - 30),
      y: FIELD.height + 6,
      r: range(world.rng, 1.5, 4.5),
      speed: range(world.rng, 22, 55),
      wobble: range(world.rng, 0, Math.PI * 2),
    });
  }
  for (const bubble of world.bubbles) {
    bubble.y -= bubble.speed * dt;
    bubble.x += Math.sin(world.time * 2 + bubble.wobble) * 12 * dt;
  }
  world.bubbles = world.bubbles.filter((b) => b.y > -10);
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const popup of world.popups) {
    popup.y -= 42 * dt;
    popup.life -= dt;
  }
  world.popups = world.popups.filter((p) => p.life > 0);

  return events;
}

/** Points the next catch of this kind would pay, at the current combo. */
export function nextCatchPoints(world, kind) {
  return fishPoints(kind, Math.min(world.combo + 1, PLAYER.maxCombo));
}
