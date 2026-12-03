// The world: one fixed-step advance of the whole game. The live loop and the screenshot
// scenes both step through here, so a staged scene is a real game played forward.

import { DAY_END_MINUTES, DAY_SECONDS, DAY_START_MINUTES } from './config.js';
import { endDay } from './economy.js';
import { createGameState, isDayOver, resetRun } from './state.js';
import { spawnAmbienceCustomer, stepCustomers } from './customers.js';

export function createWorld(random) {
  const state = createGameState(random);

  function reset() {
    resetRun(state);
  }

  /**
   * Advance the world `dt` seconds. `onServe` hears each sale (the coin sound). Returns
   * 'day-end' when the clock just closed the day, else ''.
   */
  function step(dt, onServe) {
    if (state.screen === 'title') {
      if (state.customers.length < 6 && state.random() < dt * 0.5) spawnAmbienceCustomer(state);
      for (const customer of state.customers) {
        customer.bob += dt * 6;
        customer.x += (customer.fromLeft ? 1 : -1) * 85 * dt;
        if (customer.x < -40 || customer.x > 1320) customer.done = true;
      }
      state.customers = state.customers.filter((customer) => !customer.done);
      return '';
    }
    if (state.screen !== 'play' || state.paused) return '';
    state.dayTime += dt;
    state.clockMinutes = DAY_START_MINUTES + (state.dayTime / DAY_SECONDS) * (DAY_END_MINUTES - DAY_START_MINUTES);
    if (state.messageTimer > 0) state.messageTimer -= dt;
    stepCustomers(state, dt, onServe);
    if (isDayOver(state)) {
      endDay(state);
      return 'day-end';
    }
    return '';
  }

  return { state, reset, step };
}
