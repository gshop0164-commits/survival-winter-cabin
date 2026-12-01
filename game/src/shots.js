// Deterministic screenshot setups: ?shot=start|play|build|night|end&seed=N arranges one
// fixed scene and freezes the clock, so a screenshot always shows the same game.
// Every shot still runs the real game code — same world, same renderer, same HUD.

import { createPlayer } from './player.js';
import { createWorld } from './world.js';

function baseState(seed) {
  const world = createWorld(seed);
  const player = createPlayer();
  return {
    mode: 'playing',
    world,
    player,
    score: 0,
    stats: { gathered: 0, built: 0, caught: 0 },
    message: null,
    messageT: 0,
    deathCause: '',
    frozen: true,
  };
}

function giveSupplies(state, wood, stone, mushroom, meat) {
  state.player.wood = wood;
  state.player.stone = stone;
  state.player.mushroom = mushroom;
  state.player.meat = meat;
}

function lightFire(state, x, y) {
  state.world.fires.push({ x, y, fuel: 90 });
}

/** Build the state for one screenshot. Returns null for an unknown shot name. */
export function stateForShot(shot, seed) {
  const s = baseState(seed);
  const w = s.world;
  const p = s.player;

  if (shot === 'start') {
    // Title screen over a busy midday scene: fire lit, rabbit and mushroom nearby,
    // a wolf watching from the treeline — the whole game at a glance.
    s.mode = 'title';
    w.time = 0.3;
    // The title panel covers the middle, so the scene's best bits sit at the
    // edges: the survivor and his fire bottom-right, a rabbit and a mushroom
    // bottom-left, a wolf watching from the treeline top-right.
    p.x = 1060; p.y = 660;
    giveSupplies(s, 8, 4, 3, 1);
    lightFire(s, 1140, 690);
    w.mushrooms.push({ x: 240, y: 620 });
    w.rabbits[0].x = 180; w.rabbits[0].y = 680;
    w.rabbits[1].x = 1120; w.rabbits[1].y = 220;
    w.wolves.push({ x: 1150, y: 300, biteCd: 0, state: 'stalk' });
    s.stats.gathered = 12; s.stats.built = 1; s.stats.caught = 1;
    s.score = 145;
    return s;
  }

  if (shot === 'play') {
    // Mid-chop in bright daylight: the axe is mid-swing, the progress bar is half
    // full, the fire is lit behind and the inventory already holds wood and food.
    w.time = 0.32;
    p.x = 560; p.y = 430;
    giveSupplies(s, 6, 3, 2, 1);
    lightFire(s, 700, 540);
    const tree = w.trees.find((t) => Math.hypot(t.x - 600, t.y - 420) < 200) ?? w.trees[0];
    p.x = tree.x - 72;
    p.y = tree.y + 12;
    p.chopping = { tree, progress: 0.6 };
    tree.shake = 0.2;
    w.rabbits[0].x = 820; w.rabbits[0].y = 470;
    w.mushrooms.push({ x: 500, y: 560 });
    s.message = 'Tahan E untuk menebang pohon.';
    s.messageT = 1;
    s.stats.gathered = 9; s.stats.built = 1; s.stats.caught = 0;
    s.score = 95;
    return s;
  }

  if (shot === 'build') {
    // Dusk, the cabin stands, a trap waits nearby and the fire is lit: the
    // settlement the player built, just before the first dangerous night.
    w.time = 0.55;
    p.x = 640; p.y = 520;
    giveSupplies(s, 4, 2, 4, 2);
    w.cabin = { x: 560, y: 400 };
    lightFire(s, 700, 520);
    w.traps.push({ x: 820, y: 560, caught: true });
    w.rabbits[0].x = 900; w.rabbits[0].y = 430;
    s.message = 'Pondok berdiri! Berlindunglah di dalamnya saat malam.';
    s.messageT = 1;
    s.stats.gathered = 21; s.stats.built = 3; s.stats.caught = 1;
    s.score = 310;
    return s;
  }

  if (shot === 'night') {
    // Deep night in a blizzard: a wolf closes in while the player shelters by the
    // fire, warmth dropping, health low — the threat the whole game builds toward.
    w.time = 0.78;
    w.day = 3;
    w.blizzard = 0.75;
    p.x = 660; p.y = 500;
    p.health = 62;
    p.hunger = 41;
    p.warmth = 34;
    giveSupplies(s, 3, 1, 1, 0);
    lightFire(s, 700, 540);
    w.wolves.push({ x: 880, y: 480, biteCd: 0, state: 'stalk' });
    w.wolves.push({ x: 1090, y: 620, biteCd: 0, state: 'stalk' });
    w.cabin = { x: 520, y: 380 };
    s.message = 'Serigala mendekat! Tetap di dekat api!';
    s.messageT = 1;
    s.stats.gathered = 34; s.stats.built = 2; s.stats.caught = 2;
    s.score = 480;
    return s;
  }

  if (shot === 'end') {
    // The run is over on a blizzard night, a wolf beside the fallen player: the
    // game-over panel over the scene that ended it.
    s.mode = 'over';
    w.time = 0.82;
    w.day = 4;
    w.blizzard = 0.8;
    // The game-over panel covers the middle: the survivor's last camp — player
    // and wolf — sits visible at the bottom-right, the fire glow below the panel.
    p.x = 980; p.y = 680;
    p.health = 0;
    p.hunger = 0;
    p.warmth = 0;
    giveSupplies(s, 2, 0, 0, 0);
    lightFire(s, 720, 560);
    w.wolves.push({ x: 1150, y: 620, biteCd: 0, state: 'stalk' });
    w.cabin = { x: 500, y: 380 };
    s.deathCause = 'Kamu membeku di tengah badai salju malam ke-3.';
    s.stats.gathered = 41; s.stats.built = 3; s.stats.caught = 3;
    s.score = 560;
    return s;
  }

  return null;
}

/** Read ?shot= and ?seed= from the page URL. */
export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') ?? '1') || 1;
  return { shot, seed };
}
