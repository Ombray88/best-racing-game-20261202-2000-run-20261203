import { CONFIG } from './config.js';
import { racePositions } from './race.js';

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

function getOrdinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function drawHud(ctx, race) {
  ctx.save();
  ctx.resetTransform();

  const player = race.player;
  const positions = racePositions(race);
  const playerPosEntry = positions.find(p => p.car === player);
  const place = playerPosEntry ? playerPosEntry.place : 1;

  // 1. Top-Left: Lap & Place
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  const lapNum = Math.min(CONFIG.LAPS, player.lap + 1);
  ctx.strokeText(`LAP ${lapNum}/${CONFIG.LAPS}`, 30, 45);
  ctx.fillText(`LAP ${lapNum}/${CONFIG.LAPS}`, 30, 45);

  ctx.font = 'bold 18px sans-serif';
  const placeStr = `${getOrdinal(place)} / 4`;
  ctx.strokeText(placeStr, 30, 72);
  ctx.fillText(placeStr, 30, 72);

  // 2. Top-Right: Speed & Speed Bar
  const speedKmh = Math.round(Math.abs(player.speed) * 0.36);
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'right';
  ctx.strokeText(`${speedKmh}`, 1220 - 70, 48);
  ctx.fillText(`${speedKmh}`, 1220 - 70, 48);

  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('km/h', 1250, 45);

  // Speed bar
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(1050, 60, 200, 10);
  const maxS = CONFIG.MAX_SPEED_ROAD * 0.36;
  const fillW = Math.min(200, (speedKmh / maxS) * 200);
  ctx.fillStyle = speedKmh > CONFIG.MAX_SPEED_ROAD * 0.36 * 0.8 ? '#e63946' : '#2a9d8f';
  ctx.fillRect(1050, 60, fillW, 10);

  // 3. Bottom-Left: Lap Times
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px sans-serif';
  const currentMs = race.screen === 'play' ? race.currentLapMs : 0;
  ctx.strokeText(`CURRENT: ${formatTime(currentMs)}`, 30, 640);
  ctx.fillText(`CURRENT: ${formatTime(currentMs)}`, 30, 640);

  const lastMs = player.lapTimes.length > 0 ? player.lapTimes[player.lapTimes.length - 1] : 0;
  ctx.font = '16px sans-serif';
  ctx.strokeText(`LAST:    ${formatTime(lastMs)}`, 30, 665);
  ctx.fillText(`LAST:    ${formatTime(lastMs)}`, 30, 665);

  ctx.fillStyle = '#e9c46a';
  ctx.strokeText(`BEST:    ${formatTime(race.bestLapMs)}`, 30, 690);
  ctx.fillText(`BEST:    ${formatTime(race.bestLapMs)}`, 30, 690);

  // 4. Centre-Top: Wrong Way Warning
  if (race.wrongWay) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillStyle = Math.floor(Date.now() / 200) % 2 === 0 ? '#e63946' : '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6;
    ctx.strokeText('WRONG WAY!', 640, 90);
    ctx.fillText('WRONG WAY!', 640, 90);
  }

  // 5. Bottom-Right: Minimap (200x140)
  const mapX = 1280 - 220;
  const mapY = 720 - 160;
  const mapW = 200;
  const mapH = 140;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  const trackPoints = race.track.points;
  if (trackPoints && trackPoints.length > 0) {
    // Find bounds of world
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < trackPoints.length; i++) {
      const pt = trackPoints[i];
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const wSpan = Math.max(1, maxX - minX);
    const hSpan = Math.max(1, maxY - minY);
    const scale = Math.min((mapW - 20) / wSpan, (mapH - 20) / hSpan);
    const offsetX = mapX + 10 + (mapW - 20 - wSpan * scale) / 2 - minX * scale;
    const offsetY = mapY + 10 + (mapH - 20 - hSpan * scale) / 2 - minY * scale;

    // Draw track line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < trackPoints.length; i++) {
      const pt = trackPoints[i];
      const px = pt.x * scale + offsetX;
      const py = pt.y * scale + offsetY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Draw cars on minimap
    const allCars = [race.player, ...race.opponents];
    for (let i = 0; i < allCars.length; i++) {
      const c = allCars[i];
      const cx = c.x * scale + offsetX;
      const cy = c.y * scale + offsetY;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(cx, cy, c === player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (c === player) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}
