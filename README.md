# Canyon Rush GP

Canyon Rush GP is an original top-down desert-canyon circuit racer featuring 3 intense laps, 4 competitive cars, dynamic checkpoints at 25%, 50%, and 75% of each lap, best-lap timing tracking, rubber-banding opponents, and realistic off-road slowdown mechanics.

## Controls

| Key | Action |
| :--- | :--- |
| Up / W | Accelerate |
| Down / S | Brake / Reverse |
| Left / Right or A / D | Steer |
| Space | Start Game |
| P | Pause Game |
| R | Restart Race |

## How to Run

1. Run the static server:
   ```bash
   node serve.ts
   ```
2. Open your browser at:
   `http://localhost:8080`

### Screenshot Scenes
Append query parameters to trigger specific screenshot states:
- `http://localhost:8080/?shot=start`
- `http://localhost:8080/?shot=play`
- `http://localhost:8080/?shot=end`

## File Map

- `main.ts`: TypeScript entry point runner.
- `vendor/makefun-game.ts`: Makefun game wrapper / helper framework.
- `game/index.html`: Main HTML container and canvas layout.
- `game/src/config.js`: Game configuration constants and tuning parameters.
- `game/src/random.js`: Pseudorandom number generator for track/opponent variety.
- `game/src/input.js`: Keyboard input handling and state tracking.
- `game/src/track.js`: Canyon circuit geometry, checkpoints, and off-road boundary detection.
- `game/src/car.js`: Player vehicle physics, steering, acceleration, and collision logic.
- `game/src/opponents.js`: AI opponent behaviors, rubber-banding, and navigation.
- `game/src/race.js`: Race loop, lap counting, checkpoint validation, and state machine.
- `game/src/render.js`: Canvas rendering engine for track, cars, and particle effects.
- `game/src/hud.js`: Heads-up display rendering for speed, lap, timing, and position.
- `game/src/audio.js`: Web Audio API sound effects and engine drone generator.
- `game/src/shots.js`: Automated screenshot and scene state triggers.
- `game/src/main.js`: Browser-side game initialization and loop orchestrator.

## License

MIT License.
