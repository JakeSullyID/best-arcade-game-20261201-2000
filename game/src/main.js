// ABYSSAL HOOK — the loop: title, play, pause, game over, and the
// screenshot scenes. The world is the only state; this file wires input,
// sound and the renderer to it and owns the best score.

import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, resetWorld, stepWorld, EVENT_CATCH, EVENT_MINE, EVENT_OVER, EVENT_WAVE } from './world.js';
import { drawScene, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'abyssal-hook-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // The hosted page may not allow storage; the session best still works.
  }
}

function seedFromUrl() {
  const seed = Number(new URLSearchParams(window.location.search).get('seed'));
  return Number.isFinite(seed) && seed !== 0 ? Math.floor(Math.abs(seed)) : 1;
}

function shotFromUrl() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  return shot === 'cover' || shot === 'start' || shot === 'play' || shot === 'over' ? shot : null;
}

function start() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const audio = createAudio();
  const shot = shotFromUrl();
  const world = createWorld(shot ? seedFromUrl() : (Date.now() % 2147483647) + 1);

  // Screenshot mode: stage the scene from its seed and paint one frame.
  // The frame never advances, so the same URL always gives the same shot.
  if (shot) {
    const staged = stageShot(shot, world);
    drawScene(ctx, world, staged.screen, 0, false);
    document.title = `ABYSSAL HOOK — shot ${shot}`;
    return;
  }

  let screen = SCREEN_TITLE;
  let best = loadBest();
  let isNewBest = false;
  let paused = false;
  let last = performance.now();
  let accumulator = 0;

  function toPlay() {
    resetWorld(world);
    world.started = true;
    screen = SCREEN_PLAY;
    isNewBest = false;
    paused = false;
    audio.unlock();
  }

  function toOver() {
    screen = SCREEN_OVER;
    isNewBest = world.score > best && world.score > 0;
    if (isNewBest) {
      best = world.score;
      saveBest(best);
    }
    audio.over();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (paused) {
      input.update();
      if (input.takePress('pause')) {
        paused = false;
        last = performance.now();
      }
      drawScene(ctx, world, SCREEN_PLAY, best, false);
      drawPaused(ctx);
      return;
    }
    accumulator += delta;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      accumulator -= STEP;
      steps += 1;
      tick();
    }
    if (steps === 5) accumulator = 0;
    drawScene(ctx, world, screen, best, isNewBest);
  }

  function tick() {
    input.update();

    if (screen === SCREEN_TITLE) {
      // The sea stays alive behind the title.
      stepWorld(world, { steer: 0, mouseX: null, drop: false });
      if (input.takePress('start') || input.takeDrop()) toPlay();
      return;
    }

    if (screen === SCREEN_OVER) {
      stepWorld(world, { steer: 0, mouseX: null, drop: false });
      if (input.takePress('restart') || input.takePress('start') || input.takeDrop()) toPlay();
      return;
    }

    // Playing.
    if (input.takePress('pause')) {
      paused = true;
      return;
    }
    if (input.takePress('mute')) audio.muted = input.muted;
    const control = { steer: input.steer, mouseX: input.mouseX, drop: input.takeDrop() };
    const events = stepWorld(world, control);
    if (control.drop && world.hook.state === 'dropping') audio.drop();
    if (events & EVENT_CATCH) audio.catch(world.combo);
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_OVER) toOver();
  }

  function drawPaused(ctx2d) {
    ctx2d.fillStyle = 'rgba(2, 12, 22, 0.6)';
    ctx2d.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx2d.font = `800 44px Verdana, "DejaVu Sans", sans-serif`;
    ctx2d.textAlign = 'center';
    ctx2d.textBaseline = 'middle';
    ctx2d.lineWidth = 6;
    ctx2d.strokeStyle = 'rgba(2, 12, 22, 0.85)';
    ctx2d.strokeText('PAUSED', FIELD.width / 2, 330);
    ctx2d.fillStyle = '#ffd23f';
    ctx2d.fillText('PAUSED', FIELD.width / 2, 330);
    ctx2d.font = `800 22px Verdana, "DejaVu Sans", sans-serif`;
    ctx2d.strokeText('PRESS P TO RESUME', FIELD.width / 2, 390);
    ctx2d.fillStyle = '#f4fbff';
    ctx2d.fillText('PRESS P TO RESUME', FIELD.width / 2, 390);
  }

  // A click anywhere unlocks audio on the first gesture.
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  requestAnimationFrame(frame);
}

start();
