import {
  ANCHOR_SKU,
  COLUMN_PROTECTOR_SKU,
  catalogEntry,
  findBeamSku,
  findDeckingSku,
  findEndProtectorSku,
  findRowSpacerSku,
  findUprightSku,
  type DeckingKind,
} from "./catalog.ts";
import type { ConfigGroup, PartCatalog, PartKey, PartNumberSource } from "./types.ts";
import { DEFAULT_PART_NUMBERS } from "./types.ts";

/**
 * BOM part numbers resolve to Source 4's CBOS catalog SKUs:
 *
 * - Upright frame: NF{height}-{depth}-… (e.g. NF096-42-1533-0805S3H45)
 * - Step beam: NB{length}-{face}-{gauge}-{pins}P (e.g. NB096-40-16-4P)
 * - Wire deck: NWDS{depth}46-316-… (e.g. NWDS4246-316-6254-WF15)
 * - Row spacer: RS12 / NRS08 / RS18
 *
 * When the CBOS catalog does not carry a size, the app falls back to its own
 * legacy pattern (UP-96-42, BM-96-40, WD-4246-FL, RS-12-HD) so every size
 * still gets a sensible number.
 *
 * Part numbers have a source: `auto` numbers follow the selected dimensions
 * (and the CBOS catalog); `manual` numbers typed by the user are kept exactly
 * as entered, including when the component is resized. Prices behave the same
 * way: `catalog` prices follow the CBOS retail list for the SKU on the row;
 * `manual` prices are anchored to steel weight and scale with the part.
 */

export const BEAM_PROFILE_DEFAULT = "55";
export const DECK_WIDTH_DEFAULT = "46";
export const DECK_STYLE_DEFAULT = "FL";
export const SPACER_DUTY_DEFAULT = "HD";

/** Part numbers used by builds before the CBOS catalog (and by older saved designs). */
export const LEGACY_DEFAULT_PART_NUMBERS: PartCatalog = {
  upright: "UP-192-42",
  beam: "BM-144-55",
  wireDeck: "WD-4246-FL",
  rowSpacer: "RS-12-HD",
  anchor: "ANC-12-4",
  safetyPin: "PIN-U-LOCK",
  columnProtector: "CP-12-BOOT",
  endProtector: "EAP-42",
};

export const ALL_AUTO_PART_NUMBER_SOURCES: Record<PartKey, PartNumberSource> = {
  upright: "auto",
  beam: "auto",
  wireDeck: "auto",
  rowSpacer: "auto",
  anchor: "auto",
  safetyPin: "auto",
  columnProtector: "auto",
  endProtector: "auto",
};

const PART_KEYS: PartKey[] = [
  "upright",
  "beam",
  "wireDeck",
  "rowSpacer",
  "anchor",
  "safetyPin",
  "columnProtector",
  "endProtector",
];

type SizedGroup = Pick<
  ConfigGroup,
  | "uprightHeight"
  | "uprightDepth"
  | "beamLength"
  | "rowSpacerLength"
  | "partNumbers"
  | "deckingType"
  | "beamLevels"
  | "partNumberSource"
>;

type PartNumberGroup = SizedGroup;

function wholeInches(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  return String(Math.round(value));
}

export function uprightPartNumber(height: number, depth: number): string {
  return `UP-${Math.round(height)}-${Math.round(depth)}`;
}

export function beamPartNumber(length: number, profile: string): string {
  return `BM-${Math.round(length)}-${profile}`;
}

export function wireDeckPartNumber(depth: number, width: string, style: string): string {
  const d = Math.round(depth);
  if (d >= 10 && d <= 99 && /^\d{2,3}$/.test(width)) return `WD-${d}${width}-${style}`;
  return `WD-${d}-${width}-${style}`;
}

export function rowSpacerPartNumber(length: number, duty: string): string {
  return `RS-${Math.round(length)}-${duty}`;
}

function parseBeam(value: string): { length: number; profile: string } | null {
  const match = /^BM-(\d+)-([A-Za-z0-9]+)$/.exec(value.trim());
  if (!match) return null;
  return { length: Number(match[1]), profile: match[2] };
}

function parseUpright(value: string): { height: number; depth: number } | null {
  const match = /^UP-(\d+)-(\d+)$/.exec(value.trim());
  if (!match) return null;
  return { height: Number(match[1]), depth: Number(match[2]) };
}

function parseDeck(value: string): { depth: number; width: string; style: string } | null {
  const separated = /^WD-(\d+)-(\d+)-([A-Za-z0-9]+)$/.exec(value.trim());
  if (separated) {
    return { depth: Number(separated[1]), width: separated[2], style: separated[3] };
  }
  const catalog = /^WD-(\d{2})(\d{2,3})-([A-Za-z0-9]+)$/.exec(value.trim());
  if (!catalog) return null;
  return { depth: Number(catalog[1]), width: catalog[2], style: catalog[3] };
}

