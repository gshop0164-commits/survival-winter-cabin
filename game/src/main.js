// Pondok Musim Dingin — the entry point. Boots the canvas, owns the game state
// machine (title / playing / paused / over / win), runs the fixed-step loop and
// wires input, sound and screenshots together.

import { BUILD, FIELD, STEP, WIN_DAY } from './config.js';
import { clamp } from './random.js';
import { playSound, unlockAudio } from './audio.js';
import { ACTION_BUILD_CABIN, ACTION_BUILD_FIRE, ACTION_BUILD_TRAP, ACTION_EAT_MEAT, ACTION_EAT_MUSHROOM, ACTION_INTERACT, ACTION_PAUSE, ACTION_START, createInput, takeActions } from './input.js';
import { createPlayer, eat, pressInteract, takeBite, updatePlayer } from './player.js';
import { drawScene } from './render.js';
import { readShotParams, stateForShot } from './shots.js';
import { createWorld, darknessAt, isNight, tryBuild, updateWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function newRun(seed) {
  const world = createWorld(seed);
  const player = createPlayer();
  return {
    mode: 'title',
    world,
    player,
    score: 0,
    stats: { gathered: 0, built: 0, caught: 0 },
    message: 'Selamat datang di hutan bersalju.',
    messageT: 4,
    deathCause: '',
    frozen: false,
    seed,
  };
}

let state = newRun(20261130);
let seedCounter = 20261130;

/** Show a toast message for a few seconds. */
function say(text, seconds = 3) {
  state.message = text;
  state.messageT = seconds;
}

/** Announce a state change for screen readers. */
function announce(text) {
  statusEl.textContent = text;
}

/** Score: days survived are worth the most, then gathering, building and catches. */
function recomputeScore() {
  state.score = (state.world.day - 1) * 100
    + state.stats.gathered * 5
    + state.stats.built * 25
    + state.stats.caught * 15;
}

/** Handle one world event (a sound, a message, or damage). */
function handleEvent(event) {
  switch (event.type) {
    case 'pickup':
      playSound('pickup');
      say('Jamur dipungut. +1 jamur. Tekan Q untuk makan.');
      state.stats.gathered += 1;
      break;
    case 'catch':
      playSound('catch');
      say('Kelinci tertangkap! +1 daging.');
      state.stats.caught += 1;
      break;
    case 'chopDone':
      playSound('chopDone');
      say(`Pohon tumbang! +${event.wood} kayu.`);
      state.stats.gathered += event.wood;
      break;
    case 'wolfBite':
      playSound('bite');
      takeBite(state.player, event.wolf);
      say('Serigala menggigitmu! Lari ke api unggun!');
      break;
    case 'wolfHowl':
      playSound('howl');
      say('Lolongan serigala... malam tiba.');
      break;
    case 'wolvesFlee':
      say('Fajar tiba — serigala pergi.');
      break;
    case 'blizzardStart':
      playSound('blizzard');
      say('BADAI SALJU! Cari kehangatan — api atau pondok!');
      break;
    case 'blizzardEnd':
      say('Badai reda.');
      break;
    case 'trapCaught':
      playSound('trap');
      say('Perangkapmu menangkap kelinci! Ambil dengan E.');
      break;
    case 'dawn':
      playSound('dawn');
      say(`Hari ${event.day} — fajar baru. ${event.day >= WIN_DAY ? 'Satu hari lagi!' : ''}`);
      break;
    default:
      break;
  }
  recomputeScore();
}

/** A mouse click: start on the title screen, otherwise interact or walk there. */
function onClick(x, y) {
  unlockAudio();
  if (state.mode === 'title' || state.mode === 'over' || state.mode === 'win') {
    startGame();
    return;
  }
  if (state.mode !== 'playing') return;
  const p = state.player;
  const w = state.world;
  const dist = Math.hypot(x - p.x, y - p.y);
  // A click on something close interacts with it; a click far away walks there.
  const nearTree = w.trees.some((t) => t.wood > 0 && Math.hypot(t.x - x, t.y - y) < 50);
  const nearRock = w.rocks.some((r) => r.stone > 0 && Math.hypot(r.x - x, r.y - y) < 46);
  const nearFire = w.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 50);
  const nearTrap = w.traps.some((t) => t.caught && Math.hypot(t.x - x, t.y - y) < 50);
  if (dist < 110 && (nearTree || nearRock || nearFire || nearTrap)) {
    const msg = pressInteract(p, w);
    if (msg) say(msg);
    else if (nearTree) say('Tahan E untuk menebang pohon.');
  } else {
    p.walkTarget = { x: clamp(x, 24, FIELD.width - 24), y: clamp(y, 108, FIELD.height - 40) };
  }
}

