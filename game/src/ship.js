// The ship: position, velocity and fuel. Thrust accelerates it and shows as a
// flame; drag never quite stops it, so the ship drifts — thrust you can see.
import { SHIP, FUEL, WORLD } from './config.js';

/** A fresh ship parked beside home. */
export function makeShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: FUEL.start,
    thrusting: false,
    thrustX: 0,
    thrustY: 0,
    // The path just flown, newest first, for the drift trail the renderer draws.
    trail: [],
  };
}

/**
 * Step the ship one frame. `thrust` is {x, y} of -1..1 per axis from the keys.
 * Returns the fuel spent this frame.
 */
export function stepShip(ship, thrust, dt) {
  const mag = Math.hypot(thrust.x, thrust.y);
  ship.thrusting = mag > 0.01 && ship.fuel > 0;
  if (ship.thrusting) {
    const nx = thrust.x / (mag || 1);
    const ny = thrust.y / (mag || 1);
    ship.thrustX = nx;
    ship.thrustY = ny;
    ship.vx += nx * SHIP.thrust * dt;
    ship.vy += ny * SHIP.thrust * dt;
  }
  // Drag: the ship keeps drifting, slowing a little each second.
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Remember the path just flown while moving, for the drift trail.
  if (speed > 20) {
    ship.trail.unshift({ x: ship.x, y: ship.y });
    if (ship.trail.length > 14) ship.trail.length = 14;
  }
  // The map's edge is a wall: bounce softly back in.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
  // Face the direction of travel when moving.
  if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
  // Fuel: thrust and the slow idle burn.
  let spent = FUEL.idlePerSecond * dt;
  if (ship.thrusting) spent += FUEL.thrustPerSecond * dt;
  ship.fuel = Math.max(0, ship.fuel - spent);
  return spent;
}

/** True when the ship can no longer thrust. */
export function isOutOfFuel(ship) {
  return ship.fuel <= 0;
}
