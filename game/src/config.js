// Every tuning number and colour in one place. The playfield is a fixed 1280x800 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn) lasts this many seconds of play. */
export const DAY_SECONDS = 150;

/** Fraction of the day that is daylight: time in [0, DAY_FRACTION) is day, the rest night. */
export const DAY_FRACTION = 0.6;

/** Survive this many days to win the run. */
export const WIN_DAY = 5;

export const PLAYER = {
  radius: 16,
  speed: 210,
  chopRange: 78,
  interactRange: 84,
  gatherRange: 30,
};

/** Costs, in resources, of everything the player can build. */
export const BUILD = {
  fire: { wood: 5, label: 'Api Unggun' },
  trap: { wood: 3, label: 'Perangkap' },
  cabin: { wood: 10, stone: 5, label: 'Pondok' },
};

export const FIRE = {
  lightRadius: 190,
  warmRadius: 170,
  fuelSeconds: 90,
  refuelSeconds: 30,
};

export const CABIN = { warmRadius: 130, width: 120, height: 88 };

export const WOLF = {
  radius: 15,
  speed: 150,
  biteDamage: 12,
  biteCooldown: 1.6,
  fireKeepAway: 175,
};

export const RABBIT = { radius: 11, catchRange: 30 };

/** Per-second drains and regens for the three survival meters. */
export const NEEDS = {
  hungerDrain: 0.55,
  warmthDrainDay: 0.35,
  warmthDrainNight: 1.5,
  warmthDrainBlizzard: 2.6,
  warmthRegenFire: 9,
  warmthRegenCabin: 12,
  healthRegen: 2.2,
  healthDrainStarving: 3,
  healthDrainFreezing: 3.5,
};

export const FOOD = {
  mushroomHunger: 18,
  mushroomWarmth: 2,
  meatHunger: 38,
  meatWarmth: 6,
};

export const PALETTE = {
  snowDay: '#e8eef7',
  snowNight: '#5d6f92',
  snowDrift: '#ffffff',
  snowShadow: '#c9d6ea',
  pineDark: '#1e4d33',
  pineMid: '#2a6b45',
  pineSnow: '#eef4fb',
  trunk: '#5a3d28',
  rock: '#8d97a5',
  rockSnow: '#f2f6fc',
  cabinWall: '#7a5230',
  cabinRoof: '#4a3220',
  cabinSnow: '#f4f8ff',
  windowGlow: '#ffca5f',
  fireOuter: '#ff7a1a',
  fireInner: '#ffd23e',
  playerParka: '#c0392b',
  playerHood: '#8e2a20',
  playerSkin: '#f2c89b',
  wolfFur: '#4a4f57',
  wolfDark: '#33373e',
  rabbitFur: '#e8e4da',
  mushroomCap: '#d23b2e',
  hudBg: 'rgba(10, 16, 30, 0.72)',
  hudText: '#f4f7ff',
  hudMuted: '#b9c6de',
  barHealth: '#e74c3c',
  barHunger: '#f39c12',
  barWarmth: '#3498db',
  barTrack: 'rgba(255,255,255,0.22)',
};
