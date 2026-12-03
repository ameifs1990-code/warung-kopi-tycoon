// The game's state: money, day, clock, stock, staff, plots, customers, coins and the ledger.
// Everything the renderer draws and the economy moves lives here, so a screenshot scene can
// fast-forward it by stepping the same functions the live game uses.

import { BUILDINGS, DAY_END_MINUTES, DAY_START_MINUTES, DAYS_TOTAL, RENT_PER_DAY, SLOTS, STAFF, START_MONEY, STOCK } from './config.js';

export function createGameState(random) {
  return {
    random,
    screen: 'title',
    money: START_MONEY,
    day: 1,
    daysTotal: DAYS_TOTAL,
    clockMinutes: DAY_START_MINUTES,
    dayTime: 0,
    price: 8000,
    stock: { kopi: 40, gula: 40, susu: 20 },
    staff: { barista: 0, pelayan: 0 },
    slots: SLOTS.map(() => ({ building: null })),
    customers: [],
    coins: [],
    floaters: [],
    spawnTimer: 0,
    event: null,
    weatherRain: false,
    stockPriceMultiplier: 1,
    selectedSlot: -1,
    selectedBuildingKey: null,
    showLedger: false,
    showStockShop: false,
    paused: false,
    muted: false,
    message: '',
    messageTimer: 0,
    ledger: {
      today: freshDayLedger(),
      history: [],
      totalProfit: 0,
      totalServed: 0,
      totalLost: 0,
    },
    finalReason: '',
    best: 0,
  };
}

export function freshDayLedger() {
  return {
    income: 0, rent: 0, wages: 0, stockSpent: 0, buildSpent: 0,
    served: 0, lostQueue: 0, lostStock: 0, lostNoBuilding: 0,
  };
}

/** Start a fresh run, keeping the best profit and the mute setting. */
export function resetRun(state) {
  const best = state.best;
  const muted = state.muted;
  const fresh = createGameState(state.random);
  fresh.best = best;
  fresh.muted = muted;
  Object.assign(state, fresh);
}

/** The buildings currently standing, with their slot index. */
export function builtBuildings(state) {
  const out = [];
  for (let i = 0; i < state.slots.length; i += 1) {
    const b = state.slots[i].building;
    if (b) out.push({ slot: i, building: b });
  }
  return out;
}

/** Serving buildings only (the stage sells nothing, it draws the crowd). */
export function servingBuildings(state) {
  return builtBuildings(state).filter(({ building }) => BUILDINGS[building.type].product !== null);
}

/** The price a customer pays at `building`, after its level and the cup price. */
export function priceFor(state, building) {
  const def = BUILDINGS[building.type];
  const levelBonus = building.level > 1 ? def.priceBonus[building.level - 2] : 0;
  return def.price + levelBonus + Math.max(0, state.price - 8000);
}

/** Seconds one customer waits at the counter, after staff and level. */
export function serveSecondsFor(state, building) {
  const def = BUILDINGS[building.type];
  const levelBonus = building.level > 1 ? def.serveBonus[building.level - 2] : 0;
  const staffBoost = 1 - 0.25 * state.staff.barista;
  return Math.max(1.5, (def.serveSeconds - levelBonus) * staffBoost);
}

/** How long a customer will wait in a queue before walking away, in seconds. */
export function patienceFor(state) {
  return 14 + 6 * state.staff.pelayan;
}

/** Cost to build `key` on an empty plot, or 0 when it cannot be built. */
export function buildCostFor(state, key) {
  if (state.selectedSlot < 0 || state.selectedSlot >= state.slots.length) return 0;
  if (state.slots[state.selectedSlot].building) return 0;
  return BUILDINGS[key].cost;
}

/** Cost to upgrade `building` one level, or 0 when it is maxed. */
export function upgradeCostFor(building) {
  const def = BUILDINGS[building.type];
  if (building.level >= 3) return 0;
  return def.upgradeCost[building.level - 1];
}

/** A fresh building of `key`, as stored on a slot. */
export function makeBuilding(key) {
  return { type: key, level: 1, serving: null, serveTimer: 0, queue: [], builtAt: 0 };
}

/** The next empty plot index, or -1 when the street is full. */
export function firstEmptySlot(state) {
  for (let i = 0; i < state.slots.length; i += 1) {
    if (!state.slots[i].building) return i;
  }
  return -1;
}

/** The hour of the in-game day, 6 to 22. */
export function hourOfDay(state) {
  return Math.floor(state.clockMinutes / 60);
}

/** True once the clock has run to closing time. */
export function isDayOver(state) {
  return state.clockMinutes >= DAY_END_MINUTES;
}

/** Stock left for `unit` (kopi, gula or susu). */
export function stockLeft(state, unit) {
  return state.stock[unit] ?? 0;
}

/** Pack price for one pack of `unit` today (the coffee-price event makes kopi dearer). */
export function packPrice(state, unit) {
  const mult = unit === 'kopi' ? state.stockPriceMultiplier : 1;
  return Math.round(STOCK[unit].packCost * mult);
}

/** Money left after today's fixed costs are taken at dawn. */
export function dailyFixedCosts(state) {
  return RENT_PER_DAY + state.staff.barista * STAFF.barista.wagePerDay + state.staff.pelayan * STAFF.pelayan.wagePerDay;
}
