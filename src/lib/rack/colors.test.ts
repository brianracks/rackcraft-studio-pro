import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BEAM_COLOR_PRESETS,
  UPRIGHT_COLOR_PRESETS,
  isLightColor,
  swatchList,
} from "./colors.ts";
import { GROUP_COLORS } from "./types.ts";
import { DEMO_GROUPS } from "./defaults.ts";

test("upright presets are the standard rack colors, in order", () => {
  assert.deepEqual(
    UPRIGHT_COLOR_PRESETS.map((p) => p.name),
    ["Green", "Dark blue", "Black", "Dark teal"],
  );
});

test("beam presets are the standard rack colors, in order", () => {
  assert.deepEqual(
    BEAM_COLOR_PRESETS.map((p) => p.name),
    ["Orange", "Orange-red", "Light gray"],
  );
});

test("standard presets lead the swatch grid (top-left), generic colors follow", () => {
  const upright = swatchList(UPRIGHT_COLOR_PRESETS);
  assert.deepEqual(
    upright.slice(0, 4).map((p) => p.hex),
    UPRIGHT_COLOR_PRESETS.map((p) => p.hex),
  );
  const beam = swatchList(BEAM_COLOR_PRESETS);
  assert.deepEqual(
    beam.slice(0, 3).map((p) => p.hex),
    BEAM_COLOR_PRESETS.map((p) => p.hex),
  );
  // No existing generic color is removed.
  for (const hex of GROUP_COLORS) {
    assert.ok(upright.some((p) => p.hex === hex), `upright grid keeps ${hex}`);
    assert.ok(beam.some((p) => p.hex === hex), `beam grid keeps ${hex}`);
  }
  // No duplicates.
  assert.equal(new Set(upright.map((p) => p.hex)).size, upright.length);
  assert.equal(new Set(beam.map((p) => p.hex)).size, beam.length);
});

test("defaults are unchanged and appear as the first preset", () => {
  const g = DEMO_GROUPS[0];
  assert.equal(g.uprightColor, UPRIGHT_COLOR_PRESETS[0].hex);
  assert.equal(g.beamColor, BEAM_COLOR_PRESETS[0].hex);
});

test("check-mark contrast: light gray is light, dark presets are not", () => {
  assert.equal(isLightColor("#c9ccd1"), true);
  for (const p of UPRIGHT_COLOR_PRESETS) assert.equal(isLightColor(p.hex), false, p.name);
  assert.equal(isLightColor("#e65100"), false);
  assert.equal(isLightColor("#d94f1e"), false);
  assert.equal(isLightColor("not-a-color"), false);
});
