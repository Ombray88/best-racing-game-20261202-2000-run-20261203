import { createTrack } from './track.js';
import { CONFIG } from './config.js';
import { createRace, startRace, stepRace } from './race.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { drawHud } from './hud.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createAudio } from './audio.js';
import { createRandom } from './random.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam !== null ? parseInt(seedParam, 10) : Math.floor(Math.random() * 1000000);
const rng = createRandom(isNaN(seed) ? 12345 : seed);
const shot = params.get('shot');

const track = createTrack(rng);
const race = createRace(track);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const statusEl = document.getElementById('status');

function updateStatus(text) {
  if (statusEl && statusEl.textContent !== text) {
    statusEl.textContent = text;
  }
}

// Load best lap
let bestMs = 0;
try {
  const val = localStorage.getItem(CONFIG.BEST_KEY);
  if (val !== null) {
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed)) bestMs = parsed;
  }
} catch (e) {}

function checkBestLap() {
  if (race.bestLapMs !== null && (bestMs === 0 || race.bestLapMs < bestMs)) {
    bestMs = race.bestLapMs;
    try {
      localStorage.setItem(CONFIG.BEST_KEY, String(Math.floor(bestMs)));
    } catch (e) {}
  }
}

if (shot) {
  const scene = stageShot(shot, race);
  checkBestLap();
  requestAnimationFrame(() => {
    renderer.draw(race, scene.screen, bestMs);
    if (scene.screen === SCREEN_PLAY) {
      drawHud(ctx, race);
    }
    requestAnimationFrame(() => {
      renderer.draw(race, scene.screen, bestMs);
      if (scene.screen === SCREEN_PLAY) {
        drawHud(ctx, race);
      }
      window.__shotReady = true;
    });
  });
} else {
  let paused = false;
  let prevMask = 0;
  let lastTime = performance.now();
  let accumulator = 0;
  const STEP = CONFIG.STEP;
  const MAX_FRAME = 0.25;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (race.screen === SCREEN_PLAY || race.screen === SCREEN_COUNTDOWN) {
        paused = true;
      }
    }
  });

  function frame(timestamp) {
    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    if (dt > MAX_FRAME) dt = MAX_FRAME;
    accumulator += dt;

    const mask = input.takeActions();
    const rising = mask & ~prevMask;
    prevMask = mask;

    if (rising & ACTION_CONFIRM) {
      if (race.screen === SCREEN_TITLE) {
        audio.ensure();
        startRace(race);
      } else if (race.screen === SCREEN_OVER) {
        startRace(race);
      } else if (paused) {
        paused = false;
      }
    }

    if (rising & ACTION_PAUSE) {
      if (race.screen === SCREEN_PLAY && !paused) {
        paused = true;
      } else if (paused) {
        paused = false;
      }
    }

    if (rising & ACTION_RESTART) {
      if (race.screen === SCREEN_PLAY || race.screen === SCREEN_OVER || paused) {
        startRace(race);
        paused = false;
      }
    }

    if (!paused && (race.screen === SCREEN_COUNTDOWN || race.screen === SCREEN_PLAY)) {
      while (accumulator >= STEP) {
        stepRace(race, input, STEP, audio);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    checkBestLap();

    // Status announcements
    if (paused) {
      updateStatus("Paused.");
    } else if (race.screen === SCREEN_TITLE) {
      updateStatus("Canyon Rush GP. Press Space to race.");
    } else if (race.screen === SCREEN_COUNTDOWN || race.screen === SCREEN_PLAY) {
      const lap = Math.min((race.player.lapTimes.length || 0) + 1, CONFIG.LAPS);
      updateStatus(`Racing. Lap ${lap} of ${CONFIG.LAPS}.`);
    } else if (race.screen === SCREEN_OVER) {
      updateStatus("Race complete.");
    }

    // Draw
    const currentScreen = paused ? SCREEN_PAUSED : race.screen;
    renderer.draw(race, currentScreen, bestMs);
    if (race.screen === SCREEN_COUNTDOWN || race.screen === SCREEN_PLAY || paused) {
      if (paused || (race.screen !== SCREEN_TITLE && race.screen !== SCREEN_OVER)) {
        drawHud(ctx, race);
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame((ts) => {
    lastTime = ts;
    requestAnimationFrame(frame);
  });
}
