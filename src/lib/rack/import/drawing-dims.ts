import { extractMeasurements, type ExtractedMeasurement } from "./measure.ts";
import type { SrcText } from "./types.ts";

/**
 * Interpret dimension strings on a rack layout drawing (PDF text layer or
 * OCR words, both with positions).
 *
 * Typical sheet (Brian's layouts): one or two rack elevations in a corner,
 * each with a frame-height callout (24'-0"), a beam-length callout (8'-0"),
 * a frame-depth callout (42"), and a vertical column of level-spacing
 * dimensions (64", 64", 52", 52", 24") whose cumulative sum approaches the
 * frame height. Plan dimensions elsewhere on the sheet are reported but not
 * forced into the spec.
 *
 * Everything here is a proposal for review-before-apply, never auto-applied.
 */

export interface ElevationProposal {
  frameHeightIn: number | null;
  beamLengthIn: number | null;
  frameDepthIn: number | null;
  /** Level spacing dimensions top-to-bottom as drawn. */
  levelSpacingsIn: number[];
  /** Cumulative beam elevations from the floor, ascending. */
  beamElevationsIn: number[];
  /** Mean x of the level-spacing column, in source text coordinates. */
  x: number;
}

export interface DrawingDimensionAnalysis {
  measurements: ExtractedMeasurement[];
  elevations: ElevationProposal[];
  /** Dimension strings not assigned to an elevation (plan dims etc.). */
  unassigned: ExtractedMeasurement[];
}

function unique(values: number[]): number[] {
  return [...new Set(values)];
}

export function analyzeDrawingDimensions(texts: SrcText[]): DrawingDimensionAnalysis {
  const measurements = extractMeasurements(texts);
  const assigned = new Set<ExtractedMeasurement>();

  // Level-spacing columns: inch dimensions sharing roughly the same x,
  // at least three deep, each a plausible level spacing.
  const spacingCandidates = measurements.filter(
    (m) => m.inches >= 18 && m.inches <= 96 && !/'/.test(m.raw),
  );
  const columns: ExtractedMeasurement[][] = [];
  for (const candidate of spacingCandidates) {
    const column = columns.find(
      (existing) => Math.abs(existing[0].x - candidate.x) <= 30,
    );
    if (column) column.push(candidate);
    else columns.push([candidate]);
  }
  const spacingColumns = columns
    .filter((column) => column.length >= 3)
    .map((column) => [...column].sort((a, b) => a.y - b.y))
    .sort((a, b) => a[0].x - b[0].x);

  const frameHeights = unique(
    measurements.filter((m) => m.inches >= 120 && m.inches <= 360).map((m) => m.inches),
  ).sort((a, b) => b - a);
  const beamLengths = unique(
    measurements
      .filter((m) => m.inches >= 48 && m.inches <= 168 && /'|ft/.test(m.raw))
      .map((m) => m.inches),
  );
  const depths = unique(
    measurements
      .filter((m) => m.inches >= 36 && m.inches <= 60 && !/'/.test(m.raw))
      .map((m) => m.inches),
  );

  const elevations: ElevationProposal[] = spacingColumns.map((column, index) => {
    for (const measurement of column) assigned.add(measurement);
    const spacings = column.map((m) => m.inches);
    const total = spacings.reduce((sum, value) => sum + value, 0);
    // Frame height: the callout closest to (but not under) the spacing sum,
    // else the tallest frame callout for the first elevation.
    const frameHeightIn =
      frameHeights.find((height) => height >= total && height - total <= 48) ??
      frameHeights[index] ??
      frameHeights[0] ??
      null;
    const beamElevationsIn: number[] = [];
    let cumulative = 0;
    for (const spacing of [...spacings].reverse()) {
      cumulative += spacing;
      if (frameHeightIn == null || cumulative < frameHeightIn) {
        beamElevationsIn.push(cumulative);
      }
    }
    return {
      x: column.reduce((sum, m) => sum + m.x, 0) / column.length,
      frameHeightIn,
      beamLengthIn: beamLengths[0] ?? null,
      frameDepthIn: depths[0] ?? null,
      levelSpacingsIn: spacings,
      beamElevationsIn,
    };
  });

  // Mark frame/beam/depth callouts as assigned when an elevation used them.
  if (elevations.length > 0) {
    for (const measurement of measurements) {
      if (
        elevations.some((elevation) => elevation.frameHeightIn === measurement.inches) ||
        beamLengths.includes(measurement.inches) ||
        depths.includes(measurement.inches)
      ) {
        assigned.add(measurement);
      }
    }
  }

  return {
    measurements,
    elevations,
    unassigned: measurements.filter((m) => !assigned.has(m)),
  };
}
