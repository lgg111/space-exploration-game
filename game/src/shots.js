// The screenshot scenes behind ?shot=cover|play|scan|end. Each one plays the real
// rules forward from a fresh expedition for a fixed stretch of game time, steered
// by a simple autopilot that flies to a planet, scans it and collects it — so the
// frame is what a short game really looks like, and the same seed always gives
// the same frame. No Math.random here: steering is pure arithmetic.
import { SCAN, COLLECT } from './config.js';
import { stepShip, isOutOfFuel } from './ship.js';
import { nearestPlanet, nearestUnscanned, distance } from './map.js';

const DT = 1 / 60;
const PLAY_SECONDS = 20;
const SCAN_SECONDS = 120;
const END_LIMIT_SECONDS = 600;

/**
 * Steer the ship toward (tx, ty): thrust along the gap, braking when close.
 * Returns a thrust vector {x, y} of -1..1 per axis.
 */
function steer(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 30) {
    // Close in: kill velocity so the ship settles beside the planet.
    return { x: -ship.vx / 60, y: -ship.vy / 60 };
  }
  const want = Math.min(1, dist / 240);
  const txv = (dx / dist) * 220 * want;
  const tyv = (dy / dist) * 220 * want;
  const ax = (txv - ship.vx) / 120;
  const ay = (tyv - ship.vy) / 120;
  const mag = Math.hypot(ax, ay);
  if (mag < 0.05) return { x: 0, y: 0 };
  const scale = Math.min(1, mag);
  return { x: (ax / mag) * scale, y: (ay / mag) * scale };
}

/** Pick the autopilot's next target: the nearest unscanned planet, or the nearest scanned one. */
function pickTarget(state) {
  const unscanned = nearestUnscanned(state.map.planets, state.ship.x, state.ship.y, 1e9);
  if (unscanned) return unscanned;
  return nearestPlanet(state.map.planets, state.ship.x, state.ship.y, 1e9);
}

/** Pick the farthest unscanned planet (the rare finds live out there). */
function pickFarTarget(state) {
  let best = null;
  let bestDist = -1;
  for (const planet of state.map.planets) {
    if (planet.collected || planet.scanned) continue;
    const d = distance(state.ship.x, state.ship.y, planet.x, planet.y);
    if (d > bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best || pickTarget(state);
}

/** One simulated frame: steer, step the ship, scan/collect when in reach.
 * Returns 'ok', 'rare-scan' (a rare planet was just scanned), or 'ended'. */
function simulateFrame(state, actions, target, dt) {
  const thrust = steer(state.ship, target.x, target.y);
  stepShip(state.ship, thrust, dt);
  state.distanceFromHome = distance(state.ship.x, state.ship.y, state.map.home.x, state.map.home.y);
  const unscanned = nearestUnscanned(state.map.planets, state.ship.x, state.ship.y, SCAN.range);
  let scannedRare = false;
  if (unscanned) {
    const isRare = !unscanned.isDepot && unscanned.value >= 120;
    actions.scanNearest();
    if (isRare) scannedRare = true;
  }
  const near = nearestPlanet(state.map.planets, state.ship.x, state.ship.y, COLLECT.range);
  if (near && near.scanned) actions.collectNearest();
  state.nearestUnscanned = nearestUnscanned(state.map.planets, state.ship.x, state.ship.y, SCAN.range);
  const scannedNear = nearestPlanet(state.map.planets, state.ship.x, state.ship.y, COLLECT.range);
  state.nearestScanned = scannedNear && scannedNear.scanned ? scannedNear : null;
  state.time += dt;
  if (state.stats.collected >= state.map.planets.length) {
    actions.endExpedition('Chart complete', 'Every world on the map has been visited. A full chart!');
    return 'ended';
  }
  if (scannedRare) return 'rare-scan';
  return 'ok';
}

/** Run the autopilot for `seconds` of game time. Stops early if fuel runs out,
 * the chart is completed, or (with stopOnRareScan) a rare planet is scanned.
 * The autopilot commits to one target until it is collected: re-picking the
 * farthest planet every frame flips between two far worlds and the ship burns
 * its fuel hovering between them. */
function runFor(state, actions, seconds, opts = {}) {
  const steps = Math.floor(seconds / DT);
  let target = null;
  for (let i = 0; i < steps; i += 1) {
    if (isOutOfFuel(state.ship)) {
      actions.endExpedition('Out of fuel', 'The expedition ends here — the Farlight drifts on, dark.');
      return 'fuel';
    }
    if (!target || target.collected) {
      target = opts.far ? pickFarTarget(state) : pickTarget(state);
    }
    if (!target) return 'no-target';
    const result = simulateFrame(state, actions, target, DT);
    if (result === 'ended') return 'ended';
    if (result === 'rare-scan' && opts.stopOnRareScan) return 'rare-scan';
  }
  return 'time';
}

/**
 * Play one scene and leave `state` frozen on the frame to screenshot.
 * cover: the title screen as-is. play: 34 s of real play. scan: fly far out and
 * scan a rare planet, frozen with the scan ring mid-expansion. end: play until
 * the fuel runs out and the expedition ends.
 */
export function runShot(state, shot, actions) {
  if (shot === 'cover') return;
  actions.startExpedition();
  if (shot === 'play') {
    runFor(state, actions, PLAY_SECONDS, { far: false });
    return;
  }
  if (shot === 'scan') {
    // Fly to the far side and freeze the moment a rare planet is scanned,
    // ring half-open so the discovery lands on screen.
    runFor(state, actions, SCAN_SECONDS, { far: true, stopOnRareScan: true });
    if (state.scanRing) state.scanRing.age = 0.28;
    return;
  }
  if (shot === 'end') {
    runFor(state, actions, END_LIMIT_SECONDS, { far: false });
    if (state.screen !== 'end') {
      // Fuel did not run out on its own: spend the rest and finish the frame.
      state.ship.fuel = 0;
      actions.endExpedition('Out of fuel', 'The expedition ends here — the Farlight drifts on, dark.');
    }
  }
}
