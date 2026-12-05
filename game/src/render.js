// All canvas drawing: the starfield, the map, the ship, the HUD, the discovery
// log, and the title and end screens. Nothing here changes game state.
import { VIEW, WORLD, COLORS, SCAN, FUEL } from './config.js';
import { makeRandom } from './random.js';
import { distance } from './map.js';
import { entries } from './log.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

// A fixed starfield, the same for every seed, drawn behind everything.
const STARS = (() => {
  const rng = makeRandom(20261204);
  const list = [];
  for (let i = 0; i < 220; i += 1) {
    list.push({ x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height), r: rng.range(0.5, 1.8), a: rng.range(0.25, 0.9) });
  }
  return list;
})();

/** The camera that follows the ship, clamped to the world. */
export function cameraFor(ship) {
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
  return { x, y };
}

function drawStarfield(ctx) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const s of STARS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = COLORS.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, star, cam) {
  const x = star.x - cam.x;
  const y = star.y - cam.y;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 46);
  glow.addColorStop(0, 'rgba(255, 214, 106, 0.85)');
  glow.addColorStop(0.4, 'rgba(255, 180, 80, 0.25)');
  glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.dimText;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(star.name, x, y + 30);
}

function drawPlanet(ctx, planet, cam, highlight) {
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  if (highlight) {
    ctx.strokeStyle = COLORS.scan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(x - planet.radius * 0.3, y - planet.radius * 0.3, 2, x, y, planet.radius * 1.6);
  glow.addColorStop(0, planet.collected ? 'rgba(120, 120, 130, 0.7)' : planet.color);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = planet.collected ? '#5a5f6e' : planet.color;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // A dark crescent so the planet reads as a sphere, not a flat disc.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.arc(x + planet.radius * 0.25, y + planet.radius * 0.2, planet.radius * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, x, y + planet.radius + 18);
  if (planet.collected) {
    ctx.fillStyle = COLORS.dimText;
    ctx.font = '12px sans-serif';
    ctx.fillText('depleted', x, y + planet.radius + 34);
  } else if (planet.scanned) {
    ctx.fillStyle = planet.isDepot ? '#7dff9e' : COLORS.accent;
    ctx.font = 'bold 12px sans-serif';
    const label = planet.isDepot ? `FUEL DEPOT +${FUEL.depotRefill}` : `${planet.kind} +${planet.value}`;
    ctx.fillText(label, x, y + planet.radius + 34);
  } else {
    ctx.fillStyle = COLORS.dimText;
    ctx.font = '12px sans-serif';
    ctx.fillText('? unscanned', x, y + planet.radius + 34);
  }
}

function drawShip(ctx, ship, cam) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 8;
    ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flicker, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // A small dart silhouette, white with a gold nose.
  ctx.fillStyle = '#e8f0ff';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(8, -4);
  ctx.lineTo(8, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawScanRing(ctx, ring, cam) {
  if (!ring) return;
  const x = ring.x - cam.x;
  const y = ring.y - cam.y;
  ctx.globalAlpha = Math.max(0, 1 - ring.age / ring.life);
  ctx.strokeStyle = COLORS.scan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 20 + (ring.age / ring.life) * 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawHud(ctx, state) {
  const { ship, cargo, stats } = state;
  panel(ctx, 12, 12, 300, 96);
  ctx.fillStyle = COLORS.dimText;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 24, 34);
  const fuelW = 200;
  const fuelFrac = Math.max(0, ship.fuel / 100);
  ctx.fillStyle = '#1a2440';
  ctx.fillRect(70, 22, fuelW, 14);
  ctx.fillStyle = fuelFrac < 0.25 ? COLORS.fuelLow : COLORS.fuel;
  ctx.fillRect(70, 22, fuelW * fuelFrac, 14);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`${Math.ceil(ship.fuel)}`, 278, 34);
  ctx.fillStyle = COLORS.dimText;
  ctx.font = '12px sans-serif';
  ctx.fillText('CARGO', 24, 58);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${cargo} cr`, 70, 59);
  ctx.fillStyle = COLORS.dimText;
  ctx.font = '12px sans-serif';
  ctx.fillText(`Scanned ${stats.scanned}  ·  Collected ${stats.collected}  ·  ${Math.round(state.distanceFromHome)} ly from home`, 24, 84);
  // The hint line: what to press next.
  ctx.fillStyle = COLORS.text;
  ctx.font = '13px sans-serif';
  const hint = state.nearestScanned
    ? 'E — collect it'
    : state.nearestUnscanned
      ? 'SPACE — scan it'
      : 'Fly to a planet — WASD / arrows thrust';
  ctx.fillText(hint, 24, 104 - 12 + 8);
}

function drawLogPanel(ctx, log) {
  panel(ctx, VIEW.width - 292, 12, 280, 212);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', VIEW.width - 280, 34);
  ctx.font = '12px sans-serif';
  const list = entries(log);
  list.forEach((entry, i) => {
    ctx.fillStyle = entry.tone === 'good' ? '#7dff9e' : entry.tone === 'rare' ? COLORS.accent : COLORS.dimText;
    ctx.fillText(entry.text, VIEW.width - 280, 56 + i * 19);
  });
  if (list.length === 0) {
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText('Nothing found yet. Scan a planet.', VIEW.width - 280, 56);
  }
}

function drawHowTo(ctx) {
  panel(ctx, 340, 150, 600, 380);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('HOW TO PLAY', 640, 196);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = COLORS.dimText;
  const lines = [
    'Pilot your ship across the star map. Fuel is your clock —',
    'thrust and time spend it, and the expedition ends when it runs out.',
    '',
    'WASD / arrows — thrust (the ship drifts, so plan your stops)',
    'SPACE — scan the nearest planet (reveals what it holds, costs fuel)',
    'E — collect a scanned planet when you are close to it',
    '',
    'Further from home means rarer, richer finds —',
    'Xenocrystals and Dark Matter only grow out in the deep map.',
    'Fuel depots (green) refill your tanks. Scan first, then collect.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 640, 232 + i * 26);
  });
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Press ENTER or click to launch', 640, 500);
}

function drawTitle(ctx, state) {
  drawStarfield(ctx);
  const cam = { x: 0, y: 0 };
  for (const star of state.map.stars) drawStar(ctx, star, cam);
  for (const planet of state.map.planets) drawPlanet(ctx, planet, cam, false);
  ctx.fillStyle = 'rgba(4, 6, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FARLIGHT', 640, 110);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '20px sans-serif';
  ctx.fillText('A space exploration game — scan, collect, and fly further than anyone', 640, 142);
  drawHowTo(ctx);
}

function drawEnd(ctx, state) {
  drawStarfield(ctx);
  ctx.fillStyle = 'rgba(4, 6, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 120, 600, 420);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(state.endTitle, 640, 180);
  ctx.fillStyle = COLORS.dimText;
  ctx.font = '16px sans-serif';
  ctx.fillText(state.endSubtitle, 640, 212);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${state.cargo} credits collected`, 640, 268);
  ctx.fillStyle = COLORS.text;
  ctx.font = '17px sans-serif';
  ctx.fillText(`Planets visited: ${state.stats.collected}   ·   Scanned: ${state.stats.scanned}`, 640, 306);
  ctx.fillText(`Best find: ${state.bestFind}`, 640, 336);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`Rank: ${state.rank}`, 640, 384);
  ctx.fillStyle = COLORS.dimText;
  ctx.font = '15px sans-serif';
  ctx.fillText('Press R to fly again', 640, 470);
  ctx.fillText('The further you fly, the rarer the finds.', 640, 498);
}

