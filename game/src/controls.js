// Controls: what a click or a key does on each screen. Clicks are tested against the same
// rectangles the renderer draws, so a button on screen is a button in the game.

import { BUILDINGS, SLOTS, STOCK } from './config.js';
import {
  ACTION_CONFIRM, ACTION_HIRE_BARISTA, ACTION_HIRE_PELAYAN, ACTION_LEDGER,
  ACTION_MUTE, ACTION_NEXT_DAY, ACTION_PAUSE, ACTION_PRICE_DOWN, ACTION_PRICE_UP,
  ACTION_STOCK, ACTION_UPGRADE,
} from './input.js';
import { buildOnSelectedSlot, buyStock, endDay, hireStaff, nextDay, upgradeSelected } from './economy.js';

const BAR_Y = 540;
const CARD_W = 196;
const CARD_H = 92;
const BUILD_CARD_KEYS = ['meja', 'gerobak', 'kedai', 'panggung'];

function inRect(x, y, rx, ry, rw, rh) {
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

/** Which plot, if any, holds playfield point (x, y). */
export function slotAt(x, y) {
  for (let i = 0; i < SLOTS.length; i += 1) {
    const slot = SLOTS[i];
    if (inRect(x, y, slot.x, slot.y, slot.w, slot.h)) return i;
  }
  return -1;
}

/** Which build card, if any, holds playfield point (x, y). */
export function buildCardAt(x, y) {
  if (y < BAR_Y + 38 || y > BAR_Y + 38 + CARD_H) return null;
  for (let i = 0; i < BUILD_CARD_KEYS.length; i += 1) {
    const cx = 24 + i * (CARD_W + 12);
    if (x >= cx && x <= cx + CARD_W) return BUILD_CARD_KEYS[i];
  }
  return null;
}

/** Which stock row, if any, holds playfield point (x, y) in the shop overlay. */
export function stockRowAt(x, y) {
  const w = 620;
  const h = 300;
  const ox = (1280 - w) / 2;
  const oy = (720 - h) / 2;
  const units = ['kopi', 'gula', 'susu'];
  for (let i = 0; i < units.length; i += 1) {
    const ry = oy + 96 + i * 52;
    if (x >= ox && x <= ox + w && y >= ry - 24 && y <= ry + 28) return units[i];
  }
  return null;
}

function flash(state, message) {
  state.message = message;
  state.messageTimer = 3;
}

/** Try to build `key` on the selected plot and say why it failed, if it did. */
export function tryBuild(state, key, sounds) {
  const def = BUILDINGS[key];
  if (state.selectedSlot < 0) {
    flash(state, 'Pilih petak kosong dulu — klik petak di jalanan.');
    if (sounds) sounds.error();
    return;
  }
  if (state.slots[state.selectedSlot].building) {
    flash(state, 'Petak itu sudah ada bangunannya.');
    if (sounds) sounds.error();
    return;
  }
  if (state.money < def.cost) {
    flash(state, `Uang tidak cukup untuk ${def.name}.`);
    if (sounds) sounds.error();
    return;
  }
  if (buildOnSelectedSlot(state, key)) {
    flash(state, `${def.name} dibangun di petak ${state.selectedSlot + 1}!`);
    if (sounds) sounds.build();
  }
}

/** Try to upgrade the building on the selected plot. */
export function tryUpgrade(state, sounds) {
  const slot = state.slots[state.selectedSlot];
  if (!slot || !slot.building) {
    flash(state, 'Pilih petak berisi bangunan untuk upgrade.');
    if (sounds) sounds.error();
    return;
  }
  const building = slot.building;
  const def = BUILDINGS[building.type];
  if (building.level >= 3) {
    flash(state, `${def.name} sudah level maksimal.`);
    if (sounds) sounds.error();
    return;
  }
  const cost = def.upgradeCost[building.level - 1];
  if (state.money < cost) {
    flash(state, 'Uang tidak cukup untuk upgrade.');
    if (sounds) sounds.error();
    return;
  }
  if (upgradeSelected(state)) {
    flash(state, `${def.name} naik ke level ${building.level}!`);
    if (sounds) sounds.build();
  }
}

/** Handle one click on the play screen. */
export function handlePlayClick(state, x, y, sounds) {
  if (state.showStockShop) {
    const unit = stockRowAt(x, y);
    if (unit) {
      if (buyStock(state, unit)) {
        flash(state, `${STOCK[unit].name} dibeli — stok bertambah ${STOCK[unit].pack} porsi.`);
        if (sounds) sounds.coin();
      } else {
        flash(state, 'Uang tidak cukup untuk membeli stok.');
        if (sounds) sounds.error();
      }
    } else {
      state.showStockShop = false;
    }
    return;
  }
  if (state.showLedger) {
    state.showLedger = false;
    return;
  }
  const slot = slotAt(x, y);
  if (slot >= 0) {
    state.selectedSlot = slot;
    state.selectedBuildingKey = null;
    return;
  }
  const card = buildCardAt(x, y);
  if (card) {
    state.selectedBuildingKey = card;
    tryBuild(state, card, sounds);
  }
}

/**
 * Handle the one-shot actions the input queued. Returns the screen the game moves to, so
 * main.js can announce it. `input` is the object createInput returned.
 */
export function handleActions(state, input, sounds) {
  const actions = input.takeActions();
  const buildKey = input.takeBuildKey();
  const shopKey = input.takeShopKey();
  const clicks = input.takeClicks();

  if (actions & ACTION_MUTE) {
    state.muted = !state.muted;
    if (sounds) sounds.setMuted(state.muted);
  }

  if (state.screen === 'title') {
    if (actions & ACTION_CONFIRM) {
      state.screen = 'play';
      return 'play';
    }
    return state.screen;
  }

  if (state.screen === 'report') {
    if (actions & (ACTION_NEXT_DAY | ACTION_CONFIRM)) nextDay(state);
    return state.screen;
  }

  if (state.screen === 'final') {
    if (actions & ACTION_CONFIRM) {
      state.screen = 'title';
      return 'title';
    }
    return state.screen;
  }

  // Play screen.
  if (actions & ACTION_PAUSE && !state.showStockShop && !state.showLedger) {
    state.paused = !state.paused;
  }
  if (actions & ACTION_PAUSE && (state.showStockShop || state.showLedger)) {
    state.showStockShop = false;
    state.showLedger = false;
  }
  if (actions & ACTION_LEDGER) state.showLedger = !state.showLedger;
  if (actions & ACTION_STOCK) state.showStockShop = !state.showStockShop;
  if (actions & ACTION_UPGRADE) tryUpgrade(state, sounds);
  if (actions & ACTION_PRICE_UP) state.price = Math.min(15000, state.price + 1000);
  if (actions & ACTION_PRICE_DOWN) state.price = Math.max(5000, state.price - 1000);
  if (actions & ACTION_HIRE_BARISTA) {
    if (hireStaff(state, 'barista')) flash(state, 'Barista direkrut — pelayanan lebih cepat!');
    else flash(state, 'Tidak bisa merekrut barista (penuh atau uang kurang).');
  }
  if (actions & ACTION_HIRE_PELAYAN) {
    if (hireStaff(state, 'pelayan')) flash(state, 'Pelayan direkrut — pelanggan lebih sabar!');
    else flash(state, 'Tidak bisa merekrut pelayan (penuh atau uang kurang).');
  }
  if (actions & ACTION_NEXT_DAY) endDay(state);
  if (buildKey && !state.showStockShop) tryBuild(state, buildKey, sounds);
  if (shopKey && state.showStockShop) {
    if (buyStock(state, shopKey)) {
      flash(state, `${STOCK[shopKey].name} dibeli.`);
      if (sounds) sounds.coin();
    } else {
      flash(state, 'Uang tidak cukup untuk membeli stok.');
      if (sounds) sounds.error();
    }
  }
  for (const click of clicks) handlePlayClick(state, click.x, click.y, sounds);
  return state.screen;
}
