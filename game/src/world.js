// The winter forest: everything that grows, wanders or hunts in it, and how the day,
// the night and the blizzard move over it. The world is top-down on a 1280x800 field
// with a HUD strip at the top and bottom drawn over it.

import { BUILD, CABIN, DAY_FRACTION, DAY_SECONDS, FIELD, FIRE, WOLF } from './config.js';
import { clamp, createRng, lerp, pick, range, rangeInt, smoothstep } from './random.js';

export function createWorld(seed) {
  const rng = createRng(seed);
  const world = {
    seed,
    rng,
    day: 1,
    /** Fraction of the current day, 0 = dawn, DAY_FRACTION = dusk, 1 = next dawn. */
    time: 0.22,
    blizzard: 0,
    blizzardTimer: range(rng, 40, 90),
    trees: [],
    rocks: [],
    mushrooms: [],
    rabbits: [],
    wolves: [],
    fires: [],
    traps: [],
    cabin: null,
    snowflakes: [],
    drifts: [],
  };
  // Snow drifts: soft white ellipses that give the ground texture.
  for (let i = 0; i < 46; i++) {
    world.drifts.push({
      x: range(rng, 0, FIELD.width),
      y: range(rng, 90, FIELD.height - 70),
      rx: range(rng, 26, 90),
      ry: range(rng, 10, 26),
    });
  }
  // Pine forest, kept out of the middle clearing where the player starts.
  for (let i = 0; i < 34; i++) {
    const x = range(rng, 30, FIELD.width - 30);
    const y = range(rng, 110, FIELD.height - 90);
    if (Math.hypot(x - FIELD.width / 2, y - FIELD.height / 2) < 150) continue;
    world.trees.push({ x, y, size: range(rng, 0.8, 1.35), wood: 3, shake: 0 });
  }
  for (let i = 0; i < 9; i++) {
    world.rocks.push({
      x: range(rng, 40, FIELD.width - 40),
      y: range(rng, 120, FIELD.height - 100),
      size: range(rng, 0.8, 1.4),
      stone: 2,
    });
  }
  for (let i = 0; i < 10; i++) spawnMushroom(world);
  for (let i = 0; i < 4; i++) spawnRabbit(world);
  for (let i = 0; i < 130; i++) {
    world.snowflakes.push({
      x: range(rng, 0, FIELD.width),
      y: range(rng, 0, FIELD.height),
      size: range(rng, 1, 3.2),
      speed: range(rng, 24, 70),
      sway: range(rng, 0, Math.PI * 2),
    });
  }
  return world;
}

/** A mushroom pops up at a random forest spot. */
export function spawnMushroom(world) {
  world.mushrooms.push({
    x: range(world.rng, 50, FIELD.width - 50),
    y: range(world.rng, 130, FIELD.height - 110),
  });
}

/** A rabbit hops in from a forest edge. */
export function spawnRabbit(world) {
  const edge = pick(world.rng, ['left', 'right', 'top', 'bottom']);
  let x = FIELD.width / 2;
  let y = FIELD.height / 2;
  if (edge === 'left') { x = 40; y = range(world.rng, 150, FIELD.height - 120); }
  if (edge === 'right') { x = FIELD.width - 40; y = range(world.rng, 150, FIELD.height - 120); }
  if (edge === 'top') { x = range(world.rng, 60, FIELD.width - 60); y = 140; }
  if (edge === 'bottom') { x = range(world.rng, 60, FIELD.width - 60); y = FIELD.height - 90; }
  world.rabbits.push({ x, y, tx: x, ty: y, hopT: 0, pauseT: range(world.rng, 0, 1), hopPhase: world.rng() * Math.PI * 2 });
}

/** 0 = full daylight, 1 = deepest night, from the time of day. */
export function darknessAt(time) {
  if (time < DAY_FRACTION) {
    // Dawn brightens fast, dusk darkens fast; midday is clear.
    return 1 - smoothstep(0.0, 0.12, time) * (1 - smoothstep(0.46, DAY_FRACTION, time));
  }
  return 0.72 + 0.18 * Math.sin(((time - DAY_FRACTION) / (1 - DAY_FRACTION)) * Math.PI);
}

