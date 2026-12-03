[![make.fun](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/ameifs1990-code/warung-kopi-tycoon/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/ameifs1990-code/warung-kopi-tycoon/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)

# Warung Kopi Tycoon

Game tycoon original untuk bounty make.fun **best-tycoon-game** — kelola warung kopi Indonesia selama 7 hari dan raih untung total **Rp 400.000**.

## Cara main

Buka `game/index.html` di desktop Chrome (atau jalankan `node serve.ts` lalu buka http://localhost:8080). Semua file statis, tanpa build step, tanpa request network.

- Klik petak kosong, lalu bangun dengan tombol **1–4** atau klik kartu bangunan:
  1. Meja Kopi — Rp 150.000
  2. Gerobak Gorengan — Rp 300.000
  3. Kedai Es Kopi — Rp 600.000
  4. Panggung Akustik — Rp 1.200.000 (menaikkan demand semua warung)
- **U** upgrade bangunan (maks Lv. 3) · **B** beli stok (kopi/gula/susu) · **+**/**-** atur harga secangkir
- **H**/**J** rekrut barista/pelayan · **L** buku kas · **N** akhiri hari · **P** jeda · **M** mute

Pelanggan berjalan masuk, antre, dilayani, lalu koin terbang ke kasir dan buku kas ter-update. Tiap pagi ada event acak (Festival Kopi, Hujan Deras, Harga Kopi Naik, Hari Libur, …) dan cuaca yang mengubah demand; sewa Rp 30.000/hari dan gaji dipotong tiap pagi. Stok habis atau antrean penuh membuat pelanggan pergi.

## Struktur

- `game/` — game statis (HTML + modul ES di `game/src/`, satu tugas per file)
- `screenshots/` — 4 tangkapan layar render asli game (title, plot, customer, profit)
- `main.ts` — hand-in program (Node 22, stdlib saja): menyalin `game/` + `screenshots/` ke `/output` dan menulis `/output/dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — server lokal untuk mencoba game
- `shots.json` — daftar screenshot
- `LICENSE` — MIT

## Lisensi

MIT — lihat `LICENSE`.
