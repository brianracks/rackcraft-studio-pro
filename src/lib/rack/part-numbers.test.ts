import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  autoPartNumberFor,
  beamSpecPartNumber,
  bomPartNumber,
  LEGACY_DEFAULT_PART_NUMBERS,
  refreshPartNumbers,
} from "./part-numbers.ts";
import type { ConfigGroup, PartCatalog, PriceCatalog } from "./types.ts";

const prices: PriceCatalog = {
  upright: 185,
  beam: 48.5,
  wireDeck: 22,
  rowSpacer: 8.5,
  anchor: 3.25,
  safetyPin: 0.75,
  columnProtector: 28,
  endProtector: 185,
};

const legacyCatalog: PartCatalog = {
  upright: "UP-96-42",
  beam: "BM-96-40",
  wireDeck: "WD-4246-FL",
  rowSpacer: "RS-12-HD",
  anchor: "ANC-12-4",
  safetyPin: "PIN-U-LOCK",
  columnProtector: "CP-12-BOOT",
  endProtector: "EAP-42",
};

function group(overrides: Partial<ConfigGroup> = {}): ConfigGroup {
  return {
    id: "A1",
    name: "A1",
    manufacturer: "UMH",
    visibleInFloorPlan: true,
    colorAccent: "#2d8a4e",
    numRows: 2,
    baysPerRow: 2,
    isDoubleRow: false,
    rowMultiplicity: 1,
    rowSpacerLength: 12,
    uprightHeight: 96,
    uprightDepth: 42,
    basePlate: '5"x8" (4 holes)',
    uprightColor: "#1b6b38",
    beamLength: 96,
    beamCapacity: 5000,
    beamColor: "#e65100",
    deckingType: "Wire Decking",
    hasColumnProtectors: true,
    hasEndProtectors: false,
    rowLayouts: [],
    beamLevels: [
      { height: 48, faceHeight: '4"', pinType: "4P", description: "Level 1" },
      { height: 96, faceHeight: '4"', pinType: "4P", description: "Level 2" },
    ],
    partNumbers: { ...legacyCatalog },
    unitPrices: { ...prices },
    ...overrides,
  };
}

