// The survivor: where he stands, what he carries, and the three meters — health,
// hunger, warmth — that decide whether he sees another dawn.

import { FIELD, FOOD, NEEDS, PLAYER } from './config.js';
import { clamp } from './random.js';
import { isNight, warmthSourceAt } from './world.js';

export function createPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 40,
    dirX: 0,
    dirY: 1,
    moving: false,
    health: 100,
    hunger: 82,
    warmth: 88,
    wood: 0,
    stone: 0,
    mushroom: 0,
    meat: 0,
    /** The tree being chopped, with progress 0..1, or null. */
    chopping: null,
    /** Seconds left of the hurt flash after a wolf bite. */
    hurtT: 0,
    /** Walk target set by a mouse click, or null. */
    walkTarget: null,
  };
}

/** Move, drain and regen the meters, and pick up what is walked over. */
export function updatePlayer(player, world, dt, input, events) {
  const left = input.left ? -1 : 0;
  const right = input.right ? 1 : 0;
  const up = input.up ? -1 : 0;
  const down = input.down ? 1 : 0;
  let mx = left + right;
  let my = up + down;

  if (player.walkTarget) {
    const dx = player.walkTarget.x - player.x;
    const dy = player.walkTarget.y - player.y;
    if (Math.hypot(dx, dy) < 10) player.walkTarget = null;
    else {
      mx = dx / Math.hypot(dx, dy);
      my = dy / Math.hypot(dx, dy);
    }
  }
  if (mx !== 0 || my !== 0) {
    player.moving = true;
    const len = Math.hypot(mx, my);
    player.dirX = mx / len;
    player.dirY = my / len;
    player.x = clamp(player.x + (mx / len) * PLAYER.speed * dt, 24, FIELD.width - 24);
    player.y = clamp(player.y + (my / len) * PLAYER.speed * dt, 108, FIELD.height - 40);
    // Arrow keys cancel a mouse walk target; the mouse target only steers on its own.
    if (left + right !== 0 || up + down !== 0) player.walkTarget = null;
  } else {
    player.moving = false;
  }

  // The three meters.
  const night = isNight(world.time);
  player.hunger = clamp(player.hunger - NEEDS.hungerDrain * dt, 0, 100);
  const heat = warmthSourceAt(world, player.x, player.y);
  if (heat === 'fire') player.warmth = clamp(player.warmth + NEEDS.warmthRegenFire * dt, 0, 100);
  else if (heat === 'cabin') player.warmth = clamp(player.warmth + NEEDS.warmthRegenCabin * dt, 0, 100);
  else {
    const drain = world.blizzard > 0.3
      ? NEEDS.warmthDrainBlizzard
      : night ? NEEDS.warmthDrainNight : NEEDS.warmthDrainDay;
    player.warmth = clamp(player.warmth - drain * dt, 0, 100);
  }
  if (player.hunger > 30 && player.warmth > 30) {
    player.health = clamp(player.health + NEEDS.healthRegen * dt, 0, 100);
  }
  if (player.hunger <= 0) player.health -= NEEDS.healthDrainStarving * dt;
  if (player.warmth <= 0) player.health -= NEEDS.healthDrainFreezing * dt;
  player.hurtT = Math.max(0, player.hurtT - dt);

  // Walk over a mushroom to pick it.
  for (const shroom of world.mushrooms) {
    if (Math.hypot(shroom.x - player.x, shroom.y - player.y) < PLAYER.gatherRange) {
      world.mushrooms = world.mushrooms.filter((m) => m !== shroom);
      player.mushroom += 1;
      events.push({ type: 'pickup', item: 'mushroom' });
      break;
    }
  }
  // Walk into a rabbit to catch it.
  for (const rabbit of world.rabbits) {
    if (Math.hypot(rabbit.x - player.x, rabbit.y - player.y) < 30) {
      world.rabbits = world.rabbits.filter((r) => r !== rabbit);
      player.meat += 1;
      events.push({ type: 'catch', item: 'rabbit' });
      break;
    }
  }

  // Chopping: hold E (or a click) near a tree and the axe swings until it falls.
  if (input.interactHeld) {
    const tree = nearestTree(world, player);
    if (tree) {
      if (!player.chopping || player.chopping.tree !== tree) {
        player.chopping = { tree, progress: 0 };
      }
      player.chopping.progress += dt / 1.4;
      tree.shake = 0.25;
      if (player.chopping.progress >= 1) {
        const wood = tree.wood;
        world.trees = world.trees.filter((t) => t !== tree);
        player.wood += wood;
        player.chopping = null;
        events.push({ type: 'chopDone', wood });
      }
    } else {
      player.chopping = null;
    }
  } else {
    player.chopping = null;
  }
  for (const tree of world.trees) tree.shake = Math.max(0, tree.shake - dt);
}

