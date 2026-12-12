import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fenceBomTotals,
  fenceLayout,
  hitChainLinkSegment,
  normalizeFenceHeight,
  sanitizeChainLinkFences,
} from "./chain-link.ts";
import { computeBom } from "./bom.ts";

const pt = (xFt: number, yFt: number) => ({ xFt, yFt });

describe("chain-link fence posts", () => {
  it("10 ft run: 2 terminal posts, no line posts", () => {
    const layout = fenceLayout([pt(0, 0), pt(10, 0)]);
    assert.equal(layout.lengthFt, 10);
    assert.equal(layout.terminalPosts, 2);
    assert.equal(layout.linePosts, 0);
    assert.equal(layout.posts.length, 2);
  });

  it("25 ft run: 2 terminal + 2 line posts, spans under 10 ft", () => {
    const layout = fenceLayout([pt(0, 0), pt(25, 0)]);
    assert.equal(layout.terminalPosts, 2);
    assert.equal(layout.linePosts, 2);
    const xs = layout.posts.map((p) => p.point.xFt).sort((a, b) => a - b);
    assert.deepEqual(xs.map((x) => Math.round(x * 100) / 100), [0, 8.33, 16.67, 25]);
  });

  it("corner run counts the corner post once", () => {
    // 20 ft east then 20 ft south: 3 terminals (2 ends + corner), 1 line each leg.
    const layout = fenceLayout([pt(0, 0), pt(20, 0), pt(20, 20)]);
    assert.equal(layout.lengthFt, 40);
    assert.equal(layout.terminalPosts, 3);
    assert.equal(layout.linePosts, 2);
    assert.equal(layout.posts.length, 5);
  });

  it("top rail is 21 ft pieces rounded up per run", () => {
    assert.equal(fenceLayout([pt(0, 0), pt(21, 0)]).topRailPieces, 1);
    assert.equal(fenceLayout([pt(0, 0), pt(22, 0)]).topRailPieces, 2);
    assert.equal(fenceLayout([pt(0, 0), pt(42, 0)]).topRailPieces, 2);
  });

  it("height clamps to 4-12 ft", () => {
    assert.equal(normalizeFenceHeight(2), 4);
    assert.equal(normalizeFenceHeight(20), 12);
    assert.equal(normalizeFenceHeight(8), 8);
    assert.equal(normalizeFenceHeight(Number.NaN), 8);
  });

  it("sanitize drops junk and clamps heights", () => {
    const fences = sanitizeChainLinkFences([
      { id: "a", points: [pt(0, 0), pt(10, 0)], heightFt: 99 },
      { id: "", points: [pt(0, 0), pt(10, 0)], heightFt: 6 },
      { id: "b", points: [pt(0, 0)], heightFt: 6 },
      "nope",
    ]);
    assert.equal(fences.length, 1);
    assert.equal(fences[0].heightFt, 12);
  });

  it("hit test finds the nearest segment", () => {
    const fences = [{ id: "f1", points: [pt(0, 0), pt(20, 0), pt(20, 20)], heightFt: 8 }];
    assert.equal(hitChainLinkSegment(pt(10, 0.5), fences, 1)?.segment, 0);
    assert.equal(hitChainLinkSegment(pt(20.5, 10), fences, 1)?.segment, 1);
    assert.equal(hitChainLinkSegment(pt(10, 10), fences, 1), null);
  });
});

describe("chain-link fence BOM", () => {
  it("aggregates by height with fabric rounded up", () => {
    const totals = fenceBomTotals([
      { id: "a", points: [pt(0, 0), pt(25, 0)], heightFt: 8 },
      { id: "b", points: [pt(0, 5), pt(10.4, 5)], heightFt: 8 },
      { id: "c", points: [pt(0, 9), pt(10, 9)], heightFt: 6 },
    ]);
    assert.equal(totals.length, 2);
    const eight = totals.find((t) => t.heightFt === 8);
    assert.equal(eight?.fabricLf, 36); // 25 + 10.4 = 35.4 -> 36
    assert.equal(eight?.linePosts, 3); // 25' run: 2, 10.4' run: 1
    assert.equal(eight?.terminalPosts, 4);
    assert.equal(eight?.topRailPieces, 3); // ceil(25/21)=2 + ceil(10.4/21)=1
    const six = totals.find((t) => t.heightFt === 6);
    assert.equal(six?.fabricLf, 10);
    assert.equal(six?.terminalPosts, 2);
  });

  it("computeBom emits fabric, posts, and top rail lines", () => {
    const { lines } = computeBom([], [], [], [
      { id: "a", points: [pt(0, 0), pt(25, 0)], heightFt: 8 },
    ]);
    const byKey = new Map(lines.map((l) => [l.partKey, l]));
    assert.equal(byKey.get("clFabric")?.qty, 25);
    assert.match(byKey.get("clFabric")?.description ?? "", /8' H/);
    assert.equal(byKey.get("clLinePost")?.qty, 2);
    assert.equal(byKey.get("clTerminalPost")?.qty, 2);
    assert.equal(byKey.get("clTopRail")?.qty, 2);
  });
});
