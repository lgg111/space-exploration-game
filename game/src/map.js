// The star map: one home star and a spread of star systems, each with planets.
// A planet's resource is hidden until scanned; its kind and value grow with the
// planet's distance from home, so the map rewards flying further out.
import { MAP, RESOURCES, PLANET_NAMES, WORLD } from './config.js';
import { makeRandom } from './random.js';

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Build a fresh map from a seed. Returns { home, stars, planets }.
 * A planet is { id, name, x, y, radius, color, star, kind, value, scanned, collected, isDepot }.
 */
export function buildMap(seed) {
  const rng = makeRandom(seed);
  const home = { ...MAP.homeStar, x: MAP.homeStar.x, y: MAP.homeStar.y };
  const stars = [home];
  const planets = [];
  const usedNames = new Set();
  let planetId = 0;

  // Star systems spread across the map, each further from home than the last.
  const systemSpots = [
    { x: 950, y: 500 },
    { x: 1500, y: 1150 },
    { x: 2050, y: 450 },
    { x: 2250, y: 1400 },
  ];
  for (let s = 0; s < MAP.systems; s += 1) {
    const spot = systemSpots[s];
    const star = {
      x: spot.x + rng.range(-80, 80),
      y: spot.y + rng.range(-80, 80),
      name: `Star ${String.fromCharCode(65 + s)}`,
    };
    stars.push(star);
    for (let p = 0; p < MAP.planetsPerSystem; p += 1) {
      // Place the planet on an orbit around its star, re-rolling while it would
      // sit on top of another planet (two labels in one spot read as one).
      let x = 0;
      let y = 0;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const angle = rng.range(0, Math.PI * 2);
        const orbit = rng.range(90, 210);
        x = Math.max(80, Math.min(WORLD.width - 80, star.x + Math.cos(angle) * orbit));
        y = Math.max(80, Math.min(WORLD.height - 80, star.y + Math.sin(angle) * orbit));
        const tooClose = planets.some((other) => distance(x, y, other.x, other.y) < 110);
        if (!tooClose) break;
      }
      const dist = distance(x, y, home.x, home.y);
      // One planet in four is a fuel depot instead of a resource world.
      const isDepot = rng.next() < 0.25;
      let kind = null;
      let value = 0;
      let color = '#8fa3c8';
      if (!isDepot) {
        const available = RESOURCES.filter((r) => dist >= r.minDistance);
        const res = available[Math.floor(rng.next() * available.length)];
        kind = res.kind;
        value = res.value + rng.int(0, 20);
        color = res.color;
      }
      let name = rng.pick(PLANET_NAMES);
      while (usedNames.has(name)) name = rng.pick(PLANET_NAMES) + '-' + rng.int(2, 9);
      usedNames.add(name);
      // A look of its own, fixed by its id: ringed, banded, cratered or plain.
      // Fuel depots are ringed, so they stand out as somewhere worth reaching.
      const style = isDepot ? 'ring' : ['bands', 'craters', 'plain', 'ring'][planetId % 4];
      planets.push({
        id: planetId,
        name: `${name}-${String.fromCharCode(97 + p)}`,
        x,
        y,
        radius: rng.range(16, 30),
        color,
        style,
        star: star.name,
        kind,
        value,
        scanned: false,
        collected: false,
        isDepot,
      });
      planetId += 1;
    }
  }
  // The deep map keeps its promise: the farthest planet from home always holds
  // one of the two rarest finds, so flying out there is always worth it.
  let farthest = null;
  let farthestDist = -1;
  for (const planet of planets) {
    const d = distance(planet.x, planet.y, home.x, home.y);
    if (d > farthestDist) {
      farthestDist = d;
      farthest = planet;
    }
  }
  if (farthest) {
    const rare = rng.pick(RESOURCES.filter((r) => r.value >= 120));
    farthest.isDepot = false;
    farthest.kind = rare.kind;
    farthest.value = rare.value + rng.int(0, 20);
    farthest.color = rare.color;
  }
  return { home, stars, planets };
}

/** The nearest planet to (x, y) within range, or null. */
export function nearestPlanet(planets, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const planet of planets) {
    if (planet.collected) continue;
    const d = distance(x, y, planet.x, planet.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

/** The nearest unscanned planet to (x, y) within range, or null. */
export function nearestUnscanned(planets, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const planet of planets) {
    if (planet.collected || planet.scanned) continue;
    const d = distance(x, y, planet.x, planet.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}
