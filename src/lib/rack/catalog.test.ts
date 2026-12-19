import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ANCHOR_SKU,
  BOLLARD_SKU,
  CATALOG_PRICE_SOURCE,
  COLUMN_PROTECTOR_SKU,
  catalogCost,
  catalogEntry,
  catalogRetail,
  findBeamSku,
  findEndProtectorSku,
  findRowSpacerSku,
  findUprightSku,
  findWireDeckSku,
  guardRailPostSku,
  guardRailRailSku,
} from "./catalog.ts";
import { computeBom } from "./bom.ts";
import { DEMO_GROUPS } from "./defaults.ts";
import { hydrateGroup } from "./geometry.ts";
import { referenceWeightLb, setPriceAnchor } from "./steel.ts";
import { DEFAULT_PART_NUMBERS, DEFAULT_UNIT_PRICES } from "./types.ts";

describe("CBOS catalog", () => {
  it("looks up SKUs case-insensitively with cost and retail", () => {
    const entry = catalogEntry("nf096-42-1533-0805s3h45");
    assert.equal(entry?.sku, "NF096-42-1533-0805S3H45");
    assert.equal(catalogCost("NF096-42-1533-0805S3H45"), 86.2);
    assert.equal(catalogRetail("NF096-42-1533-0805S3H45"), 123);
    assert.equal(catalogEntry("NOT-A-SKU"), undefined);
    assert.equal(catalogRetail("NOT-A-SKU"), null);
    assert.match(CATALOG_PRICE_SOURCE, /CBOS price list/);
  });

  it("finds the SKU for dimensions, with legacy fallback when absent", () => {
    assert.equal(findUprightSku(96, 42), "NF096-42-1533-0805S3H45");
    assert.equal(findUprightSku(144, 42), "NF144-42-1533-0805S3H45");
    assert.equal(findUprightSku(120, 24), null);
    assert.equal(findBeamSku(96, 4, 4), "NB096-40-16-4P");
    assert.equal(findBeamSku(96, 4, 3), "NB096-40-16-3P");
    assert.equal(findBeamSku(144, 6, 4), "NB144-60-14-4P");
    assert.equal(findBeamSku(72, 4, 4), null);
    assert.equal(findWireDeckSku(42, 46), "NWDS4246-316-6254-WF15");
    assert.equal(findWireDeckSku(36, 46), "NWDS3646-314-6254");
    assert.equal(findRowSpacerSku(8), "NRS08");
    assert.equal(findEndProtectorSku(42), "RP-42-MD");
    assert.equal(findEndProtectorSku(48), "RP-48-MD");
    assert.equal(guardRailPostSku(false), "CS-1");
    assert.equal(guardRailPostSku(true), "CS-2");
    assert.equal(guardRailRailSku(8), "GR-8");
    assert.equal(catalogRetail(BOLLARD_SKU), 229);
  });

  it("defaults match the catalog", () => {
    assert.equal(DEFAULT_PART_NUMBERS.upright, "NF096-42-1533-0805S3H45");
    assert.equal(DEFAULT_PART_NUMBERS.beam, "NB096-40-16-4P");
    assert.equal(DEFAULT_PART_NUMBERS.anchor, ANCHOR_SKU);
    assert.equal(DEFAULT_PART_NUMBERS.columnProtector, COLUMN_PROTECTOR_SKU);
    assert.equal(DEFAULT_PART_NUMBERS.endProtector, "RP-42-MD");
    assert.equal(DEFAULT_UNIT_PRICES.upright, 123);
    assert.equal(DEFAULT_UNIT_PRICES.beam, 35.17);
    assert.equal(DEFAULT_UNIT_PRICES.wireDeck, 26.15);
    assert.equal(DEFAULT_UNIT_PRICES.rowSpacer, 6.73);
    assert.equal(DEFAULT_UNIT_PRICES.columnProtector, 45);
    assert.equal(DEFAULT_UNIT_PRICES.endProtector, 175.71);
  });

  it("prices a hydrated A1 design from the CBOS retail list", () => {
    const g = hydrateGroup(structuredClone(DEMO_GROUPS[0]), 0);
    const { lines, grandTotal } = computeBom([g]);
    const byType = (type: string) => lines.find((line) => line.type === type);

    const upright = byType("Upright Frame");
    const beam = byType("Step Beam");
    const deck = byType("Wire Decking");
    const anchor = byType("Floor Concrete Anchor");
    const protector = byType("Column Base Guard");

    assert.equal(upright?.partNo, "NF096-42-1533-0805S3H45");
    assert.equal(upright?.unitPrice, 123);
    assert.equal(upright?.catalogCost, 86.2);
    assert.equal(upright?.priceSource, "catalog");
    assert.equal(beam?.partNo, "NB096-40-16-4P");
    assert.equal(beam?.unitPrice, 35.17);
    assert.equal(beam?.catalogCost, 24.21);
    assert.equal(deck?.partNo, "NWDS4246-316-6254-WF15");
    assert.equal(deck?.unitPrice, 26.15);
    assert.equal(anchor?.unitPrice, 3.25);
    assert.equal(protector?.unitPrice, 45);
    // 6×123 + 16×35.17 + 16×26.15 + 12×3.25 + 6×45
    assert.equal(grandTotal, 2028.12);
  });

  it("migrates an older saved design to catalog SKUs and prices", () => {
    const legacy = {
      ...structuredClone(DEMO_GROUPS[0]),
      partNumbers: {
        upright: "UP-96-42",
        beam: "BM-96-40",
        wireDeck: "WD-4246-FL",
        rowSpacer: "RS-12-HD",
        anchor: "ANC-12-4",
        safetyPin: "PIN-U-LOCK",
        columnProtector: "CP-12-BOOT",
        endProtector: "EAP-42",
      },
      unitPrices: {
        upright: 185,
        beam: 48.5,
        wireDeck: 22,
        rowSpacer: 8.5,
        anchor: 3.25,
        safetyPin: 0.75,
        columnProtector: 28,
        endProtector: 185,
      },
      partNumberSource: undefined,
      priceSource: undefined,
      priceAnchors: undefined,
    };
    const g = hydrateGroup(legacy, 0);
    assert.equal(g.partNumbers.upright, "NF096-42-1533-0805S3H45");
    assert.equal(g.partNumbers.beam, "NB096-40-16-4P");
    assert.equal(g.partNumbers.columnProtector, "CCP12");
    assert.equal(g.unitPrices.upright, 123);
    assert.equal(g.unitPrices.beam, 35.17);
    assert.equal(g.priceSource?.upright, "catalog");
    assert.equal(g.partNumberSource?.upright, "auto");
  });

  it("keeps a hand-edited price from an older saved design as manual", () => {
    const legacy = {
      ...structuredClone(DEMO_GROUPS[0]),
      partNumbers: {
        upright: "UP-96-42",
        beam: "BM-96-40",
        wireDeck: "WD-4246-FL",
        rowSpacer: "RS-12-HD",
        anchor: "ANC-12-4",
        safetyPin: "PIN-U-LOCK",
        columnProtector: "CP-12-BOOT",
        endProtector: "EAP-42",
      },
      unitPrices: {
        upright: 200,
        beam: 48.5,
        wireDeck: 22,
        rowSpacer: 8.5,
        anchor: 3.25,
        safetyPin: 0.75,
        columnProtector: 28,
        endProtector: 185,
      },
      // setPriceAnchor() used to record an edited price as a custom anchor.
      priceAnchors: { upright: { price: 200, weightLb: referenceWeightLb("upright") } },
      partNumberSource: undefined,
      priceSource: undefined,
    };
    const g = hydrateGroup(legacy, 0);
    assert.equal(g.priceSource?.upright, "manual");
    assert.equal(g.unitPrices.upright, 200);
    // Part numbers still migrate to the CBOS SKUs.
    assert.equal(g.partNumbers.upright, "NF096-42-1533-0805S3H45");
  });

  it("marks an edited price as manual and keeps it instead of catalog retail", () => {
    const g = hydrateGroup(structuredClone(DEMO_GROUPS[0]), 0);
    const priced = setPriceAnchor(g, "upright", 200);
    const edited = {
      ...g,
      unitPrices: priced.unitPrices,
      priceAnchors: priced.priceAnchors,
      priceSource: { ...(g.priceSource ?? {}), upright: "manual" as const },
    };
    const { lines } = computeBom([edited]);
    const upright = lines.find((line) => line.type === "Upright Frame");
    assert.equal(upright?.unitPrice, 200);
    assert.equal(upright?.priceSource, "manual");
  });
});
