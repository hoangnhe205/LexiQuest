/**
 * Lightweight $Q-inspired Directional Stroke / Point-Cloud Matcher (Wave 38)
 * - 100% pure TypeScript, zero DOM dependencies.
 * - Resamples strokes to N=32 points, centers & uniformly scales while
 *   preserving aspect ratio (safe for pure horizontal / vertical strokes),
 *   and scores both bidirectional point-cloud distance AND stroke direction.
 */

export interface StrokePoint {
  x: number;
  y: number;
}

export interface StrokeMatchResult {
  score: number; // 0..100
  matched: boolean;
  directionSimilarity: number; // -1..1
  cloudDistance: number;
}

export interface StrokeTemplate {
  id: string;
  labelVi: string;
  labelEn: string;
  points: StrokePoint[];
}

export const DEFAULT_RESAMPLE_COUNT = 32;

export const BUILTIN_BRUSH_TEMPLATES: readonly StrokeTemplate[] = [
  {
    id: 'horizontal',
    labelVi: 'Nét Ngang (一)',
    labelEn: 'Horizontal (一)',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
  },
  {
    id: 'vertical',
    labelVi: 'Nét Sổ Dọc (丨)',
    labelEn: 'Vertical (丨)',
    points: [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
    ],
  },
  {
    id: 'slash_left',
    labelVi: 'Nét Phẩy Trái (丿)',
    labelEn: 'Left Fall (丿)',
    points: [
      { x: 80, y: 0 },
      { x: 40, y: 55 },
      { x: 0, y: 100 },
    ],
  },
  {
    id: 'slash_right',
    labelVi: 'Nét Mác Phải (㇏)',
    labelEn: 'Right Fall (㇏)',
    points: [
      { x: 0, y: 0 },
      { x: 45, y: 55 },
      { x: 95, y: 100 },
    ],
  },
  {
    id: 'hook_right',
    labelVi: 'Nét Ngang Sổ (フ)',
    labelEn: 'Horizontal-Vertical (フ)',
    points: [
      { x: 0, y: 0 },
      { x: 90, y: 0 },
      { x: 90, y: 100 },
    ],
  },
];

function distance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pathLength(points: readonly StrokePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distance(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Resamples a stroke polyline uniformly by arc length to `n` points.
 */
export function resampleStroke(
  rawPoints: readonly StrokePoint[],
  n = DEFAULT_RESAMPLE_COUNT
): StrokePoint[] {
  const targetN = Math.max(2, Math.floor(n));
  if (rawPoints.length === 0) return [];
  if (rawPoints.length === 1) {
    return Array.from({ length: targetN }, () => ({
      x: rawPoints[0].x,
      y: rawPoints[0].y,
    }));
  }

  const pts: StrokePoint[] = rawPoints.map((p) => ({ x: p.x, y: p.y }));
  const totalLen = pathLength(pts);
  if (totalLen <= 1e-6) {
    return Array.from({ length: targetN }, () => ({ x: pts[0].x, y: pts[0].y }));
  }

  const interval = totalLen / (targetN - 1);
  const newPoints: StrokePoint[] = [{ x: pts[0].x, y: pts[0].y }];
  let accumulated = 0;

  let i = 1;
  while (i < pts.length && newPoints.length < targetN) {
    const segLen = distance(pts[i - 1], pts[i]);
    if (accumulated + segLen >= interval) {
      const t = segLen > 1e-6 ? (interval - accumulated) / segLen : 0;
      const q: StrokePoint = {
        x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x),
        y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y),
      };
      newPoints.push(q);
      pts.splice(i, 0, q);
      accumulated = 0;
      i += 1;
    } else {
      accumulated += segLen;
      i += 1;
    }
  }

  const last = rawPoints[rawPoints.length - 1];
  while (newPoints.length < targetN) {
    newPoints.push({ x: last.x, y: last.y });
  }
  return newPoints.slice(0, targetN);
}

/**
 * Resamples, translates centroid to origin, and uniformly scales to fit inside [-0.5, 0.5]
 * while preserving stroke orientation and aspect ratio.
 */
export function normalizeStroke(
  rawPoints: readonly StrokePoint[],
  n = DEFAULT_RESAMPLE_COUNT
): StrokePoint[] {
  const resampled = resampleStroke(rawPoints, n);
  if (resampled.length === 0) return [];

  let cx = 0;
  let cy = 0;
  for (const p of resampled) {
    cx += p.x;
    cy += p.y;
  }
  cx /= resampled.length;
  cy /= resampled.length;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of resampled) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const scale = Math.max(maxX - minX, maxY - minY, 1e-6);
  return resampled.map((p) => ({
    x: (p.x - cx) / scale,
    y: (p.y - cy) / scale,
  }));
}

