import {
  CATALOG_DATA,
  CATALOG_PRICE_DATE,
  CATALOG_PRICE_SOURCE,
  type CatalogDataEntry,
  type CatalogSection,
} from "./catalog-data.ts";

export { CATALOG_PRICE_DATE, CATALOG_PRICE_SOURCE };
export type { CatalogDataEntry, CatalogSection };

/**
 * Single source of truth for Source 4's CBOS pallet-rack catalog: SKUs,
 * purchase-list costs, and retail prices. Generated data lives in
 * `catalog-data.ts`; this module answers "what is the CBOS SKU / price for
 * these dimensions?" so the standalone app quotes the same numbers as the hub.
 */

const BY_SKU = new Map<string, CatalogDataEntry>(
  CATALOG_DATA.map((entry) => [entry.sku.trim().toUpperCase(), entry]),
);

const SECTION_ORDER: CatalogSection[] = ["upright", "beam", "wireDeck", "supportBar", "rowSpacer", "anchor", "endOfAisle", "bollard", "guardRail", "accessories"];

export function catalogEntry(sku: string | null | undefined): CatalogDataEntry | undefined {
  if (!sku) return undefined;
  return BY_SKU.get(sku.trim().toUpperCase());
}

/** CBOS retail price for a SKU, or null when the SKU is unknown or unpriced. */
export function catalogRetail(sku: string | null | undefined): number | null {
  return catalogEntry(sku)?.retail ?? null;
}

/** CBOS purchase-list cost for a SKU, or null when the SKU is unknown or unpriced. */
export function catalogCost(sku: string | null | undefined): number | null {
  return catalogEntry(sku)?.cost ?? null;
}

export function catalogDescription(sku: string | null | undefined): string | null {
  const text = catalogEntry(sku)?.description;
  return text ? text : null;
}

const EPS = 0.01;

function same(a: number, b: number) {
  return Math.abs(a - b) < EPS;
}

export function findUprightSku(heightIn: number, depthIn: number): string | null {
  const hit = CATALOG_DATA.find(
    (entry) =>
      entry.section === "upright" &&
      entry.height != null &&
      entry.depth != null &&
      same(entry.height, heightIn) &&
      same(entry.depth, depthIn),
  );
  return hit?.sku ?? null;
}

export function findBeamSku(lengthIn: number, faceInches: number, pins?: number): string | null {
  const candidates = CATALOG_DATA.filter(
    (entry) =>
      entry.section === "beam" &&
      entry.lengthIn != null &&
      entry.faceIn != null &&
      same(entry.lengthIn, lengthIn) &&
      same(entry.faceIn, faceInches),
  );
  if (candidates.length === 0) return null;
  let pool = candidates;
  if (pins != null && Number.isFinite(pins)) {
    const exact = pool.filter((entry) => entry.pins === pins);
    if (exact.length > 0) pool = exact;
  }
  // Prefer the 4-pin beam (the app's default connector), then 3-pin.
  const fourPin = pool.filter((entry) => entry.pins === 4);
  if (fourPin.length > 0) {
    pool = fourPin;
  } else {
    const threePin = pool.filter((entry) => entry.pins === 3);
    if (threePin.length > 0) pool = threePin;
  }
  // Same length/face/pins can exist in 13 and 14 gauge; default to 14 gauge.
  const prefer14 = pool.find((entry) => entry.gauge === 14);
  return (prefer14 ?? pool[0])?.sku ?? null;
}

export function findWireDeckSku(depthIn: number, widthIn = 46): string | null {
  const hit = CATALOG_DATA.find(
    (entry) =>
      entry.section === "wireDeck" &&
      entry.depth != null &&
      entry.widthIn != null &&
      same(entry.depth, depthIn) &&
      same(entry.widthIn, widthIn),
  );
  return hit?.sku ?? null;
}

export type DeckingKind = "wire" | "palletSupport" | "wood" | "open" | "other";

export function findDeckingSku(kind: DeckingKind, depthIn: number, widthIn = 46): string | null {
  if (kind === "wire") return findWireDeckSku(depthIn, widthIn);
  if (kind === "palletSupport") {
    const hit = CATALOG_DATA.find(
      (entry) => entry.section === "supportBar" && entry.depth != null && same(entry.depth, depthIn),
    );
    return hit?.sku ?? null;
  }
  return null;
}

export function findSupportBarSku(depthIn: number): string | null {
  return findDeckingSku("palletSupport", depthIn);
}

export function findRowSpacerSku(lengthIn: number): string | null {
  const hit = CATALOG_DATA.find(
    (entry) =>
      entry.section === "rowSpacer" &&
      entry.lengthIn != null &&
      same(entry.lengthIn, lengthIn),
  );
  return hit?.sku ?? null;
}

/** Double-sided end-of-aisle protector for the frame depth (42" / 48"). */
export function findEndProtectorSku(depthIn: number): string | null {
  const hit = CATALOG_DATA.find(
    (entry) =>
      entry.section === "endOfAisle" &&
      entry.hand === "double" &&
      entry.depth != null &&
      same(entry.depth, depthIn),
  );
  return hit?.sku ?? null;
}

export const ANCHOR_SKU = "HILKH-EZ1/2X4-1/2";
export const COLUMN_PROTECTOR_SKU = "CCP12";
/** 4" carbon-steel 42" bollard; the default safety bollard. */
export const BOLLARD_SKU = "BBPCS442";

export function guardRailPostSku(doubleRail: boolean): string {
  return doubleRail ? "CS-2" : "CS-1";
}

export function guardRailRailSku(lengthFt: number): string {
  return `GR-${Math.round(lengthFt)}`;
}

export function catalogBySection(section: CatalogSection): CatalogDataEntry[] {
  return CATALOG_DATA.filter((entry) => entry.section === section);
}

export { SECTION_ORDER };