describe("sized part numbers", () => {
  const a1 = group();

  it("resolves the A1 starter to the CBOS catalog SKUs", () => {
    const numbers = refreshPartNumbers(a1);
    assert.equal(numbers.upright, "NF096-42-1533-0805S3H45");
    assert.equal(numbers.beam, "NB096-40-16-4P");
    assert.equal(numbers.wireDeck, "NWDS4246-316-6254-WF15");
    assert.equal(numbers.rowSpacer, "RS12");
    assert.equal(numbers.anchor, "HILKH-EZ1/2X4-1/2");
    assert.equal(numbers.safetyPin, "PIN-U-LOCK");
    assert.equal(numbers.columnProtector, "CCP12");
    assert.equal(numbers.endProtector, "RP-42-MD");
    // Refreshing numbers does not rewrite prices by itself.
    assert.equal(a1.unitPrices.beam, 48.5);
    assert.equal(a1.unitPrices.upright, 185);
  });

  it("follows CBOS part numbers as sizes change", () => {
    const taller = { ...a1, uprightHeight: 144 };
    assert.equal(refreshPartNumbers(taller, a1).upright, "NF144-42-1533-0805S3H45");
    const wider = { ...a1, uprightDepth: 48 };
    assert.equal(refreshPartNumbers(wider, a1).wireDeck, "NWDS4846-316-6254");
    const narrowerFlue = { ...a1, rowSpacerLength: 8 };
    assert.equal(refreshPartNumbers(narrowerFlue, a1).rowSpacer, "NRS08");
  });

  it("falls back to the legacy pattern when the size is not in the catalog", () => {
    const narrow = { ...a1, uprightHeight: 120, uprightDepth: 24 };
    const numbers = refreshPartNumbers(narrow, a1);
    assert.equal(numbers.upright, "UP-120-24");
    assert.equal(numbers.wireDeck, "WD-2446-FL");
    const shortBeam = { ...a1, beamLength: 72 };
    assert.equal(refreshPartNumbers(shortBeam, a1).beam, "BM-72-40");

    const customBeam = {
      ...a1,
      beamLength: 144,
      partNumbers: { ...a1.partNumbers, beam: "BM-144-55" },
    };
    const next = { ...customBeam, beamLength: 120 };
    assert.equal(refreshPartNumbers(next, customBeam).beam, "BM-120-55");
  });

  it("picks the 4-pin gauge-14 beam SKU for a 144 x 6 face", () => {
    const g = {
      ...a1,
      beamLength: 144,
      partNumbers: { ...a1.partNumbers, beam: "NB096-40-16-4P" },
      beamLevels: [{ height: 96, faceHeight: '6"', pinType: "4P", description: "L1" }],
    };
    assert.equal(beamSpecPartNumber(g, 144, 6), "NB144-60-14-4P");
  });

  it("keeps a manual part number as entered when the component is resized", () => {
    const manual = {
      ...a1,
      partNumberSource: { beam: "manual" as const, upright: "manual" as const },
      partNumbers: { ...a1.partNumbers, beam: "ACME-BEAM", upright: "FRAME-9" },
    };
    assert.equal(refreshPartNumbers(manual).beam, "ACME-BEAM");
    assert.equal(refreshPartNumbers(manual).upright, "FRAME-9");

    const longer = { ...manual, beamLength: 108 };
    assert.equal(refreshPartNumbers(longer, manual).beam, "ACME-BEAM");
    assert.equal(refreshPartNumbers(longer, manual).upright, "FRAME-9");

    const taller = { ...manual, uprightHeight: 144 };
    assert.equal(refreshPartNumbers(taller, manual).upright, "FRAME-9");
    assert.equal(refreshPartNumbers(taller, manual).beam, "ACME-BEAM");
  });

  it("keeps a custom number from an older saved design on resize", () => {
    // Saved before partNumberSource existed: non-pattern text is treated as manual.
    const saved = group({
      partNumbers: { ...legacyCatalog, beam: "ACME-BEAM", upright: "FRAME-9" },
    });
    assert.equal(refreshPartNumbers(saved).beam, "ACME-BEAM");
    assert.equal(refreshPartNumbers(saved).upright, "FRAME-9");

    const longer = { ...saved, beamLength: 108 };
    assert.equal(refreshPartNumbers(longer, saved).beam, "ACME-BEAM");
    const taller = { ...saved, uprightHeight: 144 };
    assert.equal(refreshPartNumbers(taller, saved).upright, "FRAME-9");
  });

  it("keeps a hand-edited profile suffix on the next length change", () => {
    const edited = { ...a1, partNumbers: { ...a1.partNumbers, beam: "BM-96-55" } };
    const next = { ...edited, beamLength: 72 };
    assert.equal(refreshPartNumbers(next, edited).beam, "BM-72-55");
  });

  it("corrects stale size tokens on load and keeps a custom number", () => {
    const saved = group({
      uprightDepth: 30,
      beamLength: 72,
      rowSpacerLength: 8,
      partNumbers: {
        ...legacyCatalog,
        upright: "UP-96-42",
        beam: "SPECIAL",
        wireDeck: "WD-4246-FL",
        rowSpacer: "RS-12-HD",
      },
      unitPrices: { ...prices, beam: 61 },
    });
    const loaded = refreshPartNumbers(saved);
    assert.equal(loaded.upright, "NF096-30-1533-0805S3H45");
    assert.equal(loaded.beam, "SPECIAL");
    assert.equal(loaded.wireDeck, "WD-3046-FL");
    assert.equal(loaded.rowSpacer, "NRS08");
    assert.equal(loaded.anchor, "HILKH-EZ1/2X4-1/2");
    assert.equal(saved.unitPrices.beam, 61);
  });

  it("returns a manual number from beamSpecPartNumber and auto otherwise", () => {
    const manualBeam = {
      ...a1,
      partNumberSource: { beam: "manual" as const },
      partNumbers: { ...a1.partNumbers, beam: "SHOP-BEAM" },
    };
    assert.equal(beamSpecPartNumber(manualBeam, 144, 6), "SHOP-BEAM");
    assert.equal(bomPartNumber(group(), "beam"), "NB096-40-16-4P");
  });

  it("reports the auto number for one part key", () => {
    assert.equal(autoPartNumberFor(a1, "upright"), "NF096-42-1533-0805S3H45");
    assert.equal(autoPartNumberFor(a1, "anchor"), "HILKH-EZ1/2X4-1/2");
    assert.equal(LEGACY_DEFAULT_PART_NUMBERS.columnProtector, "CP-12-BOOT");
  });
});
