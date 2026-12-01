// Everything the player sees, drawn on one canvas: the snowy forest, the cabin and
// campfire, the animals, the night and the blizzard, and the HUD with the three
// survival meters, the inventory and the build hints. The playfield is a fixed
// 1280x800 logical area scaled to the window.

import { BUILD, CABIN, FIELD, FIRE, PALETTE } from './config.js';
import { clamp, lerp } from './random.js';
import { darknessAt, isNight, timeLabel } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

/** Draw the whole frame for the current game state. `now` is seconds, for animation. */
export function drawScene(ctx, state, now) {
  const { world, player } = state;
  const dark = darknessAt(world.time);
  const W = FIELD.width;
  const H = FIELD.height;

  // --- Snow ground ---
  ctx.fillStyle = mixHex(PALETTE.snowDay, PALETTE.snowNight, dark);
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `rgba(255,255,255,${0.5 - dark * 0.3})`;
  for (const d of world.drifts) ellipse(ctx, d.x, d.y, d.rx, d.ry);
  ctx.fillStyle = `rgba(160,180,210,${0.25 - dark * 0.1})`;
  for (const d of world.drifts) ellipse(ctx, d.x + 8, d.y + 14, d.rx * 0.7, d.ry * 0.6);

  // --- Small ground things: mushrooms, rocks, traps ---
  for (const m of world.mushrooms) drawMushroom(ctx, m.x, m.y);
  for (const rock of world.rocks) drawRock(ctx, rock.x, rock.y, rock.size);
  for (const trap of world.traps) drawTrap(ctx, trap.x, trap.y, trap.caught, now);

  // --- Cabin ---
  if (world.cabin) drawCabin(ctx, world.cabin.x, world.cabin.y, dark, now);

  // --- Actors sorted by height on screen: trees, rabbits, wolves, player ---
  const actors = [];
  for (const tree of world.trees) actors.push({ y: tree.y, draw: () => drawPine(ctx, tree.x, tree.y, tree.size, tree.shake) });
  for (const rabbit of world.rabbits) actors.push({ y: rabbit.y, draw: () => drawRabbit(ctx, rabbit.x, rabbit.y, rabbit.hopPhase) });
  for (const wolf of world.wolves) actors.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf.x, wolf.y, player.x, player.y, now, dark) });
  actors.push({ y: player.y, draw: () => drawPlayer(ctx, player, now) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // --- Campfires: stones, logs, flame ---
  for (const fire of world.fires) drawFire(ctx, fire.x, fire.y, now);

  // --- Chopping progress above the tree ---
  if (player.chopping) {
    const t = player.chopping.tree;
    const w = 54;
    const x = t.x - w / 2;
    const y = t.y - 96 * t.size;
    ctx.fillStyle = 'rgba(10,16,30,0.7)';
    roundRect(ctx, x - 2, y - 2, w + 4, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#f39c12';
    roundRect(ctx, x, y, w * clamp(player.chopping.progress, 0, 1), 6, 3);
    ctx.fill();
  }

  // --- Snowfall ---
  ctx.fillStyle = `rgba(255,255,255,${0.85 - dark * 0.25})`;
  for (const flake of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Night darkness, with warm light cut back in around every fire ---
  if (dark > 0.03) {
    ctx.fillStyle = `rgba(8, 14, 38, ${dark * 0.62})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of world.fires) {
      const flicker = 1 + Math.sin(now * 9 + fire.x) * 0.07 + Math.sin(now * 23) * 0.04;
      const r = FIRE.lightRadius * flicker;
      const g = ctx.createRadialGradient(fire.x, fire.y - 8, 10, fire.x, fire.y - 8, r);
      g.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
      g.addColorStop(0.55, 'rgba(255, 140, 50, 0.22)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(fire.x - r, fire.y - 8 - r, r * 2, r * 2);
    }
    if (world.cabin) {
      const g = ctx.createRadialGradient(world.cabin.x, world.cabin.y, 8, world.cabin.x, world.cabin.y, 120);
      g.addColorStop(0, 'rgba(255, 200, 95, 0.28)');
      g.addColorStop(1, 'rgba(255, 200, 95, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(world.cabin.x - 120, world.cabin.y - 120, 240, 240);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // --- Blizzard white-out wash ---
  if (world.blizzard > 0.05) {
    ctx.fillStyle = `rgba(235, 242, 252, ${world.blizzard * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }

  // --- Hurt flash ---
  if (player.hurtT > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${player.hurtT * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }

  drawHud(ctx, state, now, dark);
  drawToast(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'over') drawGameOver(ctx, state);
  if (state.mode === 'win') drawWin(ctx, state);
}

// ---------- World pieces ----------

function drawPine(ctx, x, y, size, shake) {
  const s = size;
  const sway = shake > 0 ? Math.sin(shake * 40) * 3 * shake : 0;
  ctx.save();
  ctx.translate(x + sway, y);
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(-4 * s, -14 * s, 8 * s, 14 * s);
  const layers = [
    { w: 62, h: 34, y0: -14 },
    { w: 48, h: 32, y0: -38 },
    { w: 32, h: 30, y0: -60 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = PALETTE.pineMid;
    ctx.beginPath();
    ctx.moveTo(-layer.w / 2 * s, layer.y0 * s);
    ctx.lineTo(0, (layer.y0 - layer.h) * s);
    ctx.lineTo(layer.w / 2 * s, layer.y0 * s);
    ctx.closePath();
    ctx.fill();
    // Snow cap on the layer's tip.
    ctx.fillStyle = PALETTE.pineSnow;
    ctx.beginPath();
    ctx.moveTo(-layer.w / 5 * s, (layer.y0 - layer.h * 0.62) * s);
    ctx.lineTo(0, (layer.y0 - layer.h) * s);
    ctx.lineTo(layer.w / 5 * s, (layer.y0 - layer.h * 0.62) * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, x, y, size) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ellipse(ctx, x, y + 4, 20 * size, 6 * size);
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - 18 * size, y);
  ctx.lineTo(x - 8 * size, y - 16 * size);
  ctx.lineTo(x + 10 * size, y - 14 * size);
  ctx.lineTo(x + 18 * size, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockSnow;
  ctx.beginPath();
  ctx.moveTo(x - 8 * size, y - 16 * size);
  ctx.lineTo(x + 10 * size, y - 14 * size);
  ctx.lineTo(x + 4 * size, y - 8 * size);
  ctx.lineTo(x - 4 * size, y - 8 * size);
  ctx.closePath();
  ctx.fill();
}

function drawMushroom(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ellipse(ctx, x, y + 2, 9, 3);
  ctx.fillStyle = '#f5ead6';
  ctx.fillRect(x - 2, y - 6, 4, 8);
  ctx.fillStyle = PALETTE.mushroomCap;
  ctx.beginPath();
  ctx.arc(x, y - 6, 9, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - 4, y - 10, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 3, y - 12, 1.4, 0, Math.PI * 2); ctx.fill();
}

function drawTrap(ctx, x, y, caught, now) {
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 16, y - 10, 32, 20);
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 10); ctx.lineTo(x + 16, y + 10);
  ctx.moveTo(x + 16, y - 10); ctx.lineTo(x - 16, y + 10);
  ctx.stroke();
  if (caught) {
    // A caught rabbit's ears poke out of the trap.
    ctx.fillStyle = PALETTE.rabbitFur;
    ellipse(ctx, x - 5, y - 14, 3, 8);
    ellipse(ctx, x + 5, y - 14, 3, 8);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 24);
  } else {
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('perangkap', x, y + 26);
  }
}

function drawCabin(ctx, x, y, dark, now) {
  const w = CABIN.width;
  const h = CABIN.height;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, x, y + h / 2 + 4, w / 2 + 8, 10);
  // Walls.
  ctx.fillStyle = PALETTE.cabinWall;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y - h / 2 + (h / 5) * i);
    ctx.lineTo(x + w / 2, y - h / 2 + (h / 5) * i);
    ctx.stroke();
  }
  // Snow roof.
  ctx.fillStyle = PALETTE.cabinRoof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - h / 2);
  ctx.lineTo(x, y - h / 2 - 42);
  ctx.lineTo(x + w / 2 + 12, y - h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cabinSnow;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - h / 2);
  ctx.lineTo(x, y - h / 2 - 42);
  ctx.lineTo(x + w / 2 + 12, y - h / 2);
  ctx.lineTo(x + w / 2 + 12, y - h / 2 + 8);
  ctx.lineTo(x, y - h / 2 - 34);
  ctx.lineTo(x - w / 2 - 12, y - h / 2 + 8);
  ctx.closePath();
  ctx.fill();
  // Door and glowing window.
  ctx.fillStyle = '#3a2415';
  ctx.fillRect(x - 12, y + h / 2 - 34, 24, 34);
  ctx.fillStyle = dark > 0.4 ? PALETTE.windowGlow : '#ffe9a8';
  ctx.fillRect(x + 24, y - 12, 22, 20);
  ctx.strokeStyle = '#3a2415';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 24, y - 12, 22, 20);
  // Chimney smoke.
  ctx.fillStyle = `rgba(220,225,235,${0.5 - dark * 0.2})`;
  for (let i = 0; i < 3; i++) {
    const t = ((now * 0.25 + i / 3) % 1);
    ellipse(ctx, x + 34 + Math.sin(now + i * 2) * 6 - t * 10, y - h / 2 - 48 - t * 26, 5 + t * 6, 4 + t * 4);
  }
}

