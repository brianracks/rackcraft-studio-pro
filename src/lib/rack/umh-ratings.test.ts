import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { umhBeamRating } from "./umh-ratings.ts";

describe("UMH brochure ratings", () => {
  it("returns the printed 96 inch 4 inch face pair", () => {
    assert.equal(umhBeamRating(96, 4), "4,570 (16 ga, 3-pin) / 4,790 (16 ga, 4-pin)");
  });

  it("says when the brochure has no line", () => {
    assert.equal(umhBeamRating(72, 4), "Not listed in brochure");
  });
});
