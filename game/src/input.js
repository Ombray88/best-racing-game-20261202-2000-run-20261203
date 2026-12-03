export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const keys = new Set();
  let clicked = false;

  const gameKeys = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyW', 'KeyS', 'KeyA', 'KeyD',
    'Space', 'KeyP', 'KeyR', 'Escape'
  ]);

  window.addEventListener('keydown', (e) => {
    if (gameKeys.has(e.code) || e.key === ' ' || e.key === 'p' || e.key === 'r' || e.key === 'P' || e.key === 'R') {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.key) keys.add(`Key:${e.key.toLowerCase()}`);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.key) keys.delete(`Key:${e.key.toLowerCase()}`);
  });

  if (canvas) {
    canvas.addEventListener('click', () => {
      clicked = true;
    });
  }

  return {
    direction() {
      let steer = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('Key:a')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD') || keys.has('Key:d')) steer += 1;
      return steer;
    },
    throttle() {
      let t = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW') || keys.has('Key:w')) t += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS') || keys.has('Key:s')) t -= 1;
      return t;
    },
    takeActions() {
      let mask = 0;
      if (keys.has('Space') || keys.has('Enter') || keys.has('Key: ') || keys.has('Key:enter') || clicked) {
        mask |= ACTION_CONFIRM;
        clicked = false;
      }
      if (keys.has('KeyP') || keys.has('Escape') || keys.has('Key:p') || keys.has('Key:escape')) {
        mask |= ACTION_PAUSE;
      }
      if (keys.has('KeyR') || keys.has('Key:r')) {
        mask |= ACTION_RESTART;
      }
      return mask;
    },
    isDown(code) {
      return keys.has(code);
    }
  };
}