function drawFire(ctx, x, y, now) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ellipse(ctx, x, y + 6, 34, 9);
  // Stone ring.
  ctx.fillStyle = PALETTE.rock;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(a) * 26, y + Math.sin(a) * 12, 6, 5);
  }
  // Logs.
  ctx.strokeStyle = '#5a3d28';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 16, y + 2); ctx.lineTo(x + 16, y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 16, y - 4); ctx.lineTo(x + 16, y + 2); ctx.stroke();
  // Flame: three flickering layers.
  const f1 = 1 + Math.sin(now * 11) * 0.12 + Math.sin(now * 27) * 0.06;
  const f2 = 1 + Math.sin(now * 13 + 2) * 0.14;
  const flame = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x - w / 2.4, y - h * 0.7, x, y - h);
    ctx.quadraticCurveTo(x + w / 2.4, y - h * 0.7, x + w / 2, y);
    ctx.closePath();
    ctx.fill();
  };
  flame(30 * f1, 34 * f1, PALETTE.fireOuter);
  flame(20 * f2, 24 * f2, '#ff9d2e');
  flame(11, 14, PALETTE.fireInner);
  // Smoke.
  ctx.fillStyle = 'rgba(200,205,215,0.4)';
  for (let i = 0; i < 2; i++) {
    const t = ((now * 0.3 + i / 2) % 1);
    ellipse(ctx, x + Math.sin(now * 2 + i * 3) * 5 - t * 8, y - 34 - t * 30, 4 + t * 5, 3 + t * 4);
  }
}

