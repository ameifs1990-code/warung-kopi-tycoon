// Keyboard and pointer input. Held keys are read every frame; one-shot presses (start,
// pause, build, buy) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. Clicks arrive as playfield coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_NEXT_DAY = 4;
export const ACTION_LEDGER = 8;
export const ACTION_STOCK = 16;
export const ACTION_UPGRADE = 32;
export const ACTION_HIRE_BARISTA = 64;
export const ACTION_HIRE_PELAYAN = 128;
export const ACTION_PRICE_UP = 256;
export const ACTION_PRICE_DOWN = 512;
export const ACTION_MUTE = 1024;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP']);
const NEXT_DAY = new Set(['KeyN']);
const LEDGER = new Set(['KeyL']);
const STOCK = new Set(['KeyB']);
const UPGRADE = new Set(['KeyU']);
const HIRE_BARISTA = new Set(['KeyH']);
const HIRE_PELAYAN = new Set(['KeyJ']);
const MUTE = new Set(['KeyM']);
const PRICE_UP = new Set(['Equal', 'NumpadAdd']);
const PRICE_DOWN = new Set(['Minus', 'NumpadSubtract']);
const BUILD_KEYS = { Digit1: 'meja', Digit2: 'gerobak', Digit3: 'kedai', Digit4: 'panggung' };
const SHOP_KEYS = { Digit1: 'kopi', Digit2: 'gula', Digit3: 'susu' };

export function createInput(canvas, toField) {
  let actions = 0;
  let buildKey = null;
  let shopKey = null;
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (NEXT_DAY.has(event.code)) actions |= ACTION_NEXT_DAY;
    else if (LEDGER.has(event.code)) actions |= ACTION_LEDGER;
    else if (STOCK.has(event.code)) actions |= ACTION_STOCK;
    else if (UPGRADE.has(event.code)) actions |= ACTION_UPGRADE;
    else if (HIRE_BARISTA.has(event.code)) actions |= ACTION_HIRE_BARISTA;
    else if (HIRE_PELAYAN.has(event.code)) actions |= ACTION_HIRE_PELAYAN;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (PRICE_UP.has(event.code)) actions |= ACTION_PRICE_UP;
    else if (PRICE_DOWN.has(event.code)) actions |= ACTION_PRICE_DOWN;
    else if (BUILD_KEYS[event.code]) buildKey = BUILD_KEYS[event.code];
    else if (SHOP_KEYS[event.code]) shopKey = SHOP_KEYS[event.code];
    else if (event.code === 'Escape') actions |= ACTION_PAUSE;
    else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    buildKey = null;
    shopKey = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push(toField(event.clientX - rect.left, event.clientY - rect.top));
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The building hotkey pressed since the last call, or null. */
    takeBuildKey() {
      const taken = buildKey;
      buildKey = null;
      return taken;
    },
    /** The stock-shop hotkey pressed since the last call, or null. */
    takeShopKey() {
      const taken = shopKey;
      shopKey = null;
      return taken;
    },
    /** Click points since the last call, in playfield coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
