import { CONFIG } from './config.js';

export function createTrack() {
  const pts = CONFIG.CONTROL_POINTS;
  const numSamples = 400;
  const samples = [];
  const n = pts.length;

  // Catmull-Rom evaluation
  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    return [x, y];
  }

  function catmullRomDerivative(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const dx = 0.5 * ((-p0[0] + p2[0]) + 2 * (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t + 3 * (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t2);
    const dy = 0.5 * ((-p0[1] + p2[1]) + 2 * (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t + 3 * (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t2);
    return [dx, dy];
  }

  // Generate raw curve points
  const rawPoints = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    const steps = Math.max(10, Math.floor(numSamples / n));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const [x, y] = catmullRom(p0, p1, p2, p3, t);
      const [dx, dy] = catmullRomDerivative(p0, p1, p2, p3, t);
      const angle = Math.atan2(dy, dx);
      rawPoints.push({ x, y, angle });
    }
  }

  // Compute cumulative distances
  const dists = [0];
  let totalLength = 0;
  for (let i = 0; i < rawPoints.length; i++) {
    const p1 = rawPoints[i];
    const p2 = rawPoints[(i + 1) % rawPoints.length];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    totalLength += d;
    dists.push(totalLength);
  }

  // Normalize samples with arc-length parameterization
  const samplesCount = 400;
  const trackSamples = [];
  for (let i = 0; i < samplesCount; i++) {
    const targetDist = (i / samplesCount) * totalLength;
    // Find segment
    let idx = 0;
    while (idx < dists.length - 1 && dists[idx + 1] <= targetDist) {
      idx++;
    }
    const d0 = dists[idx];
    const d1 = dists[idx + 1] || totalLength;
    const tSpan = d1 - d0;
    const localT = tSpan > 0 ? (targetDist - d0) / tSpan : 0;
    const ptA = rawPoints[idx % rawPoints.length];
    const ptB = rawPoints[(idx + 1) % rawPoints.length];

    // Lerp pos, angle
    const x = ptA.x + (ptB.x - ptA.x) * localT;
    const y = ptA.y + (ptB.y - ptA.y) * localT;
    // Handle angle wrap
    let aA = ptA.angle;
    let aB = ptB.angle;
    let diff = aB - aA;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    const angle = aA + diff * localT;

    trackSamples.push({ x, y, angle, distance: targetDist });
  }

  function pointAt(distance) {
    let d = distance % totalLength;
    if (d < 0) d += totalLength;
    // Binary search or interpolation
    let low = 0;
    let high = trackSamples.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (trackSamples[mid].distance <= d) {
        low = mid;
      } else {
        high = mid;
      }
    }
    const s1 = trackSamples[low];
    const s2 = trackSamples[high] || trackSamples[0];
    const span = s2.distance >= s1.distance ? s2.distance - s1.distance : (totalLength - s1.distance + s2.distance);
    const t = span > 0 ? (d - s1.distance) / span : 0;
    
    const x = s1.x + (s2.x - s1.x) * t;
    const y = s1.y + (s2.y - s1.y) * t;
    let diff = s2.angle - s1.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    const angle = s1.angle + diff * t;

    return { x, y, angle, distance: d };
  }

  function distanceToTrack(x, y) {
    let minDist = Infinity;
    let bestSample = trackSamples[0];
    let bestIdx = 0;

    // Coarse search
    for (let i = 0; i < trackSamples.length; i++) {
      const s = trackSamples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist) {
        minDist = distSq;
        bestSample = s;
        bestIdx = i;
      }
    }

    const dist = Math.sqrt(minDist);
    // Signed side: cross product of tangent and vector to point
    const tx = Math.cos(bestSample.angle);
    const ty = Math.sin(bestSample.angle);
    const vx = x - bestSample.x;
    const vy = y - bestSample.y;
    const cross = tx * vy - ty * vx;
    const side = cross >= 0 ? 1 : -1; // 1 for left, -1 for right (or vice versa)

    return {
      distance: dist,
      side,
      signedDistance: dist * side,
      trackDistance: bestSample.distance,
      sampleIndex: bestIdx
    };
  }

  const checkpoints = [
    { fraction: 0.25, distance: 0.25 * totalLength, index: 0 },
    { fraction: 0.50, distance: 0.50 * totalLength, index: 1 },
    { fraction: 0.75, distance: 0.75 * totalLength, index: 2 }
  ];

  const startPose = {
    x: trackSamples[0].x,
    y: trackSamples[0].y,
    angle: trackSamples[0].angle
  };

  return {
    points: trackSamples,
    length: totalLength,
    halfWidth: CONFIG.ROAD_HALF_WIDTH,
    pointAt,
    distanceToTrack,
    checkpoints,
    startPose
  };
}
