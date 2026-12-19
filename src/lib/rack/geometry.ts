import { inferPartNumberSources, refreshPartNumbers } from "./part-numbers.ts";
import { resolveBay, rowLengthIn, sanitizeBayOverrides } from "./bay-config.ts";
import {
  alignUnitPrices,
  isLegacyAutoAnchor,
  LEGACY_DEFAULT_UNIT_PRICES,
  SIZED_PART_KEYS,
} from "./steel.ts";
import type {
  ConfigGroup,
  PalletCapacity,
  PriceSourceMode,
  RowLayout,
  RowMultiplicity,
} from "./types.ts";
import { DEFAULT_PART_NUMBERS, DEFAULT_UNIT_PRICES, GROUP_COLORS } from "./types.ts";

export function palletsPerBay(beamLength: number): number {
  return beamLength >= 144 ? 3 : 2;
}

export function getRowMultiplicity(group: ConfigGroup): RowMultiplicity {
  if (group.rowMultiplicity) {
    return Math.max(1, Math.min(4, group.rowMultiplicity)) as RowMultiplicity;
  }
  return group.isDoubleRow ? 2 : 1;
}

export function rowFootprint(
  group: ConfigGroup,
  rowIndex = 0,
): { lengthFt: number; depthFt: number } {
  const lengthFt = rowLengthIn(group, rowIndex) / 12;
  const frameDepthFt = group.uprightDepth / 12;
  const flueFt = (group.rowSpacerLength || 12) / 12;
  const mult = getRowMultiplicity(group);
  const depthFt = mult * frameDepthFt + (mult - 1) * flueFt;
  return { lengthFt, depthFt };
}

export function groupPalletPositions(group: ConfigGroup): number {
  const faces = getRowMultiplicity(group);
  const rows = Math.max(1, Math.round(group.numRows) || 1);
  const bays = Math.max(1, Math.round(group.baysPerRow) || 1);
  let total = 0;
  for (let r = 0; r < rows; r++) {
    for (let b = 0; b < bays; b++) {
      const bay = resolveBay(group, r, b);
      total += faces * palletsPerBay(bay.beamLength) * (bay.beamLevels.length + 1);
    }
  }
  return total;
}

export function calculateCapacity(
  groups: ConfigGroup[],
  activeGroupId: string,
): PalletCapacity {
  let activeGroup = 0;
  let visibleTotal = 0;
  let allTotal = 0;
  for (const group of groups) {
    const n = groupPalletPositions(group);
    allTotal += n;
    if (group.id === activeGroupId) activeGroup = n;
    if (group.visibleInFloorPlan !== false) visibleTotal += n;
  }
  return { activeGroup, visibleTotal, allTotal };
}

export function ensureRowLayouts(
  groups: ConfigGroup[],
  aisleWFt: number,
): ConfigGroup[] {
  return groups.map((group, groupIdx) => {
    const { depthFt } = rowFootprint(group);
    const startYFt = 15 + groupIdx * 28;
    const existing = group.rowLayouts ?? [];
    const next: RowLayout[] = [];
    for (let r = 0; r < group.numRows; r++) {
      const prev = existing[r];
      if (prev) {
        next.push({ ...prev, id: prev.id || `R${r + 1}` });
      } else {
        next.push({
          id: `R${r + 1}`,
          xFt: 15,
          yFt: startYFt + r * (depthFt + aisleWFt),
          rotation: 0,
        });
      }
    }
    return { ...group, rowLayouts: next };
  });
}

export function nextGroupId(groups: ConfigGroup[]): string {
  let max = 0;
  for (const g of groups) {
    const n = Number.parseInt(g.id.replace(/\D/g, ""), 10);
    if (Number.isFinite(n)) max = Math.max(max, n);
  }
  return `G${max + 1}`;
}

export function colorForIndex(index: number): string {
  return GROUP_COLORS[index % GROUP_COLORS.length] ?? GROUP_COLORS[0];
}

export function hydrateGroup(raw: ConfigGroup, index: number): ConfigGroup {
  const multiplicity: RowMultiplicity = raw.rowMultiplicity
    ? (Math.max(1, Math.min(4, raw.rowMultiplicity)) as RowMultiplicity)
    : raw.isDoubleRow
      ? 2
      : 1;
  return {
    ...raw,
    colorAccent: raw.colorAccent || colorForIndex(index),
    visibleInFloorPlan: raw.visibleInFloorPlan !== false,
    rowMultiplicity: multiplicity,
    isDoubleRow: multiplicity >= 2,
    bayOverrides: sanitizeBayOverrides(raw),
    hasColumnProtectors: raw.hasColumnProtectors === true,
    hasEndProtectors: raw.hasEndProtectors === true,
    ...pricedGroup(raw),
  };
}

function pricedGroup(
  raw: ConfigGroup,
): Pick<ConfigGroup, "partNumbers" | "unitPrices" | "priceAnchors" | "partNumberSource" | "priceSource"> {
  const mergedPartNumbers = {
    ...DEFAULT_PART_NUMBERS,
    ...raw.partNumbers,
  };
  const partNumberSource = raw.partNumberSource ?? inferPartNumberSources(raw.partNumbers);

  // Designs saved before the CBOS catalog have no priceSource. Keep prices the
  // user edited (manual anchors / non-default fixed prices); migrate default
  // prices to the catalog retail.
  let priceSource = raw.priceSource;
  if (!priceSource) {
    priceSource = {};
    const rawPrices = raw.unitPrices ?? ({} as ConfigGroup["unitPrices"]);
    for (const key of SIZED_PART_KEYS) {
      if (typeof rawPrices[key] !== "number") continue;
      const legacyAnchor = isLegacyAutoAnchor(raw, key);
      priceSource[key] = legacyAnchor ? "catalog" : "manual";
    }
    for (const key of ["anchor", "safetyPin", "columnProtector", "endProtector"] as const) {
      const stored = rawPrices[key];
      if (typeof stored !== "number") continue;
      const untouched =
        Math.abs(stored - LEGACY_DEFAULT_UNIT_PRICES[key]) < 0.005 ||
        Math.abs(stored - DEFAULT_UNIT_PRICES[key]) < 0.005;
      priceSource[key] = untouched ? ("catalog" as PriceSourceMode) : ("manual" as PriceSourceMode);
    }
  }

  const withSources: ConfigGroup = {
    ...raw,
    partNumbers: mergedPartNumbers,
    partNumberSource,
    priceSource,
    unitPrices: {
      ...DEFAULT_UNIT_PRICES,
      ...raw.unitPrices,
    },
  };
  const partNumbers = refreshPartNumbers(withSources);
  const priced = alignUnitPrices({ ...withSources, partNumbers });
  return {
    partNumbers,
    unitPrices: priced.unitPrices,
    priceAnchors: priced.priceAnchors,
    partNumberSource,
    priceSource,
  };
}
