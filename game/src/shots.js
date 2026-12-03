// The screenshot scenes behind ?shot=title|play|customers|profit. Each one plays the real
// rules forward from a seeded world for a fixed number of steps, so the frame is what a real
// game looks like and the same seed always gives the same frame. The play and customers
// scenes stage a mid-run warung (day 3 and day 5, with the money a good run would have
// banked by then) instead of an empty first morning.

import { DAY_SECONDS, STEP } from './config.js';
import { buildOnSelectedSlot, buyStock, startDay, upgradeSelected } from './economy.js';
import { SCREEN_FINAL, SCREEN_PLAY, SCREEN_REPORT, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;

/** Build `key` on slot `index`, pretending the player tapped the plot and the card. */
function stageBuild(state, index, key) {
  state.selectedSlot = index;
  state.selectedBuildingKey = key;
  buildOnSelectedSlot(state, key);
}

/** Step the world `seconds` forward in fixed steps. */
function stepFor(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, null);
}

/** Step until `test(state)` is true, or `seconds` run out. */
function stepUntil(world, seconds, test) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    world.step(STEP, null);
    if (test(world.state)) return true;
  }
  return false;
}

function stageTitle(world) {
  world.reset();
  stepFor(world, TITLE_SECONDS);
  return { screen: SCREEN_TITLE, best: 0 };
}

function stagePlay(world) {
  world.reset();
  const state = world.state;
  state.day = 3;
  state.money = 2600000;
  state.screen = SCREEN_PLAY;
  startDay(state);
  stageBuild(state, 0, 'meja');
  stageBuild(state, 1, 'gerobak');
  stageBuild(state, 3, 'kedai');
  stageBuild(state, 4, 'panggung');
  state.selectedSlot = 0;
  upgradeSelected(state);
  buyStock(state, 'kopi');
  buyStock(state, 'susu');
  // Mid-afternoon, the busiest hour, with the street already full.
  state.dayTime = 50;
  stepUntil(world, 30, (s) => s.customers.length >= 7 && s.coins.length >= 1);
  state.selectedSlot = 1;
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageCustomers(world) {
  world.reset();
  const state = world.state;
  state.day = 5;
  state.money = 4200000;
  state.screen = SCREEN_PLAY;
  startDay(state);
  state.event = { key: 'festival', name: 'Festival Kopi!', desc: 'Pengunjung festival membanjiri jalan. Permintaan +60%.', demand: 0.6, cost: 0 };
  stageBuild(state, 0, 'meja');
  stageBuild(state, 1, 'gerobak');
  stageBuild(state, 2, 'kedai');
  stageBuild(state, 3, 'meja');
  stageBuild(state, 4, 'gerobak');
  stageBuild(state, 5, 'panggung');
  state.selectedSlot = 2;
  upgradeSelected(state);
  state.selectedSlot = 0;
  upgradeSelected(state);
  buyStock(state, 'kopi');
  buyStock(state, 'gula');
  buyStock(state, 'susu');
  state.dayTime = 42;
  stepUntil(world, 40, (s) => s.customers.length >= 10);
  state.selectedSlot = 2;
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageProfit(world) {
  world.reset();
  const state = world.state;
  state.screen = SCREEN_PLAY;
  startDay(state);
  stageBuild(state, 0, 'meja');
  stageBuild(state, 1, 'gerobak');
  buyStock(state, 'kopi');
  buyStock(state, 'gula');
  // Play the whole first day out; the clock closes it into the profit screen.
  stepUntil(world, DAY_SECONDS + 5, (s) => s.screen === SCREEN_REPORT);
  if (state.screen !== SCREEN_REPORT) return { screen: SCREEN_FINAL, best: 0 };
  return { screen: SCREEN_REPORT, best: 0 };
}

/**
 * Set `world` to the named scene (title, play, customers or profit; any other name is
 * title) and return the screen to draw over it and the best profit to show.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'customers') return stageCustomers(world);
  if (name === 'profit') return stageProfit(world);
  return stageTitle(world);
}
