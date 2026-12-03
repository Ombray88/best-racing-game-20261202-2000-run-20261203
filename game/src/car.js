import { CONFIG } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_WRONG_WAY = 4;

export function createCar(track, opts = {}) {
  const startPose = track.startPose;
  const slotIndex = opts.slotIndex || 0;
  // Offset grid slots behind start line
  const row = Math.floor(slotIndex / 2);
  const col = slotIndex % 2;
  const offsetX = -row * 40 - (col * 15);
  const offsetY = (col === 0 ? -25 : 25);

  const cos = Math.cos(startPose.angle);
  const sin = Math.sin(startPose.angle);

  return {
    x: startPose.x + cos * offsetX - sin * offsetY,
    y: startPose.y + sin * offsetX + cos * offsetY,
    angle: startPose.angle,
    speed: 0,
    vx: 0,
    vy: 0,
    color: opts.color || CONFIG.COLORS.PLAYER,
    lap: 0,
    progress: 0,
    checkpointIndex: 0, // 0, 1, 2 for checkpoints, then finish line
    finished: false,
    lapTimes: [],
    lapStartTime: 0,
    lastTrackDist: 0,
    wrongWayTimer: 0,
    skidMarks: [],
    dustParticles: []
  };
}

export function resetToStart(car, track, slotIndex = 0) {
  const startPose = track.startPose;
  const row = Math.floor(slotIndex / 2);
  const col = slotIndex % 2;
  const offsetX = -row * 40 - (col * 15);
  const offsetY = (col === 0 ? -25 : 25);

  const cos = Math.cos(startPose.angle);
  const sin = Math.sin(startPose.angle);

  car.x = startPose.x + cos * offsetX - sin * offsetY;
  car.y = startPose.y + sin * offsetX + cos * offsetY;
  car.angle = startPose.angle;
  car.speed = 0;
  car.vx = 0;
  car.vy = 0;
  car.lap = 0;
  car.progress = 0;
  car.checkpointIndex = 0;
  car.finished = false;
  car.lapTimes = [];
  car.lastTrackDist = 0;
  car.wrongWayTimer = 0;
  car.skidMarks = [];
  car.dustParticles = [];
}

export function carProgress(car, track) {
  const info = track.distanceToTrack(car.x, car.y);
  return {
    trackDist: info.trackDistance,
    trackDistance: info.trackDistance,
    offRoad: info.distance > track.halfWidth,
    distanceFromCenter: info.distance,
    distance: info.distance,
    side: info.side,
    info
  };
}

