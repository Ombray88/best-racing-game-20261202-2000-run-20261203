import { CONFIG } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { autopilotInput } from './opponents.js';
import { startRace, stepRace } from './race.js';

export function stageShot(name, race) {
  if (name === 'play') {
    startRace(race);
    while (race.player.progress <= 1.15 * race.track.length) {
      stepRace(race, autopilotInput(race.player, race.track), CONFIG.STEP, null);
    }
    for (let i = 0; i < 180; i++) {
      stepRace(race, autopilotInput(race.player, race.track), CONFIG.STEP, null);
    }
    return { screen: SCREEN_PLAY, best: race.bestLapMs ?? 0 };
  } else if (name === 'end') {
    startRace(race);
    let steps = 0;
    while (!race.player.finished && steps < 24000) {
      stepRace(race, autopilotInput(race.player, race.track), CONFIG.STEP, null);
      steps++;
    }
    return { screen: SCREEN_OVER, best: race.bestLapMs ?? 0 };
  } else {
    startRace(race);
    for (let i = 0; i < 300; i++) {
      stepRace(race, autopilotInput(race.player, race.track), CONFIG.STEP, null);
    }
    race.screen = 'title';
    return { screen: SCREEN_TITLE, best: 0 };
  }
}
