import { CONFIG } from './config.js';
import { createCar, resetToStart, stepCar, carProgress, EVENT_LAP, EVENT_FINISH, EVENT_WRONG_WAY } from './car.js';
import { createOpponents, stepOpponents, resolveCollisions } from './opponents.js';

export function createRace(track) {
  const player = createCar(track, { slotIndex: 0, color: CONFIG.COLORS.PLAYER });
  const opponents = createOpponents(track);

  return {
    track,
    player,
    opponents,
    screen: 'title',
    countdownT: 0,
    simTime: 0,
    lapStart: 0,
    currentLapMs: 0,
    bestLapMs: null,
    totalMs: 0,
    wrongWay: false,
    finishedAt: 0
  };
}

export function startRace(race) {
  resetToStart(race.player, race.track, 0);
  race.opponents.forEach((c, idx) => resetToStart(c, race.track, idx + 1));
  race.screen = 'countdown';
  race.countdownT = 3;
  race.simTime = 0;
  race.lapStart = 0;
  race.currentLapMs = 0;
  race.bestLapMs = null;
  race.totalMs = 0;
  race.wrongWay = false;
  race.finishedAt = 0;
  race.player.lapTimes = [];
}

export function stepRace(race, input, dt, audio) {
  if (race.screen === 'countdown') {
    const prevT = Math.ceil(race.countdownT);
    race.countdownT -= dt;
    const currT = Math.ceil(race.countdownT);
    if (currT !== prevT && currT > 0) {
      if (audio && audio.beep) audio.beep(440, 0.12);
    }
    if (race.countdownT <= 0) {
      race.screen = 'play';
      race.lapStart = race.simTime;
      if (audio && audio.beep) audio.beep(880, 0.25);
    }
    return;
  }

  if (race.screen === 'play') {
    race.simTime += dt;
    race.currentLapMs = (race.simTime - race.lapStart) * 1000;

    // Step player
    const playerEvent = stepCar(race.player, race.track, input, dt, false);

    // Step opponents
    stepOpponents(race.opponents, race.track, race.player, dt);

    // Collisions
    const allCars = [race.player, ...race.opponents];
    resolveCollisions(allCars);

    // Check audio engine sound
    if (audio && audio.engine) {
      const speedFrac = Math.min(1, Math.abs(race.player.speed) / CONFIG.MAX_SPEED_ROAD);
      audio.engine(speedFrac);
    }

    // Player events
    if (playerEvent & EVENT_LAP) {
      const lapMs = race.currentLapMs;
      race.player.lapTimes.push(lapMs);
      if (race.bestLapMs === null || lapMs < race.bestLapMs) {
        race.bestLapMs = lapMs;
      }
      race.lapStart = race.simTime;
      if (audio && audio.lap) audio.lap();
    }

    if (playerEvent & EVENT_FINISH) {
      race.totalMs = race.simTime * 1000;
      race.screen = 'over';
      race.finishedAt = race.simTime;
      if (audio && audio.beep) audio.beep(1200, 0.4);
      if (audio && audio.engine) audio.engine(0);
    }

    race.wrongWay = (race.player.wrongWayTimer > 0);

    // Skid marks & Dust
    const speed = race.player.speed;
    const headingX = Math.cos(race.player.angle);
    const headingY = Math.sin(race.player.angle);
    // Lateral velocity component
    const latSpeed = Math.abs(race.player.vx * (-headingY) + race.player.vy * headingX);

    if (Math.abs(speed) > 200 && latSpeed > 60) {
      race.player.skidMarks.push({
        x: race.player.x,
        y: race.player.y,
        angle: race.player.angle,
        life: 1.2
      });
      if (race.player.skidMarks.length > 240) {
        race.player.skidMarks.shift();
      }
    }

    const tInfo = carProgress(race.player, race.track);
    if (tInfo.offRoad && Math.abs(speed) > 60) {
      race.player.dustParticles.push({
        x: race.player.x + (Math.random() - 0.5) * 12,
        y: race.player.y + (Math.random() - 0.5) * 12,
        r: 6,
        life: 0.6
      });
      if (race.player.dustParticles.length > 120) {
        race.player.dustParticles.shift();
      }
    }

    // Fade particles
    for (let i = race.player.skidMarks.length - 1; i >= 0; i--) {
      race.player.skidMarks[i].life -= dt;
      if (race.player.skidMarks[i].life <= 0) {
        race.player.skidMarks.splice(i, 1);
      }
    }
    for (let i = race.player.dustParticles.length - 1; i >= 0; i--) {
      const p = race.player.dustParticles[i];
      p.life -= dt;
      p.r += dt * 10;
      if (p.life <= 0) {
        race.player.dustParticles.splice(i, 1);
      }
    }

    // Check opponents finish (if they complete laps)
    race.opponents.forEach((op) => {
      // Opponents finish automatically when completing laps inside stepOpponents via stepCar
    });
  }
}

export function racePositions(race) {
  const allCars = [race.player, ...race.opponents];
  
  // Sort by finished status (finished first), then by progress descending
  allCars.sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) {
      // Both finished, compare total finish time or progress
      return (a.totalMs || 0) - (b.totalMs || 0);
    }
    return b.progress - a.progress;
  });

  return allCars.map((car, index) => ({
    car,
    place: index + 1
  }));
}
