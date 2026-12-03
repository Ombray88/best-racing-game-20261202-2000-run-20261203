import { CONFIG } from './config.js';
import { createRandom } from './random.js';
import { racePositions } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function formatTime(ms) {
  if (ms == null || isNaN(ms) || ms <= 0) return '--:--.---';
  const totalSec = ms / 1000;
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  const millis = Math.floor(ms % 1000);
  const sStr = s < 10 ? '0' + s : s;
  const mStr = millis.toString().padStart(3, '0');
  return `${m}:${sStr}.${mStr}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rngSand = createRandom(7);
  const rngRocks = createRandom(42);

  // Precompute sand speckles
  const speckles = [];
  for (let i = 0; i < 400; i++) {
    speckles.push({
      x: rngSand.range(0, CONFIG.WORLD_WIDTH),
      y: rngSand.range(0, CONFIG.WORLD_HEIGHT),
      r: rngSand.range(1.5, 4),
      color: rngSand.next() > 0.5 ? '#c48944' : '#e6b36e'
    });
  }

  // Precompute rock clusters
  const rocks = [];
  let attempts = 0;
  // We need track reference to check distance, but track is created per race.
  // We can generate rocks relative to track or generate fixed rock positions and filter when track is available,
  // or pass track during draw/init. Let's initialize rocks once track is known or generate standard canyon scenery.
  // Actually, we can generate rock candidate positions across the world.
  const candidateRocks = [];
  for (let i = 0; i < 180; i++) {
    candidateRocks.push({
      x: rngRocks.range(50, CONFIG.WORLD_WIDTH - 50),
      y: rngRocks.range(50, CONFIG.WORLD_HEIGHT - 50),
      r: rngRocks.range(16, 42)
    });
  }

  let initializedRocks = false;

  function initRocks(track) {
    if (initializedRocks) return;
    for (let i = 0; i < candidateRocks.length; i++) {
      const r = candidateRocks[i];
      const info = track.distanceToTrack(r.x, r.y);
      if (info.distance > 130) {
        rocks.push(r);
      }
    }
    initializedRocks = true;
  }

  return {
    draw(race, currentScreen, bestMs) {
      const track = race.track;
      initRocks(track);

      const player = race.player;

      // Camera position: center on player with lookahead velocity*0.25
      const vx = player.vx * 0.25;
      const vy = player.vy * 0.25;
      const targetCamX = player.x + vx;
      const targetCamY = player.y + vy;

      // Clamp camera so view never shows outside world rect expanded by 200 (or world bounds)
      const halfW = CONFIG.CANVAS_WIDTH / 2;
      const halfH = CONFIG.CANVAS_HEIGHT / 2;
      const camX = Math.max(halfW - 200, Math.min(CONFIG.WORLD_WIDTH - halfW + 200, targetCamX));
      const camY = Math.max(halfH - 200, Math.min(CONFIG.WORLD_HEIGHT - halfH + 200, targetCamY));

      ctx.save();
      ctx.fillStyle = CONFIG.COLORS.SAND;
      ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

      ctx.save();
      ctx.translate(halfW - camX, halfH - camY);

      // 1. Sand background speckles
      for (let i = 0; i < speckles.length; i++) {
        const s = speckles[i];
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }

      // 2. Canyon rock clusters
      for (let i = 0; i < rocks.length; i++) {
        const rock = rocks[i];
        ctx.fillStyle = CONFIG.COLORS.ROCK;
        ctx.beginPath();
        ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5c3a23';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // 3. Track asphalt centerline polyline
      const pts = track.points;
      ctx.strokeStyle = CONFIG.COLORS.ASPHALT;
      ctx.lineWidth = CONFIG.ROAD_HALF_WIDTH * 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();

      // 4. Curb blocks & white edge lines
      // Draw curb blocks every ~90px along track
      let curbDist = 0;
      const curbStep = 90;
      while (curbDist < track.length) {
        const p1 = track.pointAt(curbDist);
        const p2 = track.pointAt(curbDist + 15);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len > 0) {
          const nx = -dy / len;
          const ny = dx / len;
          const hw = track.halfWidth;

          // Left and right curbs
          const isRed = Math.floor(curbDist / curbStep) % 2 === 0;
          ctx.fillStyle = isRed ? CONFIG.COLORS.CURB_DARK : CONFIG.COLORS.CURB_LIGHT;

          // Left curb block
          ctx.save();
          ctx.translate(p1.x + nx * hw, p1.y + ny * hw);
          ctx.rotate(p1.angle);
          ctx.fillRect(-8, -6, 16, 12);
          ctx.restore();

          // Right curb block
          ctx.save();
          ctx.translate(p1.x - nx * hw, p1.y - ny * hw);
          ctx.rotate(p1.angle);
          ctx.fillRect(-8, -6, 16, 12);
          ctx.restore();
        }
        curbDist += curbStep;
      }

      // White edge dashed lines
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.setLineDash([20, 20]);

      // Left edge line
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        const x = p.x + nx * (track.halfWidth - 4);
        const y = p.y + ny * (track.halfWidth - 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();

      // Right edge line
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        const x = p.x - nx * (track.halfWidth - 4);
        const y = p.y - ny * (track.halfWidth - 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]); // Reset line dash

      // 5. Start/Finish checkered line at distance 0
      const startP = track.pointAt(0);
      ctx.save();
      ctx.translate(startP.x, startP.y);
      ctx.rotate(startP.angle);
      const bandWidth = 20;
      const roadW = track.halfWidth * 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-bandWidth / 2, -roadW / 2, bandWidth, roadW);
      ctx.fillStyle = '#111111';
      const squareSize = 10;
      for (let bx = -bandWidth / 2; bx < bandWidth / 2; bx += squareSize) {
        for (let by = -roadW / 2; by < roadW / 2; by += squareSize) {
          if ((Math.floor((bx + bandWidth/2)/squareSize) + Math.floor((by + roadW/2)/squareSize)) % 2 === 0) {
            ctx.fillRect(bx, by, squareSize, squareSize);
          }
        }
      }
      ctx.restore();

      // 6. Checkpoint markers at 25%, 50%, 75%
      const cpDistances = [0.25, 0.50, 0.75];
      for (let i = 0; i < cpDistances.length; i++) {
        const cpP = track.pointAt(track.length * cpDistances[i]);
        ctx.save();
        ctx.translate(cpP.x, cpP.y);
        ctx.rotate(cpP.angle);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(-4, -track.halfWidth, 8, track.halfWidth * 2);
        ctx.restore();
      }

      // 7. Skid marks & dust particles for all cars
      const allCars = [race.player, ...race.opponents];
      for (let i = 0; i < allCars.length; i++) {
        const c = allCars[i];
        if (c.skidMarks) {
          for (let s = 0; s < c.skidMarks.length; s++) {
            const sm = c.skidMarks[s];
            ctx.save();
            ctx.translate(sm.x, sm.y);
            ctx.rotate(sm.angle);
            ctx.fillStyle = `rgba(20, 20, 20, ${sm.life * 0.4})`;
            ctx.fillRect(-10, -8, 20, 16);
            ctx.restore();
          }
        }
        if (c.dustParticles) {
          for (let d = 0; d < c.dustParticles.length; d++) {
            const dp = c.dustParticles[d];
            ctx.fillStyle = `rgba(217, 160, 91, ${dp.life * 0.7})`;
            ctx.beginPath();
            ctx.arc(dp.x, dp.y, dp.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 8. Draw Cars
      for (let i = 0; i < allCars.length; i++) {
        const c = allCars[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);

        // Car body (rounded rect 34x18)
        ctx.fillStyle = c.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-17, -9, 34, 18, 5);
        ctx.fill();
        ctx.stroke();

        // Roof stripe or detail
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-6, -3, 12, 6);

        // Windshield
        ctx.fillStyle = 'rgba(20, 20, 30, 0.8)';
        ctx.fillRect(2, -7, 6, 14);

        // White number disc
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-4, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}`, -4, 0);

        ctx.restore();
      }

      ctx.restore(); // restore camera transform

      // 9. Screens Overlay
      ctx.save();
      ctx.resetTransform();

      if (currentScreen === SCREEN_TITLE) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        ctx.textAlign = 'center';
        ctx.font = 'bold 64px sans-serif';
        ctx.fillStyle = '#e63946';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 6;
        ctx.strokeText('CANYON RUSH GP', 640, 200);
        ctx.fillText('CANYON RUSH GP', 640, 200);

        ctx.font = 'italic 24px sans-serif';
        ctx.fillStyle = '#e9c46a';
        ctx.fillText('3 laps. Desert canyon. No brakes on the brave.', 640, 260);

        ctx.font = 'bold 18px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('CONTROLS: Arrow Keys / WASD to Steer & Accelerate | P / Esc to Pause | R to Restart', 640, 360);

        if (bestMs !== null && bestMs > 0) {
          ctx.font = 'bold 22px sans-serif';
          ctx.fillStyle = '#2a9d8f';
          ctx.fillText(`BEST LAP: ${formatTime(bestMs)}`, 640, 440);
        }

        ctx.font = 'bold 28px sans-serif';
        ctx.fillStyle = Math.floor(Date.now() / 300) % 2 === 0 ? '#e9c46a' : '#ffffff';
        ctx.fillText('Press SPACE or Click to Race', 640, 540);
      } else if (currentScreen === SCREEN_COUNTDOWN) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 120px sans-serif';
        ctx.fillStyle = '#e63946';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 8;
        const tVal = Math.ceil(race.countdownT);
        const tText = tVal > 0 ? `${tVal}` : 'GO!';
        ctx.strokeText(tText, 640, 380);
        ctx.fillText(tText, 640, 380);
      } else if (currentScreen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        ctx.textAlign = 'center';
        ctx.font = 'bold 54px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 6;
        ctx.strokeText('PAUSED', 640, 320);
        ctx.fillText('PAUSED', 640, 320);

        ctx.font = 'bold 22px sans-serif';
        ctx.fillStyle = '#e9c46a';
        ctx.fillText('Press P or ESC to Resume, R to Restart', 640, 400);
      } else if (currentScreen === SCREEN_OVER) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        ctx.textAlign = 'center';
        ctx.font = 'bold 54px sans-serif';
        ctx.fillStyle = '#e63946';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 6;
        ctx.strokeText('RACE COMPLETE', 640, 180);
        ctx.fillText('RACE COMPLETE', 640, 180);

        const positions = racePositions(race);
        const playerPosEntry = positions.find(p => p.car === race.player);
        const place = playerPosEntry ? playerPosEntry.place : 1;
        const placeNames = ['1st', '2nd', '3rd', '4th'];
        const placeStr = placeNames[place - 1] || `${place}th`;

        ctx.font = 'bold 36px sans-serif';
        ctx.fillStyle = '#e9c46a';
        ctx.strokeText(`Final Place: ${placeStr}`, 640, 260);
        ctx.fillText(`Final Place: ${placeStr}`, 640, 260);

        ctx.font = '24px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`Total Time: ${formatTime(race.totalMs)}`, 640, 330);
        ctx.fillText(`Best Lap: ${formatTime(race.bestLapMs)}`, 640, 375);

        // Results table of all 4 cars
        ctx.font = 'bold 18px sans-serif';
        ctx.fillStyle = '#cccccc';
        ctx.fillText('LEADERBOARD', 640, 440);

        ctx.font = '16px sans-serif';
        for (let i = 0; i < positions.length; i++) {
          const entry = positions[i];
          const isPlayer = entry.car === race.player;
          ctx.fillStyle = isPlayer ? '#e63946' : '#ffffff';
          const name = isPlayer ? 'You (Player)' : `Opponent ${i}`;
          const timeText = entry.car.finished ? formatTime(entry.car.totalMs || race.totalMs) : `Lap ${entry.car.lap + 1}`;
          ctx.fillText(`${entry.place}. ${name} - ${timeText}`, 640, 480 + i * 30);
        }

        ctx.font = 'bold 22px sans-serif';
        ctx.fillStyle = '#2a9d8f';
        ctx.fillText('Press R to Race Again', 640, 620);
      }

      ctx.restore();
    }
  };
}
