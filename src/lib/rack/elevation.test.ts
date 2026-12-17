import { test } from "node:test";
import assert from "node:assert/strict";
import { drawElevation, drawRowElevation, WIRE_DECK_COLOR } from "./elevation.ts";
import { DEMO_GROUPS } from "./defaults.ts";
import type { ConfigGroup } from "./types.ts";

interface Segment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  strokeStyle: string;
}

/** Minimal canvas stub that records stroked line segments with their color. */
function stubCtx() {
  const segments: Segment[] = [];
  let path: Array<[number, number]> = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {
      path = [];
    },
    moveTo(x: number, y: number) {
      path.push([x, y]);
    },
    lineTo(x: number, y: number) {
      path.push([x, y]);
    },
    stroke() {
      for (let i = 1; i < path.length; i++) {
        segments.push({
          x0: path[i - 1][0],
          y0: path[i - 1][1],
          x1: path[i][0],
          y1: path[i][1],
          strokeStyle: String(ctx.strokeStyle),
        });
      }
    },
    setLineDash() {},
    measureText(text: string) {
      return { width: text.length * 6, actualBoundingBoxAscent: 9 };
    },
    fillText() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    roundRect() {},
    fill() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, segments };
}

/** Long horizontal wire-deck-colored segments would be waterfall edge lines (reverted in Studio Pro). */
function waterfallLines(segments: Segment[]): Segment[] {
  return segments.filter(
    (s) =>
      s.strokeStyle === WIRE_DECK_COLOR && s.y0 === s.y1 && Math.abs(s.x1 - s.x0) > 40,
  );
}

function group(patch: Partial<ConfigGroup> = {}): ConfigGroup {
  return { ...structuredClone(DEMO_GROUPS[0]), ...patch };
}

test("row elevation draws no wire-deck waterfall line", () => {
  const { ctx, segments } = stubCtx();
  // DEMO group: 2 bays, 2 beam levels, Wire Decking.
  drawRowElevation(ctx, {
    width: 390,
    height: 844,
    viewportWidth: 390,
    mode: "fit",
    group: group(),
    rowIndex: 0,
    showDimensions: true,
    showLabels: true,
  });
  assert.equal(waterfallLines(segments).length, 0);
});

test("row elevation keeps per-bay variations with no waterfall line in bay zoom", () => {
  const { ctx, segments } = stubCtx();
  const g = group({
    baysPerRow: 3,
    bayOverrides: {
      "0:1": {
        beamLength: 120,
        beamLevels: [
          { height: 36, faceHeight: '5"', pinType: "4P", description: "L1" },
          { height: 72, faceHeight: '5"', pinType: "4P", description: "L2" },
          { height: 96, faceHeight: '4"', pinType: "4P", description: "L3" },
        ],
      },
    },
  });
  const drawn = drawRowElevation(ctx, {
    width: 1600,
    height: 844,
    viewportWidth: 390,
    mode: "bay",
    group: g,
    rowIndex: 0,
    showDimensions: true,
    showLabels: true,
  });
  // Per-bay variations still render: 2 + 3 + 2 beam hits across the bays,
  // and no waterfall line across any beam face.
  assert.equal(drawn.hits.length, 7);
  assert.equal(waterfallLines(segments).length, 0);
});

test("single-bay elevation draws deck wires with no waterfall join line", () => {
  const { ctx, segments } = stubCtx();
  drawElevation(ctx, {
    width: 390,
    height: 844,
    group: group(),
    showDimensions: true,
    showLabels: true,
  });
  assert.equal(waterfallLines(segments).length, 0);
});

test("no waterfall line when the decking is not wire deck", () => {
  for (const deckingType of ["Wood Decking", "Pallet Supports", "Open"] as const) {
    const { ctx, segments } = stubCtx();
    drawRowElevation(ctx, {
      width: 390,
      height: 844,
      viewportWidth: 390,
      mode: "fit",
      group: group({ deckingType }),
      rowIndex: 0,
      showDimensions: true,
      showLabels: true,
    });
    assert.equal(waterfallLines(segments).length, 0, deckingType);
  }
});
