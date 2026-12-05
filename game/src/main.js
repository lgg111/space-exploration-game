// FARLIGHT: the game loop and its rules. A ship, a map of planets, fuel as the
// expedition's clock: scan to reveal a planet's resource, collect it when close,
// and fly further out for rarer finds. Out of fuel ends the expedition.
import { VIEW, FUEL, SCAN, COLLECT, RANKS } from './config.js';
import { buildMap, nearestPlanet, nearestUnscanned, distance } from './map.js';
import { makeShip, stepShip, isOutOfFuel } from './ship.js';
import { makeInput, attachInput, thrustVector, consumePressed, consumeClick } from './input.js';
import { makeLog, addEntry } from './log.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_END, cameraFor } from './render.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1');
const shot = params.get('shot');

const input = makeInput();
attachInput(input, window);
attachInput(input, canvas);

const state = {
  screen: SCREEN_TITLE,
  map: buildMap(seed),
  ship: null,
  log: makeLog(),
  cargo: 0,
  stats: { scanned: 0, collected: 0 },
  scanRing: null,
  nearestUnscanned: null,
  nearestScanned: null,
  distanceFromHome: 0,
  bestFind: 'nothing yet',
  bestValue: 0,
  endTitle: '',
  endSubtitle: '',
  rank: '',
  time: 0,
};

function startExpedition() {
  state.map = buildMap(seed);
  state.ship = makeShip(state.map.home.x + 70, state.map.home.y);
  state.log = makeLog();
  state.cargo = 0;
  state.stats = { scanned: 0, collected: 0 };
  state.scanRing = null;
  state.bestFind = 'nothing yet';
  state.bestValue = 0;
  state.time = 0;
  state.screen = SCREEN_PLAY;
  addEntry(state.log, 'Expedition launched from Sol Prime.', 'info');
  addEntry(state.log, 'Scan a planet to see what it holds.', 'info');
}

function rankFor(cargo) {
  let title = RANKS[0].title;
  for (const rank of RANKS) if (cargo >= rank.min) title = rank.title;
  return title;
}

function endExpedition(title, subtitle) {
  state.screen = SCREEN_END;
  state.endTitle = title;
  state.endSubtitle = subtitle;
  state.rank = rankFor(state.cargo);
}

function scanNearest() {
  const planet = nearestUnscanned(state.map.planets, state.ship.x, state.ship.y, SCAN.range);
  if (!planet) {
    addEntry(state.log, 'No unscanned planet in scan range.', 'info');
    return;
  }
  if (state.ship.fuel < SCAN.cost) {
    addEntry(state.log, 'Not enough fuel to scan.', 'info');
    return;
  }
  state.ship.fuel = Math.max(0, state.ship.fuel - SCAN.cost);
  planet.scanned = true;
  state.stats.scanned += 1;
  const rare = !planet.isDepot && planet.value >= 120;
  state.scanRing = { x: planet.x, y: planet.y, age: 0, life: 0.7, rare };
  if (planet.isDepot) {
    addEntry(state.log, `Scan: ${planet.name} is a FUEL DEPOT.`, 'good');
  } else {
    addEntry(state.log, `Scan: ${planet.name} holds ${planet.kind} (+${planet.value}).`, rare ? 'rare' : 'info');
  }
}

function collectNearest() {
  const planet = nearestPlanet(state.map.planets, state.ship.x, state.ship.y, COLLECT.range);
  if (!planet) {
    addEntry(state.log, 'Nothing close enough to collect.', 'info');
    return;
  }
  if (!planet.scanned) {
    addEntry(state.log, `${planet.name} is unscanned — scan it first.`, 'info');
    return;
  }
  planet.collected = true;
  state.stats.collected += 1;
  if (planet.isDepot) {
    state.ship.fuel = Math.min(FUEL.max, state.ship.fuel + FUEL.depotRefill);
    addEntry(state.log, `Refuelled at ${planet.name} (+${FUEL.depotRefill} fuel).`, 'good');
  } else {
    state.cargo += planet.value;
    if (planet.value > state.bestValue) {
      state.bestValue = planet.value;
      state.bestFind = `${planet.kind} on ${planet.name} (+${planet.value})`;
    }
    const rare = planet.value >= 120;
    addEntry(state.log, `Collected ${planet.kind} on ${planet.name} (+${planet.value}).`, rare ? 'rare' : 'good');
  }
}

function update(dt) {
  state.time += dt;
  if (state.scanRing) {
    state.scanRing.age += dt;
    if (state.scanRing.age >= state.scanRing.life) state.scanRing = null;
  }
  if (state.screen !== SCREEN_PLAY) return;
  const thrust = thrustVector(input);
  stepShip(state.ship, thrust, dt);
  state.distanceFromHome = distance(state.ship.x, state.ship.y, state.map.home.x, state.map.home.y);
  state.nearestUnscanned = nearestUnscanned(state.map.planets, state.ship.x, state.ship.y, SCAN.range);
  const scannedNear = nearestPlanet(state.map.planets, state.ship.x, state.ship.y, COLLECT.range);
  state.nearestScanned = scannedNear && scannedNear.scanned ? scannedNear : null;
  for (const action of consumePressed(input)) {
    if (action === 'scan') scanNearest();
    if (action === 'collect') collectNearest();
  }
  if (isOutOfFuel(state.ship)) {
    endExpedition('Out of fuel', 'The expedition ends here — the Farlight drifts on, dark.');
  }
  // Every world visited: the chart is complete, and that is a better ending.
  if (state.screen === SCREEN_PLAY && state.stats.collected >= state.map.planets.length) {
    endExpedition('Chart complete', 'Every world on the map has been visited. A full chart!');
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0);
  frame.last = now;
  // Title and end screens take their actions here; play takes them in update().
  for (const action of consumePressed(input)) {
    if (state.screen === SCREEN_TITLE && (action === 'start')) startExpedition();
    if (state.screen === SCREEN_END && action === 'restart') startExpedition();
  }
  const click = consumeClick(input);
  if (click && state.screen === SCREEN_TITLE) startExpedition();
  update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}

// A screenshot scene (?shot=cover|play|scan|end) plays the real rules forward
// from the seed and freezes the frame; without one, the game starts on title.
if (shot) {
  runShot(state, shot, { startExpedition, scanNearest, collectNearest, endExpedition });
  render(ctx, state);
} else {
  requestAnimationFrame(frame);
}
