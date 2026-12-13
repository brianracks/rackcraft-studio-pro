import { analyzeDrawingDimensions, type DrawingDimensionAnalysis } from "./import/drawing-dims.ts";
import { extractMeasurements, type ExtractedMeasurement } from "./import/measure.ts";
import type { SrcText } from "./import/types.ts";
import { recognizePlanText } from "./import/ocr.ts";
import { parseRackSpec, specHasDetail } from "./import/specs.ts";
import type { DigitizedSpecs } from "./types.ts";

/**
 * Rack spec digitizer — fully on-device.
 *
 * The Grackstudio original called a server function backed by an xAI key.
 * This static build has no server (and must never ship an API key to the
 * browser), so extraction runs locally instead: Tesseract OCR reads the
 * scan, then the same rack-spec parser used by floor-plan import pulls out
 * frame/beam/level/bay wording. Printed spec sheets and clear elevations
 * work well; handwriting is hit-or-miss, so results are shown for review
 * before anything is applied.
 */

const MANUFACTURER_PATTERNS: Array<[RegExp, string]> = [
  [/\bumh\b|universal/i, "UMH"],
  [/nucor|teardrop/i, "Nucor"],
  [/mecalux|interlake/i, "Mecalux"],
  [/unarco/i, "Unarco"],
  [/hannibal/i, "Hannibal"],
  [/ridg-?u-?rak/i, "Ridg-U-Rak"],
];

const DECKING_PATTERNS: Array<[RegExp, string]> = [
  [/wire\s*deck/i, "Wire Decking"],
  [/pallet\s*support/i, "Pallet Supports"],
  [/wood\s*deck/i, "Wood Decking"],
];

export type DigitizeResult =
  | {
      ok: true;
      specs: DigitizedSpecs;
      summary: string;
      measurements: ExtractedMeasurement[];
      analysis: DrawingDimensionAnalysis;
      source: string;
    }
  | { ok: false; error: string };

export async function digitizeRackSpec(input: {
  data: { imageDataUrl: string };
}): Promise<DigitizeResult> {
  const { texts, warning } = await recognizePlanText(input.data.imageDataUrl);
  if (texts.length === 0) {
    return {
      ok: false,
      error:
        warning ??
        "No text could be read from that scan. Try a sharper, straighter photo of a printed spec sheet.",
    };
  }
  return digitizeFromTexts(texts, "OCR");
}

/** Shared spec extraction from positioned words (PDF text layer and/or OCR). */
export function digitizeFromTexts(texts: SrcText[], source: string): DigitizeResult {

  // Reading order: top-to-bottom, left-to-right, so multi-word notes like
  // `42"x192" FRAME` stay together for the parser.
  const joined = [...texts]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((t) => t.text)
    .join(" ");

  const parsed = parseRackSpec(joined);
  const specs: DigitizedSpecs = {};
  if (parsed.frameHeightIn) specs.uprightHeight = parsed.frameHeightIn;
  if (parsed.frameDepthIn) specs.uprightDepth = parsed.frameDepthIn;
  if (parsed.beamLengthIn) specs.beamLength = parsed.beamLengthIn;
  if (parsed.bays) specs.baysPerRow = parsed.bays;
  if (parsed.multiplicity) {
    specs.numRows = parsed.multiplicity;
    specs.isDoubleRow = parsed.multiplicity >= 2;
  }
  if (parsed.beamCapacityLb) specs.beamCapacity = parsed.beamCapacityLb;
  if (parsed.elevationsIn && parsed.elevationsIn.length > 0) {
    specs.beamLevels = parsed.elevationsIn.map((height) => ({ height }));
  }
  for (const [pattern, name] of MANUFACTURER_PATTERNS) {
    if (pattern.test(joined)) {
      specs.manufacturer = name;
      break;
    }
  }
  for (const [pattern, name] of DECKING_PATTERNS) {
    if (pattern.test(joined)) {
      specs.deckingType = name;
      break;
    }
  }

  const analysis = analyzeDrawingDimensions(texts);
  const elevation = analysis.elevations[0];
  if (elevation) {
    if (!specs.uprightHeight && elevation.frameHeightIn)
      specs.uprightHeight = elevation.frameHeightIn;
    if (!specs.beamLength && elevation.beamLengthIn) specs.beamLength = elevation.beamLengthIn;
    if (!specs.uprightDepth && elevation.frameDepthIn)
      specs.uprightDepth = elevation.frameDepthIn;
    if (!specs.beamLevels && elevation.beamElevationsIn.length > 0)
      specs.beamLevels = elevation.beamElevationsIn.map((height) => ({ height }));
  }
  const manufacturers = MANUFACTURER_PATTERNS.filter(([pattern]) => pattern.test(joined)).map(
    ([, name]) => name,
  );
  const typeLabels = [...joined.matchAll(/type\s*([a-z])\s+rack\s+elevation/gi)].map(
    (match) => `Type ${match[1].toUpperCase()} elevation`,
  );

  if (
    !specHasDetail(parsed) &&
    !specs.manufacturer &&
    !specs.deckingType &&
    analysis.elevations.length === 0
  ) {
    const measurements = extractMeasurements(texts);
    if (measurements.length > 0) {
      const shown = measurements
        .slice(0, 6)
        .map(
          (measurement) =>
            `${measurement.feet.toFixed(1)}'${measurement.label ? ` ${measurement.label}` : ""}`,
        )
        .join(", ");
      return {
        ok: false,
        error: `Measurements were read (${shown}), but this looks like a layout drawing rather than a spec sheet. Import it from the Plan tab instead — the dimensions there set the scale. For frame/beam specs, scan the spec notes.`,
      };
    }
    return {
      ok: false,
      error:
        "Text was read, but no rack specs (frame, beam, levels, bays) were found in it. Try a scan that shows the spec notes, or set the values by hand in Specs.",
    };
  }

  const noteParts = [
    `Read on-device (${source}) — check the numbers before applying.`,
    manufacturers.length > 1 ? `Manufacturers on sheet: ${manufacturers.join(", ")}.` : null,
    typeLabels.length > 0 ? typeLabels.join("; ") + "." : null,
    analysis.elevations.length > 1
      ? `${analysis.elevations.length} elevations found; first applied below, others in measurements.`
      : null,
    analysis.unassigned.length > 0
      ? `Other dimensions: ${analysis.unassigned.slice(0, 8).map((m) => m.raw).join(", ")}.`
      : null,
  ].filter(Boolean);
  specs.notes = noteParts.join(" ");
  const summary = [
    specs.manufacturer,
    specs.uprightHeight ? `${specs.uprightHeight}" frame` : null,
    specs.beamLength ? `${specs.beamLength}" beams` : null,
    specs.baysPerRow ? `${specs.baysPerRow} bays` : null,
    specs.beamLevels ? `${specs.beamLevels.length} levels` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ok: true,
    specs,
    summary: summary || "Specs read from scan",
    measurements: analysis.measurements,
    analysis,
    source,
  };
}
