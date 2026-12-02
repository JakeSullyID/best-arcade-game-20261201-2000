// ABYSSAL HOOK — the screenshot scenes behind ?shot=cover|start|play|over.
// Each one plays the real rules forward from a fresh world for a fixed
// amount of play, steered by a simple autopilot, so the frame is what a
// short game really looks like and the same seed always gives the same
// frame. Nothing here is a mock: the hook, the fish, the mines and the
// score all run through stepWorld.

import { HOOK, STEP } from './config.js';
import { EVENT_OVER, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE_STEP = STEP;
const START_SECONDS = 5;
const PLAY_EARLIEST_SECONDS = 14;
const PLAY_LIMIT_SECONDS = 34;
const COVER_LIMIT_SECONDS = 48;
const OVER_SKILL_SECONDS = 60;
const OVER_LIMIT_SECONDS = 300;

/**
 * Where the hook must be aimed to meet `fish` as it falls: the fish
 * keeps swimming while the hook sinks, so the drop leads its path.
 */
function interceptX(world, fish) {
  const fall = Math.max(0, (fish.y - world.hook.y) / HOOK.dropSpeed);
  return fish.x + fish.dir * fish.speed * fall;
}

/** True when a mine guards the column the hook would fall through. */
function columnMined(world, x) {
  for (const mine of world.mines) {
    if (Math.abs(mine.x - x) < 72 && mine.y > 130) return true;
  }
  return false;
}

/**
 * The skilled pilot: chase the fish whose intercept is nearest the boat
 * (golden and anglerfish are worth the extra travel), and only drop
 * when the column is clear of mines.
 */
function skilledPilot(world) {
  if (world.hook.state !== 'ready') return { steer: 0, mouseX: null, drop: false };
  let target = null;
  let best = Infinity;
  for (const fish of world.fish) {
    const ix = interceptX(world, fish);
    const bonus = fish.kind === 'golden' ? 70 : fish.kind === 'angler' ? 35 : 0;
    const value = Math.abs(ix - world.boat.x) - bonus;
    if (value < best) {
      best = value;
      target = { ix, fish };
    }
  }
  if (!target) return { steer: 0, mouseX: null, drop: false };
  const dx = target.ix - world.boat.x;
  return {
    steer: Math.abs(dx) > 8 ? Math.sign(dx) : 0,
    mouseX: null,
    drop: Math.abs(dx) < 10 && !columnMined(world, target.ix),
  };
}

/** The doomed pilot: it sails at the nearest mine and drops on it. */
function doomedPilot(world) {
  if (world.hook.state !== 'ready') return { steer: 0, mouseX: null, drop: false };
  let target = null;
  let best = Infinity;
  for (const mine of world.mines) {
    const d = Math.abs(mine.x - world.boat.x);
    if (d < best) {
      best = d;
      target = mine;
    }
  }
  if (!target) return { steer: 0, mouseX: null, drop: false };
  const dx = target.x - world.boat.x;
  return {
    steer: Math.abs(dx) > 8 ? Math.sign(dx) : 0,
    mouseX: null,
    drop: Math.abs(dx) < 12,
  };
}

function runSteps(world, pilot, seconds) {
  const steps = Math.round(seconds / SAMPLE_STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, pilot(world));
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * `world` must already be fresh (reset with the scene's seed).
 */
export function stageShot(name, world) {
  if (name === 'start') {
    runSteps(world, () => ({ steer: 0, mouseX: null, drop: false }), START_SECONDS);
    return { screen: SCREEN_TITLE };
  }

  if (name === 'play') {
    // Play until the hook is dropping toward a fish, no earlier than the
    // play seconds, so the frame shows the drop in progress — a different
    // moment from the cover, which shows a catch being reeled home.
    const limit = Math.round(PLAY_LIMIT_SECONDS / SAMPLE_STEP);
    for (let i = 0; i < limit; i += 1) {
      stepWorld(world, skilledPilot(world));
      const dropping = world.hook.state === 'dropping' && world.hook.y > 380;
      if (world.time >= PLAY_EARLIEST_SECONDS && dropping) break;
      if (world.over) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }

  if (name === 'cover') {
    // Play until the hook is reeling a golden sunfish home: the most
    // eye-catching moment the game has. Fall back to any catch.
    const limit = Math.round(COVER_LIMIT_SECONDS / SAMPLE_STEP);
    let fallback = null;
    for (let i = 0; i < limit; i += 1) {
      stepWorld(world, skilledPilot(world));
      if (world.hook.state === 'reeling' && world.hook.caught) {
        if (world.hook.caught.kind === 'golden') break;
        if (!fallback && world.time >= 20) fallback = true;
        if (fallback && world.time >= 26) break;
      }
      if (world.over) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }

  // 'over': play well for a minute so the final score is a real game,
  // then sail at the mines until the last life is gone.
  runSteps(world, skilledPilot, OVER_SKILL_SECONDS);
  if (!world.over) {
    const limit = Math.round(OVER_LIMIT_SECONDS / SAMPLE_STEP);
    for (let i = 0; i < limit; i += 1) {
      const events = stepWorld(world, doomedPilot(world));
      if (events & EVENT_OVER) break;
    }
  }
  return { screen: SCREEN_OVER };
}

// Re-exported for the dossier's outline: the scenes this file stages.
export const SHOT_NAMES = ['cover', 'start', 'play', 'over'];
