/**
 * UMH brochure beam ratings, copied from RackCraft Mobile.
 * Printed as given; the brochure does not state the unit. Ratings vary by
 * pin count and gauge.
 */
const UMH_BEAM_RATINGS: Record<number, Record<number, string[]>> = {
  48: { 3: ["5,830 (16 ga, 3-pin)"] },
  96: {
    3: ["2,550 (16 ga, 3-pin)", "2,770 (16 ga, 4-pin)"],
    4: ["4,570 (16 ga, 3-pin)", "4,790 (16 ga, 4-pin)"],
    5: ["6,450 (16 ga, 4-pin)"],
  },
  108: {
    4: ["3,880 (16 ga, 4-pin)"],
    5: ["5,790 (16 ga, 4-pin)"],
  },
  120: {
    4: ["3,310 (16 ga, 4-pin)"],
    5: ["5,140 (16 ga, 4-pin)"],
  },
  144: {
    4: ["2,320 (16 ga, 4-pin)"],
    5: ["4,400 (14 ga, 4-pin)"],
    6: ["6,610 (14 ga, 4-pin)"],
  },
};

export function umhBeamRating(lengthIn: number, faceIn: number): string {
  const listed = UMH_BEAM_RATINGS[lengthIn]?.[faceIn];
  return listed ? listed.join(" / ") : "Not listed in brochure";
}