function parseSpacer(value: string): { length: number; duty: string } | null {
  const match = /^RS-(\d+)-([A-Za-z0-9]+)$/.exec(value.trim());
  if (!match) return null;
  return { length: Number(match[1]), duty: match[2] };
}

function deckingKind(deckingType: ConfigGroup["deckingType"] | undefined): DeckingKind {
  switch (deckingType) {
    case "Wire Decking":
    case "ProDeck (Punched Steel)":
      return "wire";
    case "Pallet Supports":
      return "palletSupport";
    case "Wood Decking":
      return "wood";
    case "Open":
      return "open";
    default:
      return "other";
  }
}

/** Face height (inches) the beam rows are currently using. */
function currentBeamFace(group: Pick<ConfigGroup, "partNumbers" | "beamLevels">): number {
  const entry = catalogEntry(group.partNumbers?.beam);
  if (entry?.section === "beam" && entry.faceIn != null) return entry.faceIn;
  const parsed = parseBeam(group.partNumbers?.beam ?? "");
  if (parsed) {
    const code = Number(parsed.profile);
    if (Number.isFinite(code) && code >= 20 && code <= 80) return code / 10;
  }
  const fromLevel = Number.parseFloat(group.beamLevels?.[0]?.faceHeight ?? "");
  return Number.isFinite(fromLevel) && fromLevel > 0 ? fromLevel : 4;
}

function pinsFromText(pinType: string | undefined): number | null {
  const match = /^(\d+)\s*P$/i.exec((pinType ?? "").trim());
  return match ? Number(match[1]) : null;
}

/** Connector pins for a beam face: matching level first, then the catalog/default 4-pin. */
function currentBeamPins(
  group: Pick<ConfigGroup, "partNumbers" | "beamLevels">,
  faceInches?: number,
): number {
  const levels = group.beamLevels ?? [];
  if (faceInches != null) {
    const match = levels.find(
      (level) => Math.abs((Number.parseFloat(level.faceHeight) || 0) - faceInches) < 0.01,
    );
    const pins = pinsFromText(match?.pinType);
    if (pins != null) return pins;
  }
  const entry = catalogEntry(group.partNumbers?.beam);
  if (entry?.section === "beam" && entry.pins != null) return entry.pins;
  for (const level of levels) {
    const pins = pinsFromText(level.pinType);
    if (pins != null) return pins;
  }
  return 4;
}

function currentDeckWidth(group: Pick<ConfigGroup, "partNumbers">): string {
  const entry = catalogEntry(group.partNumbers?.wireDeck);
  if (entry?.widthIn != null) return String(entry.widthIn);
  return parseDeck(group.partNumbers?.wireDeck ?? "")?.width ?? DECK_WIDTH_DEFAULT;
}

/** Auto upright number for the group's current frame size. */
export function autoUprightPartNumber(
  group: Pick<ConfigGroup, "uprightHeight" | "uprightDepth">,
): string {
  const height = wholeInches(group.uprightHeight);
  const depth = wholeInches(group.uprightDepth);
  if (height == null || depth == null) return "";
  return (
    findUprightSku(group.uprightHeight, group.uprightDepth) ??
    uprightPartNumber(group.uprightHeight, group.uprightDepth)
  );
}

/** Auto beam number for a length + face, preferring the CBOS SKU. */
export function autoBeamPartNumber(
  group: Pick<ConfigGroup, "partNumbers" | "beamLevels" | "beamLength">,
  lengthIn = group.beamLength,
  faceInches = currentBeamFace(group),
  pins = currentBeamPins(group, faceInches),
): string {
  const length = wholeInches(lengthIn);
  if (length == null) return "";
  return (
    findBeamSku(lengthIn, faceInches, pins) ??
    beamPartNumber(lengthIn, String(Math.round(faceInches * 10)))
  );
}

/** Auto deck number for the group's depth + decking type. */
export function autoWireDeckPartNumber(
  group: Pick<ConfigGroup, "uprightDepth" | "partNumbers" | "deckingType">,
): string {
  const depth = wholeInches(group.uprightDepth);
  if (depth == null) return "";
  const width = currentDeckWidth(group);
  const style = parseDeck(group.partNumbers?.wireDeck ?? "")?.style ?? DECK_STYLE_DEFAULT;
  const widthIn = Number(width);
  const sku = findDeckingSku(
    deckingKind(group.deckingType),
    group.uprightDepth,
    Number.isFinite(widthIn) ? widthIn : 46,
  );
  if (sku) return sku;
  return wireDeckPartNumber(group.uprightDepth, width, style);
}

