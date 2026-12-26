import { resolveBay } from "./bay-config.ts";
import { getRowMultiplicity } from "./geometry.ts";
import type { ConfigGroup } from "./types.ts";

/** A tappable beam in the field 3D view. Positions match RackRow's front beam. */
export interface BeamPick {
  bay: number;
  level: number;
  position: [number, number, number];
  size: [number, number, number];
}

export function rowBeamPicks(group: ConfigGroup, rowIndex: number): BeamPick[] {
  const bays = Math.max(1, Math.round(group.baysPerRow) || 1);
  const configs = Array.from({ length: bays }, (_, bay) => resolveBay(group, rowIndex, bay));
  const postXs = [0];
  for (const bay of configs) postXs.push(postXs[postXs.length - 1] + bay.beamLength);
  const totalLen = postXs[postXs.length - 1];
  const depth = group.uprightDepth;
  const flue = group.rowSpacerLength || 12;
  const totalDepth = getRowMultiplicity(group) * depth + (getRowMultiplicity(group) - 1) * flue;
  const zOffset = -totalDepth / 2 + depth / 2;
  const pickZ = zOffset + depth / 2;
  const picks: BeamPick[] = [];
  for (let bay = 0; bay < bays; bay++) {
    const bayWidth = configs[bay].beamLength;
    const xMid = postXs[bay] - totalLen / 2 + bayWidth / 2;
    configs[bay].beamLevels.forEach((lvl, level) => {
      const faceH = Number.parseFloat(lvl.faceHeight) || 5;
      picks.push({
        bay,
        level,
        position: [xMid, lvl.height, pickZ],
        size: [Math.max(4, bayWidth - 0.6), Math.max(faceH, 6), 8],
      });
    });
  }
  return picks;
}