function drawRabbit(ctx, x, y, hopPhase) {
  const hop = Math.abs(Math.sin(hopPhase)) * 7;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ellipse(ctx, x, y + 3, 12, 4);
  ctx.fillStyle = PALETTE.rabbitFur;
  ellipse(ctx, x, y - 6 - hop, 12, 9);
  ellipse(ctx, x + 9, y - 4 - hop, 7, 6);
  ellipse(ctx, x - 4, y - 16 - hop, 3, 8);
  ellipse(ctx, x + 2, y - 16 - hop, 3, 8);
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(x + 12, y - 7 - hop, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawWolf(ctx, x, y, px, py, now, dark) {
  const facingLeft = px < x;
  const s = facingLeft ? -1 : 1;
  const bob = Math.sin(now * 8 + x) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, x, y + 4, 22, 6);
  ctx.fillStyle = PALETTE.wolfFur;
  // Tail.
  ctx.beginPath();
  ctx.moveTo(x - s * 18, y - 4);
  ctx.lineTo(x - s * 32, y - 12 + bob);
  ctx.lineTo(x - s * 28, y - 2);
  ctx.closePath();
  ctx.fill();
  // Body and head.
  ellipse(ctx, x, y - 8 + bob * 0.4, 22, 11);
  ellipse(ctx, x + s * 20, y - 12 + bob * 0.4, 11, 9);
  // Ears.
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.moveTo(x + s * 14, y - 18 + bob * 0.4); ctx.lineTo(x + s * 16, y - 28 + bob * 0.4); ctx.lineTo(x + s * 21, y - 18 + bob * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + s * 22, y - 18 + bob * 0.4); ctx.lineTo(x + s * 25, y - 27 + bob * 0.4); ctx.lineTo(x + s * 28, y - 17 + bob * 0.4);
  ctx.closePath(); ctx.fill();
  // Snout and glowing eyes.
  ctx.fillStyle = PALETTE.wolfDark;
  ellipse(ctx, x + s * 30, y - 10 + bob * 0.4, 6, 4);
  ctx.fillStyle = dark > 0.3 ? '#ff5340' : '#c22';
  ctx.beginPath(); ctx.arc(x + s * 22, y - 14 + bob * 0.4, 2.2, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, player, now) {
  const x = player.x;
  const y = player.y;
  const bob = player.moving ? Math.sin(now * 12) * 2 : Math.sin(now * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ellipse(ctx, x, y + 12, 16, 5);
  // Body: red parka.
  ctx.fillStyle = PALETTE.playerParka;
  ellipse(ctx, x, y + bob * 0.3, 15, 16);
  // Backpack.
  ctx.fillStyle = '#6b4a2a';
  ellipse(ctx, x - player.dirX * 12, y - 2 + bob * 0.3, 7, 10);
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath(); ctx.arc(x, y - 14 + bob * 0.3, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(x + player.dirX * 4, y - 13 + bob * 0.3, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(x + player.dirX * 7, y - 15 + bob * 0.3, 1.4, 0, Math.PI * 2); ctx.fill();
  // Axe in hand while chopping.
  if (player.chopping) {
    const swing = Math.sin(now * 14) * 0.9;
    ctx.save();
    ctx.translate(x + 14, y - 4);
    ctx.rotate(-0.6 + swing);
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(10, -16); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ---------- HUD ----------

function drawBar(ctx, x, y, w, h, label, value, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);
  ctx.fillStyle = PALETTE.barTrack;
  roundRect(ctx, x + 62, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 62, y, Math.max(0, w * clamp(value, 0, 100) / 100), h, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(value)), x + 62 + w - 5, y + 11);
  ctx.textAlign = 'left';
}

function drawHud(ctx, state, now, dark) {
  const { world, player } = state;
  const W = FIELD.width;
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, W, 64);
  ctx.fillRect(0, FIELD.height - 58, W, 58);

  // Day + time of day + clock.
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Hari ${world.day}`, 18, 27);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '14px sans-serif';
  ctx.fillText(timeLabel(world.time), 18, 48);
  if (world.blizzard > 0.3) {
    ctx.fillStyle = '#bcd8ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('BADAI SALJU!', 18 + ctx.measureText(timeLabel(world.time)).width + 12, 48);
  }
  // Clock dial: a dot travels the arc from dawn (left) to dawn (right).
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(150, 30, 17, Math.PI, 0); ctx.stroke();
  const angle = Math.PI + world.time * Math.PI;
  const cx = 150 + Math.cos(angle) * 17;
  const cy = 30 + Math.sin(angle) * 17;
  ctx.fillStyle = isNight(world.time) ? '#dfe6ff' : '#ffd23e';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();

  // The three meters.
  drawBar(ctx, 220, 12, 190, 14, 'Sehat', player.health, PALETTE.barHealth);
  drawBar(ctx, 220, 32, 190, 14, 'Lapar', player.hunger, PALETTE.barHunger);
  drawBar(ctx, 500, 12, 190, 14, 'Hangat', player.warmth, PALETTE.barWarmth);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px sans-serif';
  ctx.fillText(world.cabin ? 'Pondok: berdiri' : 'Pondok: belum dibangun', 500, 46);

  // Score and survival tally.
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Skor ${state.score}`, W - 18, 27);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px sans-serif';
  ctx.fillText(`Kumpul ${state.stats.gathered}  •  Bangun ${state.stats.built}  •  Tangkap ${state.stats.caught}`, W - 18, 48);
  ctx.textAlign = 'left';

  // Bottom: inventory + build hints.
  const inv = [
    { label: 'Kayu', value: player.wood, color: '#a0714a' },
    { label: 'Batu', value: player.stone, color: '#8d97a5' },
    { label: 'Jamur', value: player.mushroom, color: '#d23b2e' },
    { label: 'Daging', value: player.meat, color: '#c98a5a' },
  ];
  let ix = 18;
  ctx.font = 'bold 13px sans-serif';
  for (const slot of inv) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, ix, FIELD.height - 46, 108, 34, 7);
    ctx.fill();
    ctx.fillStyle = slot.color;
    ellipse(ctx, ix + 16, FIELD.height - 29, 8, 8);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`${slot.label} ${slot.value}`, ix + 30, FIELD.height - 24);
    ix += 118;
  }
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px sans-serif';
  ctx.fillText('1 Api (5 kayu)   2 Perangkap (3 kayu)   3 Pondok (10 kayu + 5 batu)', 500, FIELD.height - 36);
  ctx.fillText('WASD gerak • E interaksi / tebang • Q jamur • F daging • P jeda • Klik: jalan / interaksi', 500, FIELD.height - 16);
}