/** Auto row-spacer number for the flue gap. */
export function autoRowSpacerPartNumber(
  group: Pick<ConfigGroup, "rowSpacerLength" | "partNumbers">,
): string {
  const length = wholeInches(group.rowSpacerLength || 12);
  if (length == null) return "";
  const duty = parseSpacer(group.partNumbers?.rowSpacer ?? "")?.duty ?? SPACER_DUTY_DEFAULT;
  return findRowSpacerSku(group.rowSpacerLength || 12) ?? rowSpacerPartNumber(group.rowSpacerLength || 12, duty);
}

/** True when the stored number is a legacy auto-pattern number (not custom text). */
function matchesLegacyPattern(key: PartKey, value: string): boolean {
  switch (key) {
    case "upright":
      return parseUpright(value) != null;
    case "beam":
      return parseBeam(value) != null;
    case "wireDeck":
      return parseDeck(value) != null;
    case "rowSpacer":
      return parseSpacer(value) != null;
    default:
      return false;
  }
}

/**
 * Sources for a design saved before part-number sources existed. Numbers that
 * look auto-generated (or equal a default) are treated as auto so they follow
 * the catalog; anything hand-typed is treated as manual and preserved.
 */
export function inferPartNumberSources(
  partNumbers?: Partial<PartCatalog>,
): Partial<Record<PartKey, PartNumberSource>> {
  const sources: Partial<Record<PartKey, PartNumberSource>> = {};
  for (const key of PART_KEYS) {
    const value = (partNumbers?.[key] ?? "").trim();
    if (!value) {
      sources[key] = "auto";
      continue;
    }
    const isDefault =
      value === LEGACY_DEFAULT_PART_NUMBERS[key] || value === DEFAULT_PART_NUMBERS[key];
    sources[key] = isDefault || matchesLegacyPattern(key, value) ? "auto" : "manual";
  }
  return sources;
}

function isManualSource(group: Pick<ConfigGroup, "partNumberSource">, key: PartKey): boolean {
  return group.partNumberSource?.[key] === "manual";
}

/** Whether a number is the auto number for the group's current size. */
export function isAutoPartNumber(
  group: SizedGroup,
  key: PartKey,
  value: string,
): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return autoPartNumberFor(group, key).toUpperCase() === trimmed.toUpperCase();
}

/** Auto number for one part key at the group's current size. */
export function autoPartNumberFor(
  group: PartNumberGroup,
  key: PartKey,
): string {
  const current = group.partNumbers?.[key] ?? "";
  switch (key) {
    case "upright":
      return autoUprightPartNumber(group) || current;
    case "beam":
      return autoBeamPartNumber(group) || current;
    case "wireDeck":
      return autoWireDeckPartNumber(group) || current;
    case "rowSpacer":
      return autoRowSpacerPartNumber(group) || current;
    case "anchor":
      return ANCHOR_SKU;
    case "columnProtector":
      return COLUMN_PROTECTOR_SKU;
    case "endProtector":
      return findEndProtectorSku(group.uprightDepth) ?? current;
    case "safetyPin":
      return current;
  }
}

function resolveAuto(
  group: SizedGroup,
  key: PartKey,
  current: string,
): string {
  const auto = autoPartNumberFor(group, key);
  return auto || current;
}

/** Align sized part numbers with the group, keeping manual numbers as entered. */
export function refreshPartNumbers(group: SizedGroup, _prev?: SizedGroup): PartCatalog {
  const current = group.partNumbers ?? ({} as PartCatalog);
  const sources = group.partNumberSource ?? inferPartNumberSources(current);
  const out: PartCatalog = { ...current };
  for (const key of PART_KEYS) {
    const isManual = sources[key] === "manual";
    const value = current[key] ?? "";
    if (isManual) {
      out[key] = value;
      continue;
    }
    const auto = resolveAuto(group, key, value);
    out[key] = auto || value;
  }
  return out;
}

export function bomPartNumber(group: ConfigGroup, key: PartKey): string {
  return refreshPartNumbers(group)[key] ?? "";
}

/**
 * Part number for one beam spec (length × face). A manual beam number stays
 * as entered; otherwise the CBOS SKU for that length/face/pins is used.
 */
export function beamSpecPartNumber(
  group: Pick<ConfigGroup, "partNumbers" | "beamLevels" | "partNumberSource" | "beamLength" | "deckingType" | "uprightHeight" | "uprightDepth" | "rowSpacerLength">,
  lengthIn: number,
  faceInches: number,
): string {
  const current = group.partNumbers?.beam ?? "";
  if (isManualSource(group, "beam")) return current;
  return autoBeamPartNumber(group, lengthIn, faceInches);
}