export function isNight(time) {
  return time >= DAY_FRACTION;
}

/** Advance the clock, the blizzard, the rabbits, the wolves and the snowfall. */
export function updateWorld(world, dt, player, events) {
  world.time += dt / DAY_SECONDS;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
    dawnRegrowth(world);
    events.push({ type: 'dawn', day: world.day });
  }

  // Blizzard: builds up, howls for a while, then dies down.
  world.blizzardTimer -= dt;
  if (world.blizzardTimer <= 0) {
    if (world.blizzard === 0) {
      world.blizzard = 0.01; // starting
      world.blizzardTimer = range(world.rng, 18, 30);
      events.push({ type: 'blizzardStart' });
    } else {
      world.blizzard = 0;
      world.blizzardTimer = range(world.rng, 55, 110);
      events.push({ type: 'blizzardEnd' });
    }
  }
  if (world.blizzard > 0 && world.blizzard < 1) {
    world.blizzard = clamp(world.blizzard + dt / 6, 0, 1);
  }

  // Campfires burn down; a spent fire leaves cold stones.
  for (const fire of world.fires) fire.fuel -= dt;
  world.fires = world.fires.filter((f) => f.fuel > 0);

  // Rabbits hop toward a wandering target, then pause and pick a new one.
  for (const rabbit of world.rabbits) {
    rabbit.hopPhase += dt * 9;
    if (rabbit.pauseT > 0) {
      rabbit.pauseT -= dt;
      continue;
    }
    const dx = rabbit.tx - rabbit.x;
    const dy = rabbit.ty - rabbit.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      rabbit.pauseT = range(world.rng, 0.5, 2.2);
      rabbit.tx = clamp(rabbit.x + range(world.rng, -180, 180), 40, FIELD.width - 40);
      rabbit.ty = clamp(rabbit.y + range(world.rng, -140, 140), 130, FIELD.height - 90);
    } else {
      const hop = Math.abs(Math.sin(rabbit.hopPhase)) * 46 * dt;
      rabbit.x += (dx / dist) * hop;
      rabbit.y += (dy / dist) * hop;
    }
  }

  // Wolves only hunt at night. They keep away from campfire light, circle the player
  // when he is warm and safe, and bite when he is out in the cold and dark.
  const night = isNight(world.time);
  if (night) {
    const want = Math.min(1 + Math.floor(world.day / 2), 3);
    if (world.wolves.length < want && world.rng() < dt * 0.25) {
      const angle = world.rng() * Math.PI * 2;
      world.wolves.push({
        x: clamp(player.x + Math.cos(angle) * 620, 30, FIELD.width - 30),
        y: clamp(player.y + Math.sin(angle) * 420, 120, FIELD.height - 60),
        biteCd: 0,
        state: 'stalk',
      });
      events.push({ type: 'wolfHowl' });
    }
  } else if (world.wolves.length > 0) {
    world.wolves = [];
    events.push({ type: 'wolvesFlee' });
  }
  for (const wolf of world.wolves) {
    wolf.biteCd = Math.max(0, wolf.biteCd - dt);
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nearFire = world.fires.some((f) => Math.hypot(f.x - wolf.x, f.y - wolf.y) < WOLF.fireKeepAway);
    if (nearFire && dist > 120) {
      // Circle the firelight, waiting for the player to step out.
      const orbit = Math.atan2(dy, dx) + Math.PI / 2;
      wolf.x += Math.cos(orbit) * WOLF.speed * 0.55 * dt;
      wolf.y += Math.sin(orbit) * WOLF.speed * 0.55 * dt;
    } else if (dist > 34) {
      wolf.x += (dx / dist) * WOLF.speed * dt;
      wolf.y += (dy / dist) * WOLF.speed * dt;
    } else if (wolf.biteCd <= 0) {
      wolf.biteCd = WOLF.biteCooldown;
      events.push({ type: 'wolfBite', wolf });
    }
  }

  // A set trap snaps when a rabbit hops close; the catch waits to be collected.
  for (const trap of world.traps) {
    if (trap.caught) continue;
    for (const rabbit of world.rabbits) {
      if (Math.hypot(rabbit.x - trap.x, rabbit.y - trap.y) < 42) {
        trap.caught = true;
        world.rabbits = world.rabbits.filter((r) => r !== rabbit);
        events.push({ type: 'trapCaught', trap });
        break;
      }
    }
  }

  // Snowfall drifts down, blown sideways harder in a blizzard.
  const wind = world.blizzard * 160;
  for (const flake of world.snowflakes) {
    flake.sway += dt * 2;
    flake.y += flake.speed * (1 + world.blizzard * 1.6) * dt;
    flake.x += (Math.sin(flake.sway) * 14 + wind) * dt;
    if (flake.y > FIELD.height) { flake.y = -4; flake.x = world.rng() * FIELD.width; }
    if (flake.x > FIELD.width + 10) flake.x = -10;
    if (flake.x < -10) flake.x = FIELD.width + 10;
  }
}