/** Draw one frame. `state` carries screen, map, ship, log, cargo, stats and fx. */
export function render(ctx, state) {
  ctx.textBaseline = 'middle';
  if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state);
    return;
  }
  if (state.screen === SCREEN_END) {
    drawEnd(ctx, state);
    return;
  }
  const cam = cameraFor(state.ship);
  drawStarfield(ctx);
  for (const star of state.map.stars) drawStar(ctx, star, cam);
  for (const planet of state.map.planets) {
    drawPlanet(ctx, planet, cam, planet === state.nearestUnscanned || planet === state.nearestScanned);
  }
  drawScanRing(ctx, state.scanRing, cam);
  drawShip(ctx, state.ship, cam);
  // A faint range ring around the ship: the scan's reach.
  ctx.strokeStyle = 'rgba(125, 215, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(state.ship.x - cam.x, state.ship.y - cam.y, SCAN.range, 0, Math.PI * 2);
  ctx.stroke();
  drawHud(ctx, state);
  drawLogPanel(ctx, state.log);
  // The scan/collect range labels near the ship, when a planet is in reach.
  if (state.nearestUnscanned || state.nearestScanned) {
    const planet = state.nearestUnscanned || state.nearestScanned;
    ctx.fillStyle = COLORS.scan;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      state.nearestScanned ? `${planet.name} — press E to collect` : `${planet.name} — press SPACE to scan`,
      state.ship.x - cam.x,
      state.ship.y - cam.y - 34,
    );
  }
}
