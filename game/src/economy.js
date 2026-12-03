// The economy: demand that shifts with the hour, the weather and the day's event, the
// morning routine (rent, wages, a fresh event), buying stock and staff, and the day-end
// ledger that turns a day of sales into a profit screen.

import {
  BUILDINGS, DAY_END_MINUTES, DAY_EVENTS, DAY_START_MINUTES, DEMAND_BY_HOUR,
  RENT_PER_DAY, STAFF, STOCK,
} from './config.js';
import { builtBuildings, dailyFixedCosts, freshDayLedger, makeBuilding, priceFor } from './state.js';
import { pick } from './random.js';

/** Demand multiplier right now: hour curve x event x stage boost x weather. */
export function demandFactor(state) {
  const hour = Math.floor(state.clockMinutes / 60);
  let base = 0.8;
  for (const [h, value] of DEMAND_BY_HOUR) if (h === hour) base = value;
  let factor = base * (1 + (state.event ? state.event.demand : 0));
  for (const { building } of builtBuildings(state)) {
    const def = BUILDINGS[building.type];
    if (def.demandBoost) factor *= 1 + def.demandBoost + (building.level - 1) * def.demandBoostUpgraded;
  }
  // Rain sends everyone after hot coffee, and keeps the fried snacks quiet.
  if (state.weatherRain) factor *= 1.1;
  // A dear cup thins the crowd; a cheap one packs it in.
  factor *= 1 - Math.max(-0.4, Math.min(0.5, (state.price - 8000) / 20000));
  return Math.max(0.15, factor);
}

/** Customers the street wants each minute of game time, before the queue decides. */
export function customersPerMinute(state) {
  const sellers = builtBuildings(state).filter(({ building }) => BUILDINGS[building.type].product !== null).length;
  if (sellers === 0) return 0;
  return 8 * demandFactor(state) * (0.6 + 0.4 * sellers);
}

/** Begin a day: charge rent and wages, draw the day's event, refill the morning. */
export function startDay(state) {
  const fixed = dailyFixedCosts(state);
  state.money -= fixed;
  state.ledger.today.rent = RENT_PER_DAY;
  state.ledger.today.wages = fixed - RENT_PER_DAY;
  state.event = pick(state.random, DAY_EVENTS);
  state.weatherRain = Boolean(state.event.rain);
  state.stockPriceMultiplier = 1 + (state.event.cost || 0);
  state.clockMinutes = DAY_START_MINUTES;
  state.dayTime = 0;
  state.spawnTimer = 0;
  state.customers = [];
  state.message = `${state.event.name}: ${state.event.desc}`;
  state.messageTimer = 6;
  if (state.money < 0) {
    state.finalReason = 'Uang habis sebelum warung buka — sewa dan gaji tak terbayar.';
    state.screen = 'final';
  }
}

/** Close the day: roll today's ledger into history and open the profit screen. */
export function endDay(state) {
  const today = state.ledger.today;
  const profit = today.income - today.rent - today.wages - today.stockSpent - today.buildSpent;
  state.ledger.totalProfit += profit;
  state.ledger.totalServed += today.served;
  state.ledger.totalLost += today.lostQueue + today.lostStock + today.lostNoBuilding;
  state.ledger.history.push({ day: state.day, ...today, profit });
  state.ledger.today = freshDayLedger();
  state.customers = [];
  state.coins = [];
  state.screen = 'report';
}

/** Move to the next day, or to the final report after the last one. */
export function nextDay(state) {
  if (state.day >= state.daysTotal) {
    state.screen = 'final';
    state.finalReason = '';
    return;
  }
  state.day += 1;
  state.screen = 'play';
  startDay(state);
}

/** Build `key` on the selected plot. Returns true when the money was there. */
export function buildOnSelectedSlot(state, key) {
  const slot = state.slots[state.selectedSlot];
  if (!slot || slot.building) return false;
  const def = BUILDINGS[key];
  if (state.money < def.cost) return false;
  state.money -= def.cost;
  state.ledger.today.buildSpent += def.cost;
  slot.building = makeBuilding(key);
  slot.building.builtAt = state.dayTime;
  return true;
}

/** Upgrade the building on the selected plot one level. Returns true when it worked. */
export function upgradeSelected(state) {
  const slot = state.slots[state.selectedSlot];
  if (!slot || !slot.building) return false;
  const building = slot.building;
  const def = BUILDINGS[building.type];
  if (building.level >= 3) return false;
  const cost = def.upgradeCost[building.level - 1];
  if (state.money < cost) return false;
  state.money -= cost;
  state.ledger.today.buildSpent += cost;
  building.level += 1;
  return true;
}

/** Buy one pack of `unit` from the supplier. Returns true when the money was there. */
export function buyStock(state, unit) {
  const pack = STOCK[unit];
  const mult = unit === 'kopi' ? state.stockPriceMultiplier : 1;
  const cost = Math.round(pack.packCost * mult);
  if (state.money < cost) return false;
  state.money -= cost;
  state.ledger.today.stockSpent += cost;
  state.stock[unit] += pack.pack;
  return true;
}

/** Hire one member of `role` staff. Returns true when there is room and money. */
export function hireStaff(state, role) {
  const def = STAFF[role];
  if (state.staff[role] >= def.max) return false;
  if (state.money < def.wagePerDay) return false;
  state.money -= def.wagePerDay;
  state.staff[role] += 1;
  return true;
}

/** A one-line tip for the day-end report, naming the loss the player could have avoided. */
export function dayTip(state, today) {
  if (today.lostStock > today.lostQueue && today.lostStock > 3) {
    return 'Banyak pelanggan pulang karena stok habis — beli stok sebelum warung buka.';
  }
  if (today.lostQueue > 3) {
    return 'Antrean penuh membuat pelanggan pergi — upgrade bangunan atau rekrut barista.';
  }
  if (today.lostNoBuilding > 5) {
    return 'Pelanggan datang tapi tak ada yang menjual — bangun satu warung lagi.';
  }
  if (today.income === 0) return 'Belum ada penjualan hari ini — bangun warung pertama di petak kosong.';
  if (today.profit > 0) return 'Hari yang untung! Uang ini bisa jadi warung baru besok.';
  return 'Hari ini rugi — coba turunkan harga secangkir atau kurangi biaya.';
}

/** A short verdict for the final report. */
export function finalVerdict(state) {
  if (state.ledger.totalProfit >= 400000) return 'TARGET TERCAPAI — Warung Kopi legendaris!';
  if (state.ledger.totalProfit >= 200000) return 'Warung yang ramai — sedikit lagi menuju legenda.';
  if (state.ledger.totalProfit >= 0) return 'Warung bertahan — tapi belum jadi legenda.';
  return 'Warung merugi — coba lagi dengan strategi baru.';
}

/** A customer picks a product to want, weighted toward what the street sells. */
export function wantProduct(state) {
  const sellers = builtBuildings(state).filter(({ building }) => BUILDINGS[building.type].product !== null);
  if (sellers.length === 0) return null;
  const roll = state.random();
  const pickFrom = sellers[Math.floor(roll * sellers.length)];
  return pickFrom.building.type;
}

/** The coins a served customer pays, after their building's level and the cup price. */
export function chargeFor(state, building) {
  return priceFor(state, building);
}

/** Pick the day's event for a fresh run (used by the screenshot scenes). */
export function drawEvent(state) {
  return pick(state.random, DAY_EVENTS);
}
