// FARLIGHT configuration: every tunable number of the game in one place.
// Fuel is the expedition's clock: thrust and time spend it, fuel depots give it back.
// Resources grow rarer and richer the further a planet sits from home.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 while a thrust key is held
  drag: 0.35, // velocity lost per second (drift that never quite stops)
  maxSpeed: 320,
  turnRate: 0, // the ship faces its velocity; no separate turning
};

export const FUEL = {
  start: 100,
  max: 100,
  // Thrust is the expedition's real cost: ~45 s of full thrust per tank, so
  // coasting on drift matters and depots are worth detouring for.
  thrustPerSecond: 2.2,
  idlePerSecond: 0.15,
  scanCost: 3,
  depotRefill: 30,
};

export const SCAN = { range: 240, cost: FUEL.scanCost };
export const COLLECT = { range: 96 };

export const MAP = {
  homeStar: { x: 420, y: 900, name: 'Sol Prime' },
  systems: 4,
  planetsPerSystem: 3,
};

// Resource kinds, from common (near home) to rare (far out). Value is the cargo
// a planet pays when collected; rarity decides how far out it can appear.
export const RESOURCES = [
  { kind: 'Iron', value: 15, color: '#b8a88a', minDistance: 0 },
  { kind: 'Water Ice', value: 20, color: '#9fd8ff', minDistance: 0 },
  { kind: 'Titanium', value: 40, color: '#c9c9d6', minDistance: 500 },
  { kind: 'Helium-3', value: 70, color: '#ffd76a', minDistance: 800 },
  { kind: 'Xenocrystals', value: 120, color: '#c58cff', minDistance: 1200 },
  { kind: 'Dark Matter', value: 200, color: '#ff7ad9', minDistance: 1700 },
];

export const PLANET_NAMES = [
  'Kepler', 'Vega', 'Lyra', 'Orion', 'Cygnus', 'Andra', 'Thalia', 'Persei',
  'Draco', 'Hydra', 'Corvus', 'Aquila', 'Serpens', 'Lupus', 'Vela', 'Carina',
];

export const RANKS = [
  { min: 0, title: 'Drifter' },
  { min: 100, title: 'Prospector' },
  { min: 250, title: 'Starfarer' },
  { min: 450, title: 'Void Runner' },
  { min: 700, title: 'Legend of the Farlight' },
];

export const COLORS = {
  background: '#070a18',
  star: '#ffffff',
  hudPanel: 'rgba(10, 16, 36, 0.82)',
  hudBorder: 'rgba(120, 170, 255, 0.35)',
  text: '#e8f0ff',
  dimText: '#9db4dd',
  accent: '#ffd76a',
  fuel: '#7dff9e',
  fuelLow: '#ff6a6a',
  scan: '#7dd7ff',
};