/** Each dawn the forest regrows a little: new trees, stones and mushrooms. */
function dawnRegrowth(world) {
  for (let i = 0; i < 4; i++) {
    world.trees.push({
      x: range(world.rng, 30, FIELD.width - 30),
      y: range(world.rng, 110, FIELD.height - 90),
      size: range(world.rng, 0.8, 1.2),
      wood: 3,
      shake: 0,
    });
  }
  for (let i = 0; i < 2; i++) {
    world.rocks.push({
      x: range(world.rng, 40, FIELD.width - 40),
      y: range(world.rng, 120, FIELD.height - 100),
      size: range(world.rng, 0.8, 1.3),
      stone: 2,
    });
  }
  for (let i = 0; i < 3; i++) spawnMushroom(world);
  if (world.rabbits.length < 5) spawnRabbit(world);
}

/** Warmth from the nearest fire or the cabin, 0 when out in the cold. */
export function warmthSourceAt(world, x, y) {
  for (const fire of world.fires) {
    if (Math.hypot(fire.x - x, fire.y - y) < FIRE.warmRadius) return 'fire';
  }
  if (world.cabin && Math.hypot(world.cabin.x - x, world.cabin.y - y) < CABIN.warmRadius) return 'cabin';
  return null;
}

/** Build something at the player's feet, if he can afford it. Returns a message or null. */
export function tryBuild(world, player, kind) {
  const cost = BUILD[kind];
  if (!cost) return null;
  if (kind === 'cabin' && world.cabin) return 'Pondok sudah berdiri.';
  if (player.wood < (cost.wood ?? 0) || player.stone < (cost.stone ?? 0)) {
    return `Butuh ${cost.wood ?? 0} kayu${cost.stone ? ` dan ${cost.stone} batu` : ''} untuk ${cost.label}.`;
  }
  player.wood -= cost.wood ?? 0;
  player.stone -= cost.stone ?? 0;
  if (kind === 'fire') {
    world.fires.push({ x: player.x + 44, y: player.y + 30, fuel: FIRE.fuelSeconds });
    return 'Api unggun menyala — hangat dan terang.';
  }
  if (kind === 'trap') {
    world.traps.push({ x: player.x + 40, y: player.y + 26, caught: false });
    return 'Perangkap dipasang. Kelinci akan masuk sendiri.';
  }
  world.cabin = { x: player.x + 90, y: player.y - 40 };
  return 'Pondok berdiri! Berlindunglah di dalamnya saat malam.';
}

/** How far the sun or moon has travelled across the HUD clock (0..1). */
export function clockFraction(time) {
  return time;
}

/** A short label for the time of day, shown in the HUD. */
export function timeLabel(time) {
  if (time < 0.08) return 'Fajar';
  if (time < 0.28) return 'Pagi';
  if (time < 0.46) return 'Siang';
  if (time < DAY_FRACTION) return 'Senja';
  if (time < 0.8) return 'Malam';
  return 'Tengah Malam';
}