const input = createInput(canvas, onClick);

function startGame() {
  seedCounter += 1;
  state = newRun(seedCounter);
  state.mode = 'playing';
  playSound('fire');
  announce('Permainan dimulai. Bertahanlah lima hari.');
}

/** One fixed simulation step. */
function step(dt) {
  const actions = takeActions(input);

  if (state.mode === 'title' || state.mode === 'over' || state.mode === 'win') {
    if (actions & ACTION_START) startGame();
    return;
  }
  if (actions & ACTION_PAUSE) {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      announce('Jeda.');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      announce('Lanjut.');
    }
    return;
  }
  if (state.mode !== 'playing') return;

  if (actions & ACTION_INTERACT) {
    const msg = pressInteract(state.player, state.world);
    if (msg) say(msg);
  }
  if (actions & ACTION_EAT_MUSHROOM) {
    const msg = eat(state.player, 'mushroom');
    if (msg) { say(msg); playSound('eat'); }
  }
  if (actions & ACTION_EAT_MEAT) {
    const msg = eat(state.player, 'meat');
    if (msg) { say(msg); playSound('eat'); }
  }
  if (actions & ACTION_BUILD_FIRE) build('fire');
  if (actions & ACTION_BUILD_TRAP) build('trap');
  if (actions & ACTION_BUILD_CABIN) build('cabin');

  const events = [];
  updateWorld(state.world, dt, state.player, events);
  updatePlayer(state.player, state.world, dt, input, events);
  for (const event of events) handleEvent(event);
  recomputeScore();

  // Chopping swings make their own sound.
  if (state.player.chopping && Math.random() < dt * 2.2) playSound('chop');

  if (state.player.health <= 0) {
    state.mode = 'over';
    state.deathCause = deathCause();
    playSound('gameover');
    announce(`Permainan berakhir. ${state.deathCause}`);
    return;
  }
  if (state.world.day > WIN_DAY) {
    state.mode = 'win';
    playSound('win');
    announce('Kamu bertahan lima hari. Menang!');
  }
}

function build(kind) {
  const msg = tryBuild(state.world, state.player, kind);
  if (!msg) return;
  say(msg);
  if (msg.startsWith('Butuh') || msg.startsWith('Pondok sudah')) return;
  playSound('build');
  state.stats.built += 1;
  recomputeScore();
}

function deathCause() {
  const p = state.player;
  if (p.warmth <= 0 && p.hunger <= 0) return 'Lapar dan kedinginan di tengah hutan.';
  if (p.warmth <= 0) return 'Kamu membeku di tengah badai salju.';
  if (p.hunger <= 0) return 'Kamu kelaparan di hutan bersalju.';
  return 'Serigala mengalahkanmu di malam hari.';
}

/** The render loop: fixed steps, then one draw. */
let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 5) {
      step(STEP);
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 5) accumulator = 0;
  }
  state.messageT = state.frozen ? state.messageT : Math.max(0, state.messageT - elapsed);
  // Fit the 1280x800 field into the window, letterboxed.
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const ox = (canvas.width - FIELD.width * scale) / 2;
  const oy = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  drawScene(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}

// --- Screenshot mode: ?shot=start|play|build|night|end&seed=N ---
const { shot, seed } = readShotParams();
if (shot) {
  const shotState = stateForShot(shot, seed);
  if (shotState) {
    state = shotState;
    state.frozen = true;
    // One render pass now, so the first frame is already the shot.
    drawScene(ctx, state, 1.2);
  }
}

requestAnimationFrame(frame);
