// Customers: they stroll in from the street, pick a building that sells what they want,
// queue for it, get served (or walk away when the queue is full, the stock is out, or their
// patience runs out) and pay in coins that visibly fly to the till.

import { BUILDINGS, SLOTS } from './config.js';
import { chargeFor, customersPerMinute, wantProduct } from './economy.js';
import { patienceFor, serveSecondsFor, servingBuildings } from './state.js';
import { randomInt } from './random.js';

const STREET_Y = 505;
const WALK_SPEED = 85;

/** A strolling passer-by for the title screen: no order, just the street alive. */
export function spawnAmbienceCustomer(state) {
  const fromLeft = state.random() < 0.5;
  const palette = ['#d94f3d', '#3d7dd9', '#e8a93d', '#7a4a8c', '#2e7d6b', '#c96f3f'];
  state.customers.push({
    x: fromLeft ? -30 : 1310,
    y: STREET_Y + randomInt(state.random, -8, 8),
    fromLeft,
    want: null,
    state: 'walk',
    slot: -1,
    queueIndex: 0,
    patience: 999,
    bob: state.random() * Math.PI * 2,
    color: palette[randomInt(state.random, 0, palette.length - 1)],
    paid: 0,
  });
}

/** A fresh customer at the street's edge, heading for a building. */
export function spawnCustomer(state) {
  const type = wantProduct(state);
  if (!type) return;
  const fromLeft = state.random() < 0.5;
  const palette = ['#d94f3d', '#3d7dd9', '#e8a93d', '#7a4a8c', '#2e7d6b', '#c96f3f'];
  state.customers.push({
    x: fromLeft ? -30 : 1310,
    y: STREET_Y + randomInt(state.random, -8, 8),
    fromLeft,
    want: type,
    state: 'walk',
    slot: -1,
    queueIndex: 0,
    patience: patienceFor(state),
    bob: state.random() * Math.PI * 2,
    color: palette[randomInt(state.random, 0, palette.length - 1)],
    paid: 0,
  });
}

/** Find a building of `type` with a free queue spot, preferring the shortest queue. */
function findBuilding(state, type) {
  let best = null;
  for (let i = 0; i < state.slots.length; i += 1) {
    const building = state.slots[i].building;
    if (!building || building.type !== type) continue;
    const def = BUILDINGS[type];
    const taken = building.queue.length + (building.serving ? 1 : 0);
    if (taken >= def.queueMax) continue;
    if (!best || taken < best.taken) best = { slot: i, building, taken };
  }
  return best;
}

/** Where a queued customer stands in front of a building. */
function queueSpot(slotIndex, queueIndex) {
  const slot = SLOTS[slotIndex];
  return {
    x: slot.x + 40 + queueIndex * 52,
    y: slot.y + slot.h + 26,
  };
}

/** Step one customer: walk in, join a queue, wait, get served, pay, leave. */
function stepCustomer(state, customer, dt) {
  customer.bob += dt * 6;
  if (customer.state === 'walk') {
    const target = findBuilding(state, customer.want);
    if (!target) {
      state.ledger.today.lostNoBuilding += 1;
      customer.state = 'leave';
      return;
    }
    const spot = queueSpot(target.slot, target.building.queue.length);
    const dx = spot.x - customer.x;
    const step = Math.sign(dx) * WALK_SPEED * dt;
    customer.x += Math.abs(step) > Math.abs(dx) ? dx : step;
    customer.y += (STREET_Y - customer.y) * dt * 2;
    if (Math.abs(dx) < 4) {
      customer.slot = target.slot;
      customer.queueIndex = target.building.queue.length;
      target.building.queue.push(customer);
      customer.state = 'queue';
    }
    return;
  }
  if (customer.state === 'queue') {
    customer.patience -= dt;
    const building = state.slots[customer.slot].building;
    if (!building) {
      customer.state = 'leave';
      return;
    }
    const index = building.queue.indexOf(customer);
    customer.queueIndex = index;
    const spot = queueSpot(customer.slot, Math.max(0, index));
    customer.x += (spot.x - customer.x) * Math.min(1, dt * 5);
    customer.y += (spot.y - customer.y) * Math.min(1, dt * 5);
    if (customer.patience <= 0) {
      building.queue.splice(index, 1);
      state.ledger.today.lostQueue += 1;
      customer.state = 'leave';
    }
    return;
  }
  if (customer.state === 'serving') {
    // Standing at the counter while the barista works.
    const slot = SLOTS[customer.servingSlot];
    const spot = { x: slot.x + slot.w / 2 - 14, y: slot.y + slot.h + 26 };
    customer.x += (spot.x - customer.x) * Math.min(1, dt * 6);
    customer.y += (spot.y - customer.y) * Math.min(1, dt * 6);
    return;
  }
  if (customer.state === 'served') {
    customer.x += (customer.fromLeft ? -1 : 1) * WALK_SPEED * 1.4 * dt;
    if (customer.x < -40 || customer.x > 1320) customer.done = true;
    return;
  }
  if (customer.state === 'leave') {
    customer.x += (customer.fromLeft ? -1 : 1) * WALK_SPEED * 1.4 * dt;
    if (customer.x < -40 || customer.x > 1320) customer.done = true;
  }
}

