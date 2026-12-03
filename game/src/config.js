// Every tuning number, price and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on screen size.
// Money is in rupiah (Rp). A run lasts 7 days; the target is a total profit of Rp 400.000.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One in-game day runs 06:00-22:00 (16 hours) in this many real seconds. */
export const DAY_SECONDS = 90;
export const DAY_START_MINUTES = 6 * 60;
export const DAY_END_MINUTES = 22 * 60;
export const DAYS_TOTAL = 7;
export const START_MONEY = 1200000;
export const TARGET_PROFIT = 400000;
export const RENT_PER_DAY = 30000;

/** Where the best total profit is kept between visits (this browser only). */
export const BEST_KEY = 'warung-kopi-tycoon.best-profit';

/** Building types. Each has a distinct silhouette, a product, a price and an upgrade path. */
export const BUILDINGS = {
  meja: {
    key: 'meja', name: 'Meja Kopi', product: 'Kopi Tubruk', hotkey: '1',
    cost: 150000, buildSeconds: 0,
    price: 8000, serveSeconds: 4, queueMax: 3,
    stock: 'kopi', stockPerServe: 1,
    upgradeCost: [90000, 160000], priceBonus: [4000, 8000], serveBonus: [1.2, 1.0],
    color: '#b4552d', roof: '#8c3b1d',
    blurb: 'Kopi panas, laris di pagi hari.',
  },
  gerobak: {
    key: 'gerobak', name: 'Gerobak Gorengan', product: 'Pisang Goreng', hotkey: '2',
    cost: 300000, buildSeconds: 0,
    price: 10000, serveSeconds: 5, queueMax: 3,
    stock: 'gula', stockPerServe: 1,
    upgradeCost: [180000, 300000], priceBonus: [5000, 10000], serveBonus: [1.4, 1.0],
    color: '#d98e2b', roof: '#a8660f',
    blurb: 'Camilan manis, selalu laris.',
  },
  kedai: {
    key: 'kedai', name: 'Kedai Es Kopi', product: 'Es Kopi Susu', hotkey: '3',
    cost: 600000, buildSeconds: 0,
    price: 18000, serveSeconds: 6, queueMax: 4,
    stock: 'susu', stockPerServe: 1,
    upgradeCost: [360000, 600000], priceBonus: [9000, 18000], serveBonus: [1.6, 1.4],
    color: '#2e7d6b', roof: '#1f5c4e',
    blurb: 'Es kopi premium, harga tinggi.',
  },
  panggung: {
    key: 'panggung', name: 'Panggung Akustik', product: null, hotkey: '4',
    cost: 1200000, buildSeconds: 0,
    price: 0, serveSeconds: 0, queueMax: 0,
    stock: null, stockPerServe: 0,
    upgradeCost: [700000, 1100000], priceBonus: [0, 0], serveBonus: [0, 0],
    color: '#7a4a8c', roof: '#5b3468',
    blurb: 'Musik live: semua makin ramai.',
    demandBoost: 0.45, demandBoostUpgraded: 0.35,
  },
};

/** The six buildable plots on the street, back row then front row. */
export const SLOTS = [
  { x: 120, y: 150, w: 300, h: 140 },
  { x: 490, y: 150, w: 300, h: 140 },
  { x: 860, y: 150, w: 300, h: 140 },
  { x: 120, y: 330, w: 300, h: 140 },
  { x: 490, y: 330, w: 300, h: 140 },
  { x: 860, y: 330, w: 300, h: 140 },
];

/** Stock you can buy from the supplier. One unit serves one customer. */
export const STOCK = {
  kopi: { name: 'Biji Kopi', unit: 'kopi', pack: 20, packCost: 60000 },
  gula: { name: 'Gula Aren', unit: 'gula', pack: 20, packCost: 20000 },
  susu: { name: 'Susu Segar', unit: 'susu', pack: 20, packCost: 40000 },
};

/** Staff for hire. A barista serves faster everywhere; a pelayan keeps queues patient. */
export const STAFF = {
  barista: { name: 'Barista', wagePerDay: 40000, serveBoost: 0.8, max: 2 },
  pelayan: { name: 'Pelayan', wagePerDay: 30000, patienceBoost: 6, max: 2 },
};

/** Demand by hour of day: the morning rush, the quiet noon, the busy afternoon. */
export const DEMAND_BY_HOUR = [
  [6, 1.5], [7, 1.7], [8, 1.6], [9, 1.2], [10, 0.8], [11, 0.7],
  [12, 0.6], [13, 0.7], [14, 0.9], [15, 1.2], [16, 1.4], [17, 1.5],
  [18, 1.3], [19, 1.1], [20, 0.9], [21, 0.6],
];

/** One event is drawn each morning; it shifts demand or costs for that day. */
export const DAY_EVENTS = [
  { key: 'festival', name: 'Festival Kopi!', desc: 'Pengunjung festival membanjiri jalan. Permintaan +60%.', demand: 0.6, cost: 0 },
  { key: 'hujan', name: 'Hujan Deras', desc: 'Hujan seharian. Kopi panas laris (+40%), gorengan sepi.', demand: 0.15, cost: 0, rain: true },
  { key: 'cerah', name: 'Langit Cerah', desc: 'Hari cerah, es kopi laris. Permintaan es +30%.', demand: 0.1, cost: 0 },
  { key: 'mahalkopi', name: 'Harga Kopi Naik', desc: 'Harga biji kopi naik. Stok kopi +50% lebih mahal hari ini.', demand: 0, cost: 0.5 },
  { key: 'libur', name: 'Hari Libur', desc: 'Sekolah libur, keluarga jalan-jalan. Permintaan +35%.', demand: 0.35, cost: 0 },
  { key: 'biasa', name: 'Hari Biasa', desc: 'Hari yang tenang di jalanan.', demand: 0, cost: 0 },
];

export const PALETTE = {
  backdrop: '#2b1d16',
  sky: '#f7ead7',
  skyTop: '#f2d9ae',
  street: '#8a6a4f',
  streetLine: '#6e5238',
  grass: '#7ba05b',
  plot: '#e8d3ae',
  plotEmpty: '#dcc391',
  hud: '#3a241a',
  hudText: '#ffe9c4',
  gold: '#e8a93d',
  coin: '#f2c94c',
  panel: '#fff6e3',
  panelEdge: '#c9a86a',
  text: '#3a241a',
  muted: '#8a6a4f',
  red: '#c0392b',
  green: '#2e7d32',
  button: '#b4552d',
  buttonText: '#fff6e3',
  buttonDisabled: '#a08b74',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function formatRupiah(value) {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(Math.round(value));
  return `${sign}Rp ${abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function formatClock(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