function greedyOneWayCloudDistance(
  source: readonly StrokePoint[],
  target: readonly StrokePoint[]
): number {
  const n = source.length;
  if (n === 0 || target.length === 0) return 2;
  const matched = new Array<boolean>(target.length).fill(false);
  let sum = 0;
  let count = 0;

  for (let i = 0; i < n; i += 1) {
    let bestDist = Infinity;
    let bestIdx = -1;
    for (let j = 0; j < target.length; j += 1) {
      if (matched[j]) continue;
      const d = distance(source[i], target[j]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = j;
      }
    }
    if (bestIdx >= 0) {
      matched[bestIdx] = true;
      sum += bestDist;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 2;
}

/**
 * Bidirectional $Q point-cloud distance between two normalized point clouds.
 */
export function computeBidirectionalCloudDistance(
  cloudA: readonly StrokePoint[],
  cloudB: readonly StrokePoint[]
): number {
  if (cloudA.length === 0 || cloudB.length === 0) return 2;
  const d1 = greedyOneWayCloudDistance(cloudA, cloudB);
  const d2 = greedyOneWayCloudDistance(cloudB, cloudA);
  return (d1 + d2) / 2;
}

/**
 * Cosine similarity between overall start→end vectors of two strokes (-1..1).
 * Rejects reversed or perpendicular strokes even if their point clouds overlap.
 */
export function computeStrokeDirectionCosine(
  a: readonly StrokePoint[],
  b: readonly StrokePoint[]
): number {
  if (a.length < 2 || b.length < 2) return 0;
  const ax = a[a.length - 1].x - a[0].x;
  const ay = a[a.length - 1].y - a[0].y;
  const bx = b[b.length - 1].x - b[0].x;
  const by = b[b.length - 1].y - b[0].y;
  const lenA = Math.hypot(ax, ay);
  const lenB = Math.hypot(bx, by);
  if (lenA <= 1e-6 || lenB <= 1e-6) return 0;
  return (ax * bx + ay * by) / (lenA * lenB);
}

/**
 * Matches a drawn stroke against a template stroke using $Q cloud similarity +
 * directional cosine similarity.
 */
export function matchStrokeAgainstTemplate(
  observed: readonly StrokePoint[],
  template: readonly StrokePoint[],
  n = DEFAULT_RESAMPLE_COUNT
): StrokeMatchResult {
  if (observed.length < 2 || template.length < 2) {
    return {
      score: 0,
      matched: false,
      directionSimilarity: 0,
      cloudDistance: 2,
    };
  }

  const normObs = normalizeStroke(observed, n);
  const normTpl = normalizeStroke(template, n);
  const cloudDistance = computeBidirectionalCloudDistance(normObs, normTpl);
  const directionSimilarity = computeStrokeDirectionCosine(normObs, normTpl);

  // Cloud score: 0 distance -> 100, >= 0.45 distance -> near 0
  const cloudScore = Math.max(0, Math.min(100, 100 - cloudDistance * 210));
  // Direction score: +1 -> 100, 0 -> 50, -1 -> 0
  const dirScore = Math.max(0, Math.min(100, (directionSimilarity + 1) * 50));

  // Weighted blend favoring both exact path shape and correct writing direction
  let combined = cloudScore * 0.55 + dirScore * 0.45;
  // Penalize clearly backwards strokes
  if (directionSimilarity < -0.2) {
    combined *= 0.45;
  }

  const score = Math.round(Math.max(0, Math.min(100, combined)));
  return {
    score,
    matched: score >= 65 && directionSimilarity >= 0.35,
    directionSimilarity: Math.round(directionSimilarity * 1000) / 1000,
    cloudDistance: Math.round(cloudDistance * 10000) / 10000,
  };
}

/**
 * Recognizes the closest built-in (or custom) brush gesture template.
 */
export function recognizeBrushGesture(
  observed: readonly StrokePoint[],
  templates: readonly StrokeTemplate[] = BUILTIN_BRUSH_TEMPLATES
): {
  template: StrokeTemplate;
  result: StrokeMatchResult;
} {
  let bestTemplate = templates[0];
  let bestResult: StrokeMatchResult = {
    score: -1,
    matched: false,
    directionSimilarity: 0,
    cloudDistance: 2,
  };

  for (const tpl of templates) {
    const res = matchStrokeAgainstTemplate(observed, tpl.points);
    if (res.score > bestResult.score) {
      bestResult = res;
      bestTemplate = tpl;
    }
  }

  return { template: bestTemplate, result: bestResult };
}
