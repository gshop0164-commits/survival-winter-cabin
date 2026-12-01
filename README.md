# Pondok Musim Dingin — Survival di Hutan Bersalju

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/gshop0164-commits/survival-winter-cabin/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/gshop0164-commits/survival-winter-cabin/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Game survival 2D di hutan bersalju, dibuat untuk bounty make.fun
**best-survival-game-20261130-2200** ("Make the best survival game", $100).

Kamu seorang penyintas yang terdampar di hutan bersalju. Bertahanlah **5 hari**:
siang hari menebang kayu, mengumpulkan jamur dan batu, dan menangkap kelinci;
sebelum malam, bangun **api unggun**, **perangkap**, dan **pondok** — karena saat
gelap, **serigala** berburu dan **badai salju** membekukan.

## Cara bermain

| Kontrol | Aksi |
| --- | --- |
| WASD / panah | Bergerak |
| Klik | Jalan ke titik itu, atau berinteraksi dengan yang dekat |
| E (tahan) | Menebang pohon; E (tekan) memungut batu, mengambil tangkapan, menambah kayu ke api |
| 1 / 2 / 3 | Bangun api unggun (5 kayu) / perangkap (3 kayu) / pondok (10 kayu + 5 batu) |
| Q / F | Makan jamur / makan daging |
| P / Esc | Jeda |

Tiga meter menentukan hidupmu: **Sehat**, **Lapar**, dan **Hangat**. Lapar turun
terus; hangat turun cepat di malam hari dan saat badai salju, dan pulih di dekat
api unggun atau di dalam pondok. Kalau lapar atau hangat habis, kesehatanmu
terkuras. Serigala hanya berburu di malam hari dan takut pada cahaya api.

## Screenshot deterministik

Buka dengan query untuk melihat satu adegan yang sama setiap kali:

- `?shot=start&seed=1` — layar judul di atas hutan siang hari
- `?shot=play&seed=1` — menebang pohon di siang hari
- `?shot=build&seed=1` — pondok berdiri saat senja
- `?shot=end&seed=1` — game over di malam badai salju

## Menjalankan

Game ini file statis tanpa build step dan tanpa network request:

```sh
node serve.ts
# buka http://localhost:8080
```

`main.ts` menyerahkan gamenya: menyalin `game/` dan `screenshots/` ke `/output`
dan menulis `/output/dossier.json` dengan `buildDossier` dari
`vendor/makefun-game.ts`.

## Struktur kode

- `game/index.html` — halaman game, satu canvas
- `game/src/main.js` — loop utama dan state machine (judul / main / jeda / kalah / menang)
- `game/src/world.js` — hutan: pohon, batu, jamur, kelinci, serigala, siang/malam, badai salju
- `game/src/player.js` — penyintas: gerak, tiga meter, menebang, memungut, makan, membangun
- `game/src/render.js` — semua gambar: salju, pinus, pondok, api, hewan, malam, HUD
- `game/src/input.js` — keyboard dan mouse
- `game/src/audio.js` — suara asli yang disintesis dengan WebAudio (tanpa file audio)
- `game/src/config.js` — semua angka tuning dan palet warna
- `game/src/random.js` — PRNG berbiji (seeded) untuk hutan yang deterministik
- `game/src/shots.js` — adegan screenshot `?shot=...&seed=...`

Semua nama, gambar, dan suara dibuat sendiri untuk game ini.