/** The closest tree with wood still on it, inside chopping range, or null. */
export function nearestTree(world, player) {
  let best = null;
  let bestDist = PLAYER.chopRange;
  for (const tree of world.trees) {
    if (tree.wood <= 0) continue;
    const d = Math.hypot(tree.x - player.x, tree.y - player.y);
    if (d < bestDist) { best = tree; bestDist = d; }
  }
  return best;
}

/** The closest rock with stone, inside interact range, or null. */
export function nearestRock(world, player) {
  let best = null;
  let bestDist = PLAYER.interactRange;
  for (const rock of world.rocks) {
    if (rock.stone <= 0) continue;
    const d = Math.hypot(rock.x - player.x, rock.y - player.y);
    if (d < bestDist) { best = rock; bestDist = d; }
  }
  return best;
}

/** The closest lit fire, inside interact range, or null. */
export function nearestFire(world, player) {
  let best = null;
  let bestDist = PLAYER.interactRange;
  for (const fire of world.fires) {
    const d = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (d < bestDist) { best = fire; bestDist = d; }
  }
  return best;
}

/** The closest trap with a catch, inside interact range, or null. */
export function nearestFullTrap(world, player) {
  let best = null;
  let bestDist = PLAYER.interactRange;
  for (const trap of world.traps) {
    if (!trap.caught) continue;
    const d = Math.hypot(trap.x - player.x, trap.y - player.y);
    if (d < bestDist) { best = trap; bestDist = d; }
  }
  return best;
}

/**
 * One press of E: the smart interact. Priority: collect a trap catch, mine a rock,
 * refuel a fire, then chop (chopping is held, not pressed). Returns a message.
 */
export function pressInteract(player, world) {
  const trap = nearestFullTrap(world, player);
  if (trap) {
    trap.caught = false;
    player.meat += 1;
    return 'Kelinci dari perangkap! +1 daging.';
  }
  const rock = nearestRock(world, player);
  if (rock) {
    rock.stone -= 1;
    player.stone += 1;
    if (rock.stone <= 0) world.rocks = world.rocks.filter((r) => r !== rock);
    return 'Batu dipungut. +1 batu.';
  }
  const fire = nearestFire(world, player);
  if (fire) {
    if (player.wood <= 0) return 'Butuh kayu untuk menambah bahan bakar api.';
    player.wood -= 1;
    fire.fuel += 30;
    return 'Kayu ditambah ke api. Apinya makin besar.';
  }
  if (nearestTree(world, player)) return 'Tahan E untuk menebang pohon.';
  return null;
}

/** Eat a mushroom (Q) or cooked meat (F). Returns a message or null. */
export function eat(player, kind) {
  if (kind === 'mushroom') {
    if (player.mushroom <= 0) return 'Tidak ada jamur di tas.';
    player.mushroom -= 1;
    player.hunger = clamp(player.hunger + FOOD.mushroomHunger, 0, 100);
    player.warmth = clamp(player.warmth + FOOD.mushroomWarmth, 0, 100);
    return 'Jamur dimakan. +18 lapar.';
  }
  if (player.meat <= 0) return 'Tidak ada daging di tas.';
  player.meat -= 1;
  player.hunger = clamp(player.hunger + FOOD.meatHunger, 0, 100);
  player.warmth = clamp(player.warmth + FOOD.meatWarmth, 0, 100);
  return 'Daging dimakan. +38 lapar.';
}

/** A wolf bite: damage, a knockback and a red flash. */
export function takeBite(player, wolf) {
  player.health -= 12;
  player.hurtT = 0.6;
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  player.x = clamp(player.x + (dx / dist) * 46, 24, FIELD.width - 24);
  player.y = clamp(player.y + (dy / dist) * 46, 108, FIELD.height - 40);
}
