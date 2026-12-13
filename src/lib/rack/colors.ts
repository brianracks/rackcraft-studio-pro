import { GROUP_COLORS } from "./types.ts";

export interface ColorPreset {
  name: string;
  hex: string;
}

/**
 * Standard powder-coat colors pallet rack actually ships in. These lead the
 * swatch grid (top-left) in the color pickers; generic colors follow.
 * Green/orange match the app defaults so the current color shows selected.
 */
export const UPRIGHT_COLOR_PRESETS: ColorPreset[] = [
  { name: "Green", hex: "#1b6b38" },
  { name: "Dark blue", hex: "#1b3a6b" },
  { name: "Black", hex: "#1a1a1a" },
  { name: "Dark teal", hex: "#0f4c4c" },
];

export const BEAM_COLOR_PRESETS: ColorPreset[] = [
  { name: "Orange", hex: "#e65100" },
  { name: "Orange-red", hex: "#d94f1e" },
  { name: "Light gray", hex: "#c9ccd1" },
];

/** Standard presets first, then the existing generic colors (deduped). */
export function swatchList(presets: ColorPreset[]): ColorPreset[] {
  const seen = new Set(presets.map((p) => p.hex.toLowerCase()));
  const generic = GROUP_COLORS.filter((hex) => !seen.has(hex.toLowerCase())).map(
    (hex) => ({ name: hex, hex }),
  );
  return [...presets, ...generic];
}

/** True when a check mark on this swatch should be dark instead of white. */
export function isLightColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  // Relative luminance (sRGB coefficients); light gray beams land well above.
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
}
