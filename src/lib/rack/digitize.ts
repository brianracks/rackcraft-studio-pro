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
  [/hannibal/i, "Hannibal"],
  [/ridg-?u-?rak/i, "Ridg-U-Rak"],
];

const DECKING_PATTERNS: Array<[RegExp, string]> = [
  [/wire\s*deck/i, "Wire Decking"],
  [/pallet\s*support/i, "Pallet Supports"],
  [/wood\s*deck/i, "Wood Decking"],
];

export type DigitizeResult =
  | { ok: true; specs: DigitizedSpecs; summary: string }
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

  if (!specHasDetail(parsed) && !specs.manufacturer && !specs.deckingType) {
    return {
      ok: false,
      error:
        "Text was read, but no rack specs (frame, beam, levels, bays) were found in it. Try a scan that shows the spec notes, or set the values by hand in Specs.",
    };
  }

  specs.notes = "Read on-device from your scan — check the numbers before applying.";
  const summary = [
    specs.manufacturer,
    specs.uprightHeight ? `${specs.uprightHeight}" frame` : null,
    specs.beamLength ? `${specs.beamLength}" beams` : null,
    specs.baysPerRow ? `${specs.baysPerRow} bays` : null,
    specs.beamLevels ? `${specs.beamLevels.length} levels` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return { ok: true, specs, summary: summary || "Specs read from scan" };
}
