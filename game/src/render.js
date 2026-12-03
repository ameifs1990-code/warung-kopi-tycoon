// Drawing only: the state and the current screen in, pixels out. The 1280x720 playfield is
// scaled to fit the window and centred. Flat shapes and canvas text: a warm Indonesian street,
// four buildings with distinct silhouettes, walking customers, flying coins, and one clear
// strip at the top holding money, day, time and stock.

import { BUILDINGS, FIELD, FONT, PALETTE, SLOTS, STOCK, TARGET_PROFIT, formatClock, formatRupiah } from './config.js';
import { demandFactor } from './economy.js';
import { hourOfDay, priceFor, upgradeCostFor } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_REPORT = 'report';
export const SCREEN_FINAL = 'final';

const HUD_H = 56;
const BAR_Y = 540;
const CARD_W = 196;
const CARD_H = 92;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(state, time) {
    const gradient = context.createLinearGradient(0, HUD_H, 0, BAR_Y);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.sky);
    context.fillStyle = gradient;
    context.fillRect(0, HUD_H, FIELD.width, BAR_Y - HUD_H);
    // Sun and drifting clouds.
    context.fillStyle = '#f2c94c';
    context.beginPath();
    context.arc(1120, 120, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * 6 + i * 430) % 1500) - 120;
      const cy = 96 + i * 34;
      context.beginPath();
      context.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34, cy + 6, 40, 13, 0, 0, Math.PI * 2);
      context.fill();
    }
    if (state.weatherRain) {
      context.strokeStyle = 'rgba(90,120,160,0.5)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 97 + time * 300) % 1280;
        const ry = (i * 53 + time * 700) % 480 + HUD_H;
        context.beginPath();
        context.moveTo(rx, ry);
        context.lineTo(rx - 6, ry + 16);
        context.stroke();
      }
    }
    // Distant rooftops behind the plots.
    context.fillStyle = '#c9a86a';
    for (let i = 0; i < 5; i += 1) {
      const rx = 40 + i * 250;
      context.fillRect(rx, 96, 180, 54);
      context.fillStyle = '#a8660f';
      context.beginPath();
      context.moveTo(rx - 8, 96);
      context.lineTo(rx + 90, 66);
      context.lineTo(rx + 188, 96);
      context.closePath();
      context.fill();
      context.fillStyle = '#5b3a29';
      context.fillRect(rx + 30, 116, 22, 22);
      context.fillRect(rx + 128, 116, 22, 22);
      context.fillStyle = '#c9a86a';
    }
    // The street the customers walk on.
    context.fillStyle = PALETTE.street;
    context.fillRect(0, 478, FIELD.width, BAR_Y - 478);
    context.fillStyle = PALETTE.streetLine;
    for (let x = 20; x < FIELD.width; x += 90) context.fillRect(x, 508, 46, 4);
  }

  function drawEmptySlot(slot, selected, index) {
    context.fillStyle = selected ? '#fff0c8' : PALETTE.plotEmpty;
    roundRect(context, slot.x, slot.y, slot.w, slot.h, 12);
    context.fill();
    context.setLineDash([10, 8]);
    context.strokeStyle = selected ? PALETTE.gold : PALETTE.muted;
    context.lineWidth = selected ? 4 : 2;
    roundRect(context, slot.x + 4, slot.y + 4, slot.w - 8, slot.h - 8, 10);
    context.stroke();
    context.setLineDash([]);
    text('PETAK KOSONG', slot.x + slot.w / 2, slot.y + 62, 20, PALETTE.muted, 'center', '700');
    text(`klik lalu pilih bangunan [${index + 1}]`, slot.x + slot.w / 2, slot.y + 92, 15, PALETTE.muted, 'center');
    text('+', slot.x + slot.w / 2, slot.y + 128, 34, selected ? PALETTE.gold : PALETTE.muted, 'center', '700');
  }

  function drawBuilding(slot, building, state, time) {
    const def = BUILDINGS[building.type];
    const { x, y, w, h } = slot;
    context.fillStyle = 'rgba(0,0,0,0.12)';
    roundRect(context, x + 4, y + 8, w, h, 12);
    context.fill();
    context.fillStyle = PALETTE.plot;
    roundRect(context, x, y, w, h, 12);
    context.fill();
    if (building.type === 'meja') {
      // A round table under a striped umbrella.
      context.fillStyle = '#8c3b1d';
      context.fillRect(x + w / 2 - 5, y + 58, 10, 34);
      context.fillStyle = def.color;
      context.beginPath();
      context.ellipse(x + w / 2, y + 58, 74, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8a93d';
      context.beginPath();
      context.moveTo(x + w / 2 - 92, y + 34);
      context.lineTo(x + w / 2, y - 6);
      context.lineTo(x + w / 2 + 92, y + 34);
      context.closePath();
      context.fill();
      context.fillStyle = '#c0392b';
      context.beginPath();
      context.moveTo(x + w / 2 - 46, y + 34);
      context.lineTo(x + w / 2, y - 6);
      context.lineTo(x + w / 2 + 46, y + 34);
      context.closePath();
      context.fill();
      drawCup(x + w / 2 - 52, y + 30, time);
      drawCup(x + w / 2 + 28, y + 30, time + 2);
    } else if (building.type === 'gerobak') {
      // A snack cart: canopy, glass case, two big wheels.
      context.fillStyle = def.color;
      context.fillRect(x + 40, y + 52, w - 80, 38);
      context.fillStyle = '#fff6e3';
      context.fillRect(x + 52, y + 60, w - 104, 24);
      context.fillStyle = '#d98e2b';
      context.fillRect(x + 30, y + 36, w - 60, 14);
      context.fillStyle = '#5b3a29';
      context.beginPath();
      context.arc(x + 78, y + 92, 12, 0, Math.PI * 2);
      context.arc(x + w - 78, y + 92, 12, 0, Math.PI * 2);
      context.fill();
      text('🍌', x + 76, y + 80, 20, '#000', 'center');
      text('🍩', x + w - 76, y + 80, 20, '#000', 'center');
    } else if (building.type === 'kedai') {
      // An iced-coffee booth: awning, counter, giant cup sign.
      context.fillStyle = def.color;
      context.fillRect(x + 30, y + 40, w - 60, 62);
      context.fillStyle = def.roof;
      context.fillRect(x + 22, y + 26, w - 44, 16);
      for (let i = 0; i < 5; i += 1) {
        context.fillStyle = i % 2 ? '#fff6e3' : def.roof;
        context.fillRect(x + 22 + i * ((w - 44) / 5), y + 26, (w - 44) / 5, 16);
      }
      context.fillStyle = '#fff6e3';
      context.fillRect(x + 44, y + 52, 52, 40);
      context.fillStyle = '#7a4a2b';
      context.fillRect(x + 48, y + 56, 44, 32);
      text('ES KOPI', x + w - 84, y + 76, 20, '#fff6e3', 'center', '800');
      drawCup(x + w / 2 + 30, y + 22, time);
    } else {
      // A music stage: planks, a guitar, and a string of lights.
      context.fillStyle = '#6e5238';
      context.fillRect(x + 30, y + 86, w - 60, 18);
      context.fillStyle = def.color;
      context.fillRect(x + 44, y + 52, w - 88, 34);
      context.fillStyle = def.roof;
      context.fillRect(x + 36, y + 40, w - 72, 12);
      context.fillStyle = '#f2c94c';
      for (let i = 0; i < 6; i += 1) {
        const lx = x + 52 + i * 40;
        const ly = 60 + Math.sin(time * 2 + i) * 3;
        context.beginPath();
        context.arc(lx, ly, 5, 0, Math.PI * 2);
        context.fill();
      }
      text('♪', x + w / 2 - 40, y + 82, 28, '#fff6e3', 'center', '700');
      text('♫', x + w / 2 + 44, y + 78, 22, '#ffe9c4', 'center', '700');
    }
    // Level stars and the serving progress bar (kept clear of the name below).
    for (let i = 0; i < building.level; i += 1) {
      text('★', x + w - 24 - i * 22, y + 22, 18, PALETTE.gold, 'center');
    }
    if (building.serving) {
      const def2 = BUILDINGS[building.type];
      const total = def2.serveSeconds;
      const left = Math.max(0, building.serveTimer);
      const frac = 1 - left / total;
      context.fillStyle = 'rgba(0,0,0,0.3)';
      context.fillRect(x + 30, y + 6, w - 60, 6);
      context.fillStyle = PALETTE.gold;
      context.fillRect(x + 30, y + 6, (w - 60) * frac, 6);
    }
    text(def.name, x + w / 2, y + h - 22, 15, PALETTE.text, 'center', '700');
    if (def.product) text(`${formatRupiah(priceFor(state, building))} / ${def.product}`, x + w / 2, y + h - 6, 12, PALETTE.muted, 'center');
  }

  function drawCup(x, y, time) {
    const steam = Math.sin(time * 3 + x) * 2;
    context.strokeStyle = 'rgba(120,90,60,0.6)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + 6 + steam, y - 2);
    context.quadraticCurveTo(x + 2 + steam, y - 12, x + 8 + steam, y - 20);
    context.stroke();
    context.fillStyle = '#fff6e3';
    context.fillRect(x, y, 20, 24);
    context.fillStyle = '#7a4a2b';
    context.fillRect(x + 2, y + 2, 16, 8);
    context.strokeStyle = '#fff6e3';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x + 22, y + 12, 7, -Math.PI / 2, Math.PI / 2);
    context.stroke();
  }

  function drawCustomer(customer) {
    const bob = Math.sin(customer.bob) * 2;
    const x = customer.x;
    const y = customer.y + bob;
    // Shadow, body, head, and a cup when they just paid.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(x, customer.y + 16, 12, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = customer.color;
    context.beginPath();
    context.arc(x, y - 8, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3a241a';
    context.beginPath();
    context.arc(x, y - 8, 9, Math.PI, 0);
    context.fill();
    context.fillStyle = customer.color;
    roundRect(context, x - 9, y + 2, 18, 16, 6);
    context.fill();
    if (customer.state === 'served') {
      context.fillStyle = '#fff6e3';
      context.fillRect(x + 8, y - 2, 8, 10);
    }
    if (customer.state === 'queue' || customer.state === 'serving') {
      const impatience = 1 - Math.max(0, customer.patience) / 20;
      if (impatience > 0.45) {
        context.fillStyle = impatience > 0.75 ? PALETTE.red : '#e8a93d';
        context.beginPath();
        context.arc(x + 12, y - 16, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawCoins(state) {
    for (const coin of state.coins) {
      const t = easeOut(Math.min(1, coin.t));
      const x = lerp(coin.x, coin.tx, t);
      const y = lerp(coin.y, coin.ty, t) - Math.sin(t * Math.PI) * 60;
      context.fillStyle = PALETTE.coin;
      context.beginPath();
      context.arc(x, y, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#a8660f';
      text('Rp', x, y + 4, 10, '#a8660f', 'center', '700');
    }
  }

  function drawFloaters(state) {
    for (const floater of state.floaters) {
      context.globalAlpha = Math.max(0, 1 - floater.t / 1.4);
      text(floater.text, floater.x, floater.y, 16, PALETTE.green, 'center', '800');
      context.globalAlpha = 1;
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD_H);
    text('☕ WARUNG KOPI TYCOON', 18, 35, 20, PALETTE.hudText, 'left', '800');
    text(formatRupiah(state.money), 360, 35, 22, state.money < 0 ? '#ff8a7a' : PALETTE.gold, 'left', '800');
    text(`HARI ${state.day}/${state.daysTotal}`, 565, 35, 19, PALETTE.hudText, 'left', '700');
    const hour = hourOfDay(state);
    const phase = hour < 10 ? 'Pagi' : hour < 15 ? 'Siang' : hour < 18 ? 'Sore' : 'Malam';
    text(`🕐 ${formatClock(state.clockMinutes)} ${phase}`, 680, 35, 19, PALETTE.hudText, 'left', '700');
    text(state.weatherRain ? '🌧 Hujan' : '☀️ Cerah', 855, 35, 17, PALETTE.hudText, 'left', '700');
    const stockText = `Kopi ${state.stock.kopi} · Gula ${state.stock.gula} · Susu ${state.stock.susu}`;
    text(stockText, 955, 35, 15, state.stock.kopi < 10 || state.stock.gula < 10 || state.stock.susu < 10 ? '#ff8a7a' : PALETTE.hudText, 'left', '700');
  }

  function drawBuildBar(state) {
    context.fillStyle = '#e8d3ae';
    context.fillRect(0, BAR_Y, FIELD.width, FIELD.height - BAR_Y);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BAR_Y, FIELD.width, 3);
    text('BANGUN DI PETAK TERPILIH  —  klik petak dulu, lalu pilih bangunan:', 24, BAR_Y + 26, 15, PALETTE.text, 'left', '700');
    const keys = ['meja', 'gerobak', 'kedai', 'panggung'];
    keys.forEach((key, i) => {
      const def = BUILDINGS[key];
      const x = 24 + i * (CARD_W + 12);
      const y = BAR_Y + 38;
      const canAfford = state.money >= def.cost;
      const selected = state.selectedBuildingKey === key;
      context.fillStyle = selected ? '#fff0c8' : PALETTE.panel;
      roundRect(context, x, y, CARD_W, CARD_H, 10);
      context.fill();
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1.5;
      context.stroke();
      text(`[${def.hotkey}] ${def.name}`, x + 12, y + 24, 15, canAfford ? PALETTE.text : PALETTE.red, 'left', '800');
      text(def.blurb, x + 12, y + 44, 12, PALETTE.muted, 'left');
      text(def.product ? `${def.product} · ${formatRupiah(def.price)}` : 'Permintaan +45% semua warung', x + 12, y + 64, 12, PALETTE.text, 'left');
      text(formatRupiah(def.cost), x + 12, y + 84, 15, canAfford ? PALETTE.green : PALETTE.red, 'left', '800');
    });
    const bx = 24 + 4 * (CARD_W + 12);
    const bw = FIELD.width - bx - 24;
    context.fillStyle = PALETTE.panel;
    roundRect(context, bx, BAR_Y + 38, bw, CARD_H, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.stroke();
    text('STOK & HARGA', bx + 12, BAR_Y + 62, 13, PALETTE.muted, 'left', '800');
    text(`Harga secangkir: ${formatRupiah(state.price)}  (tombol - / +)`, bx + 12, BAR_Y + 84, 14, PALETTE.text, 'left');
    text(`Beli stok [B] · Barista ${state.staff.barista}/2 · Pelayan ${state.staff.pelayan}/2`, bx + 12, BAR_Y + 106, 13, PALETTE.text, 'left');
    const sel = state.selectedSlot >= 0 ? state.slots[state.selectedSlot].building : null;
    if (sel) {
      const def = BUILDINGS[sel.type];
      const cost = upgradeCostFor(sel);
      text(`Petak ${state.selectedSlot + 1}: ${def.name} Lv.${sel.level}${cost ? ` — Upgrade ${formatRupiah(cost)} [U]` : ' — MAX'}`, bx + 12, BAR_Y + 126, 13, PALETTE.text, 'left', '700');
    } else {
      text('Pilih petak untuk upgrade. [N] akhiri hari · [L] buku kas', bx + 12, BAR_Y + 126, 13, PALETTE.muted, 'left');
    }
    if (state.message && state.messageTimer > 0) {
      context.fillStyle = 'rgba(58,36,26,0.92)';
      roundRect(context, 340, 66, 600, 34, 8);
      context.fill();
      text(state.message, 640, 88, 15, '#ffe9c4', 'center', '700');
    }
  }

  function drawLedgerOverlay(state) {
    context.fillStyle = 'rgba(43,29,22,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 560;
    const h = 420;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, w, h, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text('📒 BUKU KAS WARUNG', x + w / 2, y + 44, 24, PALETTE.text, 'center', '800');
    const today = state.ledger.today;
    const rows = [
      ['Penjualan hari ini', formatRupiah(today.income), PALETTE.green],
      ['Sewa lapak', `-${formatRupiah(today.rent)}`, PALETTE.red],
      ['Gaji staf', `-${formatRupiah(today.wages)}`, PALETTE.red],
      ['Beli stok', `-${formatRupiah(today.stockSpent)}`, PALETTE.red],
      ['Bangun & upgrade', `-${formatRupiah(today.buildSpent)}`, PALETTE.red],
    ];
    rows.forEach(([label, value, color], i) => {
      const ry = y + 88 + i * 34;
      text(label, x + 36, ry, 17, PALETTE.text, 'left');
      text(value, x + w - 36, ry, 17, color, 'right', '700');
    });
    const profit = today.income - today.rent - today.wages - today.stockSpent - today.buildSpent;
    context.fillStyle = profit >= 0 ? '#e6f4e6' : '#fbe9e7';
    roundRect(context, x + 24, y + 268, w - 48, 44, 8);
    context.fill();
    text('Untung hari ini (sementara)', x + 36, y + 297, 17, PALETTE.text, 'left', '700');
    text(formatRupiah(profit), x + w - 36, y + 297, 19, profit >= 0 ? PALETTE.green : PALETTE.red, 'right', '800');
    text(`Total untung: ${formatRupiah(state.ledger.totalProfit)}  ·  Target: ${formatRupiah(TARGET_PROFIT)}`, x + w / 2, y + 344, 15, PALETTE.muted, 'center');
    text(`Pelanggan dilayani: ${state.ledger.totalServed}  ·  Pergi: ${state.ledger.totalLost}`, x + w / 2, y + 372, 15, PALETTE.muted, 'center');
    text('Tutup dengan [L] atau Esc', x + w / 2, y + 400, 14, PALETTE.muted, 'center');
  }

  function drawStockShop(state) {
    context.fillStyle = 'rgba(43,29,22,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const h = 300;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, w, h, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text('🛒 BELI STOK — PASAR PAGI', x + w / 2, y + 44, 24, PALETTE.text, 'center', '800');
    const units = ['kopi', 'gula', 'susu'];
    units.forEach((unit, i) => {
      const pack = STOCK[unit];
      const mult = unit === 'kopi' ? state.stockPriceMultiplier : 1;
      const cost = Math.round(pack.packCost * mult);
      const ry = y + 96 + i * 52;
      text(`${pack.name} — ${pack.pack} porsi`, x + 36, ry, 18, PALETTE.text, 'left', '700');
      text(`Stok: ${state.stock[unit]}`, x + 330, ry, 16, PALETTE.muted, 'left');
      text(formatRupiah(cost), x + w - 36, ry, 18, state.money >= cost ? PALETTE.green : PALETTE.red, 'right', '800');
      text(`[${i + 1}] beli`, x + w - 36, ry + 22, 13, PALETTE.muted, 'right');
    });
    text('Tutup dengan [B] atau Esc', x + w / 2, y + h - 24, 14, PALETTE.muted, 'center');
  }

  function drawTitle(state, time) {
    drawSky(state, time);
    // A lively street behind the title: a few customers strolling.
    for (const customer of state.customers) drawCustomer(customer);
    context.fillStyle = 'rgba(43,29,22,0.45)';
    context.fillRect(0, HUD_H, FIELD.width, BAR_Y - HUD_H);
    const cx = FIELD.width / 2;
    text('☕', cx, 210, 84, '#ffe9c4', 'center');
    text('WARUNG KOPI', cx, 300, 72, '#ffe9c4', 'center', '800');
    text('TYCOON', cx, 372, 72, PALETTE.gold, 'center', '800');
    text('Bangun warung kopi dari satu meja — jadi legenda jalanan dalam 7 hari.', cx, 416, 20, '#ffe9c4', 'center');
    text('Klik petak, bangun warung, layani pelanggan, dan jangan kehabisan stok.', cx, 444, 16, '#e8d3ae', 'center');
    const blink = Math.floor(time * 2) % 2 === 0;
    if (blink) text('▶  KLIK ATAU TEKAN SPASI UNTUK MULAI', cx, 500, 22, PALETTE.gold, 'center', '800');
    text('Mouse + keyboard  ·  1-4 bangun  ·  U upgrade  ·  B beli stok  ·  N akhiri hari', cx, 640, 15, '#e8d3ae', 'center');
    if (state.best > 0) text(`Untung terbaik: ${formatRupiah(state.best)}`, cx, 668, 15, '#ffe9c4', 'center', '700');
    drawHud(state);
  }

  function drawPlay(state, time) {
    drawSky(state, time);
    for (let i = 0; i < state.slots.length; i += 1) {
      const slot = SLOTS[i];
      const building = state.slots[i].building;
      if (building) drawBuilding(slot, building, state, time);
      else drawEmptySlot(slot, state.selectedSlot === i, i);
      if (state.selectedSlot === i && building) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 4;
        roundRect(context, slot.x - 4, slot.y - 4, slot.w + 8, slot.h + 8, 14);
        context.stroke();
      }
    }
    for (const customer of state.customers) drawCustomer(customer);
    drawCoins(state);
    drawFloaters(state);
    drawHud(state);
    drawBuildBar(state);
    if (state.showLedger) drawLedgerOverlay(state);
    if (state.showStockShop) drawStockShop(state);
    if (state.paused) {
      context.fillStyle = 'rgba(43,29,22,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('JEDA — tekan P untuk lanjut', FIELD.width / 2, FIELD.height / 2, 32, '#ffe9c4', 'center', '800');
    }
    // Demand meter: how busy the street feels right now.
    const demand = demandFactor(state);
    const dw = 180;
    const dx = FIELD.width - dw - 18;
    context.fillStyle = 'rgba(58,36,26,0.85)';
    roundRect(context, dx, 66, dw, 30, 8);
    context.fill();
    text('Ramai:', dx + 10, 86, 13, '#ffe9c4', 'left', '700');
    context.fillStyle = '#5b3a29';
    context.fillRect(dx + 62, 74, 100, 12);
    context.fillStyle = demand > 1.4 ? PALETTE.green : demand > 0.9 ? PALETTE.gold : '#c96f3f';
    context.fillRect(dx + 62, 74, Math.min(100, demand * 55), 12);
  }

  function drawReport(state) {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const last = state.ledger.history[state.ledger.history.length - 1];
    const w = 640;
    const h = 540;
    const x = (FIELD.width - w) / 2;
    const y = 80;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, w, h, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(`📊 LAPORAN HARI ${last.day}`, x + w / 2, y + 52, 30, PALETTE.text, 'center', '800');
    text(state.event ? `${state.event.name} — ${state.event.desc}` : '', x + w / 2, y + 82, 15, PALETTE.muted, 'center');
    const rows = [
      ['Penjualan', formatRupiah(last.income), PALETTE.green],
      ['Pelanggan dilayani', String(last.served), PALETTE.text],
      ['Pelanggan pergi (antre/stok)', String(last.lostQueue + last.lostStock + last.lostNoBuilding), last.lostQueue + last.lostStock + last.lostNoBuilding > 0 ? PALETTE.red : PALETTE.text],
      ['Sewa lapak', `-${formatRupiah(last.rent)}`, PALETTE.red],
      ['Gaji staf', `-${formatRupiah(last.wages)}`, PALETTE.red],
      ['Beli stok', `-${formatRupiah(last.stockSpent)}`, PALETTE.red],
      ['Bangun & upgrade', `-${formatRupiah(last.buildSpent)}`, PALETTE.red],
    ];
    rows.forEach(([label, value, color], i) => {
      const ry = y + 124 + i * 36;
      text(label, x + 44, ry, 18, PALETTE.text, 'left');
      text(value, x + w - 44, ry, 18, color, 'right', '700');
    });
    context.fillStyle = last.profit >= 0 ? '#e6f4e6' : '#fbe9e7';
    roundRect(context, x + 28, y + 384, w - 56, 48, 10);
    context.fill();
    text('UNTUNG HARI INI', x + 44, y + 414, 18, PALETTE.text, 'left', '800');
    text(formatRupiah(last.profit), x + w - 44, y + 414, 22, last.profit >= 0 ? PALETTE.green : PALETTE.red, 'right', '800');
    text(`Total untung: ${formatRupiah(state.ledger.totalProfit)} dari target ${formatRupiah(TARGET_PROFIT)}`, x + w / 2, y + 458, 16, PALETTE.muted, 'center');
    text('💡 ' + dayTipText(state, last), x + w / 2, y + 486, 14, PALETTE.text, 'center');
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) text(state.day >= state.daysTotal ? '▶  TEKAN N UNTUK LAPORAN AKHIR' : '▶  TEKAN N UNTUK HARI BERIKUTNYA', x + w / 2, y + h - 16, 18, PALETTE.button, 'center', '800');
    drawHud(state);
  }

  function dayTipText(state, last) {
    if (last.lostStock > last.lostQueue && last.lostStock > 3) return 'Banyak pelanggan pulang karena stok habis — beli stok sebelum warung buka.';
    if (last.lostQueue > 3) return 'Antrean penuh membuat pelanggan pergi — upgrade bangunan atau rekrut barista.';
    if (last.lostNoBuilding > 5) return 'Pelanggan datang tapi tak ada yang menjual — bangun satu warung lagi.';
    if (last.income === 0 && !state.slots.some((slot) => slot.building)) return 'Belum ada penjualan hari ini — bangun warung pertama di petak kosong.';
    if (last.income === 0) return 'Belum ada yang terlayani — pelanggan masih berjalan ke warung, beri mereka waktu.';
    if (last.profit > 0) return 'Hari yang untung! Uang ini bisa jadi warung baru besok.';
    return 'Hari ini rugi — coba turunkan harga secangkir atau kurangi biaya.';
  }

  function drawFinal(state) {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 480;
    const x = (FIELD.width - w) / 2;
    const y = 100;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, w, h, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    const won = state.ledger.totalProfit >= TARGET_PROFIT;
    text(won ? '🏆 WARUNG LEGENDARIS!' : '☕ AKHIR 7 HARI', x + w / 2, y + 56, 32, won ? PALETTE.gold : PALETTE.text, 'center', '800');
    text(state.finalReason || finalVerdictText(state), x + w / 2, y + 92, 17, PALETTE.text, 'center');
    const rows = [
      ['Total untung 7 hari', formatRupiah(state.ledger.totalProfit)],
      ['Target legenda', formatRupiah(TARGET_PROFIT)],
      ['Pelanggan dilayani', String(state.ledger.totalServed)],
      ['Pelanggan yang pergi', String(state.ledger.totalLost)],
      ['Uang akhir', formatRupiah(state.money)],
      ['Untung terbaik', formatRupiah(Math.max(state.best, state.ledger.totalProfit))],
    ];
    rows.forEach(([label, value], i) => {
      const ry = y + 140 + i * 36;
      text(label, x + 44, ry, 18, PALETTE.text, 'left');
      text(value, x + w - 44, ry, 18, i === 0 ? (state.ledger.totalProfit >= 0 ? PALETTE.green : PALETTE.red) : PALETTE.text, 'right', '800');
    });
    text('Rincian per hari:', x + 44, y + 372, 15, PALETTE.muted, 'left', '700');
    const line = state.ledger.history.map((day) => `H${day.day}: ${day.profit >= 0 ? '+' : ''}${formatRupiah(day.profit)}`).join('  ·  ');
    text(line, x + 44, y + 398, 14, PALETTE.muted, 'left');
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) text('▶  TEKAN SPASI UNTUK MAIN LAGI', x + w / 2, y + h - 24, 18, PALETTE.button, 'center', '800');
    drawHud(state);
  }

  function finalVerdictText(state) {
    if (state.ledger.totalProfit >= TARGET_PROFIT) return 'Target tercapai — warung kopi legendaris!';
    if (state.ledger.totalProfit >= 200000) return 'Warung yang ramai — sedikit lagi menuju legenda.';
    if (state.ledger.totalProfit >= 0) return 'Warung bertahan — tapi belum jadi legenda.';
    return 'Warung merugi — coba lagi dengan strategi baru.';
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(state, time);
    else if (screen === SCREEN_REPORT) drawReport(state);
    else if (screen === SCREEN_FINAL) drawFinal(state);
    else drawPlay(state, time);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view: () => view };
}
