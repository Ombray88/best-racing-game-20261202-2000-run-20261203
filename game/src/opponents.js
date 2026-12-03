import { CONFIG } from './config.js';
import { createCar, stepCar, carProgress } from './car.js';

export function createOpponents(track) {
  const colors = CONFIG.COLORS.OPPONENTS;
  const opponents = [];
  for (let i = 0; i < 3; i++) {
    const car = createCar(track, {
      slotIndex: i + 1,
      color: colors[i % colors.length]
    });
    // Set base speed / behavior flag
    car.baseSpeed = CONFIG.OPPONENT_BASE_SPEEDS[i] || 560;
    opponents.push(car);
  }
  return opponents;
}

export function autopilotInput(car, track) {
  const trackInfo = carProgress(car, track);
  const trackDist = trackInfo.trackDistance;
  const speed = Math.abs(car.speed);

  // Lookahead point for pure pursuit
  const lookaheadDist = trackDist + 120 + speed * 0.35;
  const target = track.pointAt(lookaheadDist);

  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const targetAngle = Math.atan2(dy, dx);

  let angleDiff = targetAngle - car.angle;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

  const steer = Math.max(-1, Math.min(1, angleDiff * 2.2));

  // Check corner 300px ahead
  const pNow = track.pointAt(trackDist);
  const pAhead = track.pointAt(trackDist + 300);
  let cDiff = pAhead.angle - pNow.angle;
  while (cDiff < -Math.PI) cDiff += Math.PI * 2;
  while (cDiff > Math.PI) cDiff -= Math.PI * 2;

  let throttle = 1;
  if (Math.abs(cDiff) > 0.5) {
    throttle = 0.4;
  }

  return {
    throttle: () => throttle,
    direction: () => steer
  };
}

export function stepOpponents(cars, track, player, dt) {
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const input = autopilotInput(car, track);
    stepCar(car, track, input, dt, false);

    // Rubber-banding
    const progressDiff = car.progress - player.progress;
    if (progressDiff < -500) {
      car.speed *= 1.02;
      if (car.speed > 680) car.speed = 680;
    } else if (progressDiff > 500) {
      car.speed *= 0.98;
      if (car.speed < 0) car.speed = 0;
    }
  }
}

export function resolveCollisions(cars) {
  const radius = 16;
  const minDistance = radius * 2;
  const minDistanceSq = minDistance * minDistance;

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const c1 = cars[i];
      const c2 = cars[j];
      if (c1.finished && c2.finished) continue;

      const dx = c2.x - c1.x;
      const dy = c2.y - c1.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < minDistanceSq && distSq > 0) {
        const dist = Math.sqrt(distSq);
        const overlap = minDistance - dist;
        const nx = dx / dist;
        const ny = dy / dist;

        // Separate overlap evenly
        const push = overlap * 0.5;
        c1.x -= nx * push;
        c1.y -= ny * push;
        c2.x += nx * push;
        c2.y += ny * push;

        // Damp speeds
        c1.speed *= 0.98;
        c2.speed *= 0.98;
        c1.vx *= 0.98;
        c1.vy *= 0.98;
        c2.vx *= 0.98;
        c2.vy *= 0.98;
      }
    }
  }
}