/** Serve the front of each queue: take stock, take the money, send the coins flying. */
function serveQueues(state, dt, onServe) {
  for (const { slot, building } of servingBuildings(state)) {
    const def = BUILDINGS[building.type];
    if (building.serving) {
      building.serveTimer -= dt;
      if (building.serveTimer <= 0) {
        const customer = building.serving;
        building.serving = null;
        const price = chargeFor(state, building);
        state.money += price;
        state.ledger.today.income += price;
        state.ledger.today.served += 1;
        customer.paid = price;
        customer.state = 'served';
        spawnCoins(state, slot, price);
        if (onServe) onServe(price);
      }
      continue;
    }
    if (building.queue.length === 0) continue;
    const next = building.queue[0];
    const defStock = def.stock;
    if (state.stock[defStock] < def.stockPerServe) {
      building.queue.shift();
      state.ledger.today.lostStock += 1;
      next.state = 'leave';
      continue;
    }
    state.stock[defStock] -= def.stockPerServe;
    building.queue.shift();
    building.serving = next;
    building.serveTimer = serveSecondsFor(state, building);
    next.state = 'serving';
    next.servingSlot = slot;
  }
}

/** Coins that fly from a building up to the money counter in the HUD. */
function spawnCoins(state, slotIndex, price) {
  const slot = SLOTS[slotIndex];
  const count = price >= 15000 ? 3 : 2;
  for (let i = 0; i < count; i += 1) {
    state.coins.push({
      x: slot.x + slot.w / 2 + (state.random() - 0.5) * 60,
      y: slot.y + 30,
      tx: 300,
      ty: 34,
      t: 0,
      duration: 0.55 + state.random() * 0.25,
    });
  }
}

/** Step the flying coins toward the till. */
function stepCoins(state, dt) {
  for (const coin of state.coins) {
    coin.t += dt / coin.duration;
  }
  state.coins = state.coins.filter((coin) => coin.t < 1);
}

/** Floating "+Rp ..." labels that rise and fade above a building. */
export function addFloater(state, x, y, text) {
  state.floaters.push({ x, y, text, t: 0 });
}

function stepFloaters(state, dt) {
  for (const floater of state.floaters) {
    floater.t += dt;
    floater.y -= 22 * dt;
  }
  state.floaters = state.floaters.filter((floater) => floater.t < 1.4);
}

/** Advance the whole street: spawn, walk, queue, serve, coins and floaters. */
export function stepCustomers(state, dt, onServe) {
  const perMinute = customersPerMinute(state);
  if (perMinute > 0) {
    state.spawnTimer += dt * (perMinute / 60);
    while (state.spawnTimer >= 1) {
      state.spawnTimer -= 1;
      spawnCustomer(state);
    }
  }
  for (const customer of state.customers) stepCustomer(state, customer, dt);
  state.customers = state.customers.filter((customer) => !customer.done);
  serveQueues(state, dt, onServe);
  stepCoins(state, dt);
  stepFloaters(state, dt);
}

/** The till position the coins fly to, in playfield coordinates. */
export function tillPosition() {
  return { x: 300, y: 34 };
}
