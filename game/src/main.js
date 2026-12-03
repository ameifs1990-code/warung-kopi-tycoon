// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, day report and final report.
//
// ?seed=N fixes the day's events and the customers. ?shot=title|play|customers|profit
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { startDay } from './economy.js';
import { handleActions } from './controls.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_FINAL, SCREEN_PLAY, SCREEN_REPORT, SCREEN_TITLE } from './render.js';
import { createSounds } from './audio.js';
import { stageShot } from './shots.js';
import { resetRun } from './state.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const state = world.state;
const renderer = createRenderer(canvas);
const sounds = createSounds();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best profit then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  state.best = readBest();
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (clientX, clientY) => {
    const view = renderer.view();
    return {
      x: (clientX - view.x / (window.devicePixelRatio || 1)) / view.scale * (window.devicePixelRatio || 1),
      y: (clientY - view.y / (window.devicePixelRatio || 1)) / view.scale * (window.devicePixelRatio || 1),
    };
  });
  state.best = readBest();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    resetRun(state);
    state.best = readBest();
    startDay(state);
    // resetRun restores a fresh state whose screen is the title: move to play explicitly.
    state.screen = SCREEN_PLAY;
    screen = SCREEN_PLAY;
    announce(`Hari 1. ${state.event.name}. Bangun warung pertamamu.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const before = screen;
    const next = handleActions(state, input, sounds);
    if (before === SCREEN_TITLE && next === SCREEN_PLAY && !state.event) startRun();
    else if (before === SCREEN_FINAL && next === SCREEN_TITLE) {
      resetRun(state);
      state.best = readBest();
    }
    screen = state.screen;
    if (before === SCREEN_REPORT && next === SCREEN_PLAY) announce(`Hari ${state.day}. ${state.event ? state.event.name : ''}.`);
    if (before === SCREEN_PLAY && next === SCREEN_REPORT) {
      sounds.dayEnd();
      announce(`Hari ${state.day} selesai. Laporan untung terbuka.`);
    }
    if (before === SCREEN_PLAY && next === SCREEN_FINAL) {
      if (state.ledger.totalProfit > state.best) {
        state.best = state.ledger.totalProfit;
        saveBest(state.best);
      }
      announce('Tujuh hari selesai. Laporan akhir terbuka.');
    }
    while (accumulator >= STEP) {
      const event = world.step(STEP, () => sounds.coin());
      if (event === 'day-end') sounds.dayEnd();
      accumulator -= STEP;
    }
    renderer.draw(state, screen, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting customers leave unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      state.paused = true;
      announce('Jeda.');
    }
  });

  announce('Warung Kopi Tycoon. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
