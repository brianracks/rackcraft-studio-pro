import type { ChainLinkFence, PlanPoint } from "./types.ts";

/**
 * Chain-link fence runs drawn on the floor plan, modeled on interior walls.
 * Post rule (industry standard): line posts at most 10 ft on center, with a
 * terminal (end/corner) post at every run end and direction change.
 */
export const FENCE_MIN_HEIGHT_FT = 4;
export const FENCE_MAX_HEIGHT_FT = 12;
export const FENCE_HEIGHT_OPTIONS = [4, 5, 6, 7, 8, 9, 10, 11, 12];
export const FENCE_POST_SPACING_FT = 10;
export const FENCE_TOP_RAIL_LENGTH_FT = 21;
export const FENCE_DEFAULT_HEIGHT_FT = 8;

export function normalizeFenceHeight(heightFt: number): number {
  if (!Number.isFinite(heightFt)) return FENCE_DEFAULT_HEIGHT_FT;
  return Math.min(FENCE_MAX_HEIGHT_FT, Math.max(FENCE_MIN_HEIGHT_FT, Math.round(heightFt)));
}

function dist(a: PlanPoint, b: PlanPoint): number {
  return Math.hypot(a.xFt - b.xFt, a.yFt - b.yFt);
}

export interface FencePost {
  point: PlanPoint;
  kind: "line" | "terminal";
}

export interface FenceLayout {
  lengthFt: number;
  linePosts: number;
  terminalPosts: number;
  /** Top rail pieces: 21 ft lengths, rounded up per run. */
  topRailPieces: number;
  posts: FencePost[];
}

/**
 * Posts for one fence run. Every vertex (both ends plus each corner) gets a
 * terminal post, counted once; each segment then gets enough evenly spaced
 * line posts that no span exceeds FENCE_POST_SPACING_FT.
 */
export function fenceLayout(points: PlanPoint[]): FenceLayout {
  const posts: FencePost[] = [];
  let lengthFt = 0;
  let linePosts = 0;
  if (points.length < 2) {
    return { lengthFt: 0, linePosts: 0, terminalPosts: 0, topRailPieces: 0, posts };
  }
  for (let i = 0; i < points.length; i++) {
    posts.push({ point: points[i], kind: "terminal" });
    if (i === points.length - 1) break;
    const a = points[i];
    const b = points[i + 1];
    const segLen = dist(a, b);
    lengthFt += segLen;
    const spans = Math.max(1, Math.ceil(segLen / FENCE_POST_SPACING_FT - 1e-9));
    for (let s = 1; s < spans; s++) {
      const t = s / spans;
      posts.push({
        point: { xFt: a.xFt + (b.xFt - a.xFt) * t, yFt: a.yFt + (b.yFt - a.yFt) * t },
        kind: "line",
      });
      linePosts++;
    }
  }
  return {
    lengthFt,
    linePosts,
    terminalPosts: points.length,
    topRailPieces: lengthFt > 0 ? Math.ceil(lengthFt / FENCE_TOP_RAIL_LENGTH_FT - 1e-9) : 0,
    posts,
  };
}

export interface FenceBomTotals {
  heightFt: number;
  /** Fabric quantity: linear feet at this height, rounded up to whole feet. */
  fabricLf: number;
  linePosts: number;
  terminalPosts: number;
  topRailPieces: number;
}

/** Aggregate fence quantities by height for the BOM. */
export function fenceBomTotals(fences: ChainLinkFence[]): FenceBomTotals[] {
  const byHeight = new Map<number, FenceBomTotals & { rawLf: number }>();
  for (const fence of fences) {
    const layout = fenceLayout(fence.points);
    if (layout.lengthFt <= 0) continue;
    const heightFt = normalizeFenceHeight(fence.heightFt);
    const entry =
      byHeight.get(heightFt) ??
      { heightFt, fabricLf: 0, rawLf: 0, linePosts: 0, terminalPosts: 0, topRailPieces: 0 };
    entry.rawLf += layout.lengthFt;
    entry.linePosts += layout.linePosts;
    entry.terminalPosts += layout.terminalPosts;
    entry.topRailPieces += layout.topRailPieces;
    byHeight.set(heightFt, entry);
  }
  return [...byHeight.values()]
    .sort((a, b) => a.heightFt - b.heightFt)
    .map(({ rawLf, ...rest }) => ({ ...rest, fabricLf: Math.ceil(rawLf - 1e-9) }));
}

function readPoint(raw: unknown): PlanPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const point = raw as Partial<PlanPoint>;
  if (typeof point.xFt !== "number" || typeof point.yFt !== "number") return null;
  if (!Number.isFinite(point.xFt) || !Number.isFinite(point.yFt)) return null;
  return { xFt: point.xFt, yFt: point.yFt };
}

export function sanitizeChainLinkFences(raw: unknown): ChainLinkFence[] {
  if (!Array.isArray(raw)) return [];
  const fences: ChainLinkFence[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const fence = item as Partial<ChainLinkFence>;
    if (typeof fence.id !== "string" || fence.id.trim() === "") continue;
    if (!Array.isArray(fence.points)) continue;
    const points = fence.points.map(readPoint).filter((p): p is PlanPoint => p !== null);
    if (points.length < 2) continue;
    fences.push({
      id: fence.id,
      points,
      heightFt: normalizeFenceHeight(
        typeof fence.heightFt === "number" ? fence.heightFt : FENCE_DEFAULT_HEIGHT_FT,
      ),
    });
  }
  return fences;
}

export interface FenceSegmentHit {
  fenceId: string;
  segment: number;
  distanceFt: number;
}

/** Nearest fence segment within tolerance, for tap selection. */
export function hitChainLinkSegment(
  point: PlanPoint,
  fences: ChainLinkFence[],
  toleranceFt: number,
): FenceSegmentHit | null {
  let best: FenceSegmentHit | null = null;
  for (const fence of fences) {
    for (let i = 1; i < fence.points.length; i++) {
      const a = fence.points[i - 1];
      const b = fence.points[i];
      const dx = b.xFt - a.xFt;
      const dy = b.yFt - a.yFt;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = Math.max(
        0,
        Math.min(1, ((point.xFt - a.xFt) * dx + (point.yFt - a.yFt) * dy) / len2),
      );
      const distanceFt = dist(point, { xFt: a.xFt + t * dx, yFt: a.yFt + t * dy });
      if (distanceFt <= toleranceFt && (!best || distanceFt < best.distanceFt)) {
        best = { fenceId: fence.id, segment: i - 1, distanceFt };
      }
    }
  }
  return best;
}