export function stepCar(car, track, input, dt, isAI = false) {
  if (car.finished) return EVENT_NONE;

  let events = EVENT_NONE;

  // 1. Throttle & Steering
  let throttle = 0;
  let steer = 0;

  if (isAI) {
    // AI control handled externally or via opts
    throttle = 1;
  } else {
    throttle = input ? input.throttle() : 0;
    steer = input ? input.direction() : 0;
  }

  const trackInfo = carProgress(car, track);
  const offRoad = trackInfo.offRoad;
  const maxSpeed = offRoad ? CONFIG.MAX_SPEED_OFFROAD : CONFIG.MAX_SPEED_ROAD;

  // Acceleration / Braking
  if (throttle > 0) {
    car.speed += CONFIG.ACCELERATION * dt;
  } else if (throttle < 0) {
    if (car.speed > 0) {
      car.speed -= CONFIG.BRAKING * dt;
    } else {
      car.speed -= CONFIG.ACCELERATION * 0.6 * dt;
      if (car.speed < -CONFIG.REVERSE_MAX) car.speed = -CONFIG.REVERSE_MAX;
    }
  } else {
    // Natural deceleration (drag)
    const drag = offRoad ? CONFIG.OFFROAD_DRAG * 3 : 1.5;
    car.speed -= Math.sign(car.speed) * drag * 60 * dt;
    if (Math.abs(car.speed) < 2) car.speed = 0;
  }

  // Clamping speed
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -CONFIG.REVERSE_MAX) car.speed = -CONFIG.REVERSE_MAX;

  // Steering
  if (Math.abs(car.speed) > 10) {
    const speedFraction = Math.min(1, Math.abs(car.speed) / CONFIG.MAX_SPEED_ROAD);
    const steerRate = CONFIG.STEERING_RATE * speedFraction * (car.speed >= 0 ? 1 : -0.5);
    car.angle += steer * steerRate * dt;
  }

  // Heading vector
  const headingX = Math.cos(car.angle);
  const headingY = Math.sin(car.angle);

  // Velocity lerp (Drift / Grip)
  const targetVx = headingX * car.speed;
  const targetVy = headingY * car.speed;
  const grip = offRoad ? CONFIG.GRIP_OFFROAD : CONFIG.GRIP_ROAD;
  const alpha = 1 - Math.exp(-grip * dt);

  car.vx += (targetVx - car.vx) * alpha;
  car.vy += (targetVy - car.vy) * alpha;

  if (offRoad) {
    car.vx *= CONFIG.OFFROAD_DRAG;
    car.vy *= CONFIG.OFFROAD_DRAG;
  }

  // Update position
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Soft wall check
  const distFromCenter = trackInfo.distance;
  const maxAllowedDist = track.halfWidth + CONFIG.SOFT_WALL_BUFFER;
  if (distFromCenter > maxAllowedDist) {
    // Push back inside
    const sample = track.pointAt(trackInfo.info.trackDistance);
    const dx = car.x - sample.x;
    const dy = car.y - sample.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 0) {
      const nx = dx / len;
      const ny = dy / len;
      const targetDist = track.halfWidth;
      car.x = sample.x + nx * targetDist;
      car.y = sample.y + ny * targetDist;
      car.speed *= CONFIG.SOFT_WALL_SPEED_PENALTY;
      car.vx *= CONFIG.SOFT_WALL_SPEED_PENALTY;
      car.vy *= CONFIG.SOFT_WALL_SPEED_PENALTY;
    }
  }

  // Progress and Lap tracking
  const currentTrackDist = trackInfo.trackDistance;
  const distDelta = currentTrackDist - car.lastTrackDist;
  
  // Handle track wrap-around for delta
  let adjustedDelta = distDelta;
  if (distDelta > track.length / 2) {
    adjustedDelta -= track.length;
  } else if (distDelta < -track.length / 2) {
    adjustedDelta += track.length;
  }

  car.progress += adjustedDelta;
  car.lastTrackDist = currentTrackDist;

  // Wrong way detection
  if (adjustedDelta < -15) {
    car.wrongWayTimer += dt;
    if (car.wrongWayTimer > 1.0) {
      events |= EVENT_WRONG_WAY;
    }
  } else {
    car.wrongWayTimer = Math.max(0, car.wrongWayTimer - dt * 2);
  }

  // Checkpoints & Lap completion logic
  // Checkpoints at 25% (0), 50% (1), 75% (2)
  const totalLen = track.length;
  const checkpoints = track.checkpoints;

  if (car.checkpointIndex < checkpoints.length) {
    const cp = checkpoints[car.checkpointIndex];
    // Check if passed checkpoint distance
    const cpDist = cp.distance;
    // Simple check based on track distance and progress
    const distanceIntoLap = car.progress % totalLen;
    if (distanceIntoLap >= cpDist - 50 && distanceIntoLap <= cpDist + 150) {
      car.checkpointIndex++;
    }
  } else {
    // Finished checkpoints, looking for finish line (near distance 0 or totalLen)
    const distanceIntoLap = car.progress % totalLen;
    if (car.checkpointIndex >= checkpoints.length && (distanceIntoLap < 50 || distanceIntoLap > totalLen - 50)) {
      car.lap++;
      car.checkpointIndex = 0;
      events |= EVENT_LAP;

      if (car.lap >= CONFIG.LAPS) {
        car.finished = true;
        events |= EVENT_FINISH;
      }
    }
  }

  return events;
}