/** A one-line hint about what E does right now, above the bottom bar. */
function drawToast(ctx, state) {
  if (!state.message || state.messageT <= 0) return;
  const alpha = clamp(state.messageT, 0, 1);
  ctx.fillStyle = `rgba(10, 16, 30, ${0.75 * alpha})`;
  const w = ctx.measureText(state.message).width + 36;
  roundRect(ctx, (FIELD.width - w) / 2, FIELD.height - 96, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = `rgba(244, 247, 255, ${alpha})`;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, FIELD.width / 2, FIELD.height - 76);
  ctx.textAlign = 'left';
}

// ---------- Overlays ----------

function dim(ctx) {
  ctx.fillStyle = 'rgba(8, 14, 30, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 16, 30, 0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawTitle(ctx, state) {
  dim(ctx);
  panel(ctx, 300, 150, 680, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('PONDOK MUSIM DINGIN', 640, 225);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px sans-serif';
  ctx.fillText('Survival di hutan bersalju — bertahanlah 5 hari', 640, 262);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '16px sans-serif';
  ctx.fillText('Tebang kayu, kumpulkan jamur, tangkap kelinci.', 640, 300);
  ctx.fillText('Bangun api unggun dan pondok sebelum malam tiba.', 640, 324);
  ctx.fillText('Serigala berburu saat gelap. Badai salju membekukan.', 640, 348);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('WASD / Panah — bergerak      E — tebang & interaksi', 640, 402);
  ctx.fillText('1 Api   2 Perangkap   3 Pondok      Q / F — makan', 640, 430);
  ctx.fillText('Klik — jalan ke titik itu atau berinteraksi', 640, 458);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Tekan ENTER atau klik untuk mulai', 640, 520);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '14px sans-serif';
  ctx.fillText(`Hari ${state.world.day} • ${timeLabel(state.world.time)} • Api menyala • Kelinci di hutan`, 640, 556);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  dim(ctx);
  panel(ctx, 440, 300, 400, 130);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('JEDA', 640, 350);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '16px sans-serif';
  ctx.fillText('Tekan P atau Esc untuk lanjut', 640, 388);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  dim(ctx);
  panel(ctx, 340, 210, 600, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('KAMU TIDAK SELAMAT', 640, 280);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '19px sans-serif';
  ctx.fillText(state.deathCause, 640, 322);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '17px sans-serif';
  ctx.fillText(`Bertahan ${state.world.day - 1} hari • Skor ${state.score}`, 640, 356);
  ctx.fillText(`Kayu ${state.stats.gathered} dikumpulkan • ${state.stats.built} bangunan • ${state.stats.caught} kelinci`, 640, 384);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Tekan ENTER untuk mencoba lagi', 640, 440);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '14px sans-serif';
  ctx.fillText('Pondok Musim Dingin — setiap run hutannya berbeda', 640, 480);
  ctx.textAlign = 'left';
}

function drawWin(ctx, state) {
  dim(ctx);
  panel(ctx, 340, 210, 600, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('KAMU BERTAHAN!', 640, 280);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '19px sans-serif';
  ctx.fillText('Lima hari di hutan bersalju — pondokmu berdiri,', 640, 322);
  ctx.fillText('apimu menyala, dan musim dingin kalah.', 640, 348);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '17px sans-serif';
  ctx.fillText(`Skor akhir ${state.score} • ${state.stats.gathered} kayu • ${state.stats.built} bangunan`, 640, 384);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Tekan ENTER untuk bermain lagi', 640, 440);
  ctx.textAlign = 'left';
}
