import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEMO_GROUPS } from "./defaults.ts";
import { rowBeamPicks } from "./row-picks.ts";
import type { ConfigGroup } from "./types.ts";

function group(patch: Partial<ConfigGroup> = {}): ConfigGroup {
  return {
    ...structuredClone(DEMO_GROUPS[0]),
    numRows: 1,
    baysPerRow: 1,
    rowMultiplicity: 1,
    isDoubleRow: false,
    uprightDepth: 42,
    beamLength: 96,
    beamLevels: [{ height: 48, faceHeight: '4"', pinType: "4P", description: "Level 1" }],
    bayOverrides: undefined,
    ...patch,
  };
}

describe("field beam picks", () => {
  it("puts a single bay's front beam on the row center", () => {
    const [pick] = rowBeamPicks(group(), 0);
    assert.equal(pick.bay, 0);
    assert.equal(pick.level, 0);
    assert.deepEqual(pick.position, [0, 48, 21]);
  });

  it("spaces two bays from the shared center", () => {
    const picks = rowBeamPicks(
      group({
        baysPerRow: 2,
        beamLevels: [
          { height: 48, faceHeight: '4"', pinType: "4P", description: "Level 1" },
          { height: 96, faceHeight: '4"', pinType: "4P", description: "Level 2" },
        ],
      }),
      0,
    );
    assert.equal(picks.length, 4);
    assert.equal(picks[0].position[0], -48);
    assert.equal(picks[2].position[0], 48);
    assert.equal(picks[1].position[1], 96);
  });
});
