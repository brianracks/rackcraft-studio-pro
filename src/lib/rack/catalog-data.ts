// Generated from the accepted CBOS mapping (rackcraft_cbos_mapping_accepted.csv,
// inventory_catalog_accepted.json). Keep this file as the single source of truth
// for CBOS SKUs, list costs and retail prices used by the catalog module.

export type CatalogSection =
  | "upright"
  | "beam"
  | "wireDeck"
  | "supportBar"
  | "rowSpacer"
  | "anchor"
  | "endOfAisle"
  | "bollard"
  | "guardRail"
  | "accessories";

export interface CatalogDataEntry {
  sku: string;
  section: CatalogSection;
  description?: string;
  /** CBOS purchase-list cost. Missing/null when the ERP export did not price it. */
  cost?: number | null;
  /** CBOS retail list price. Missing/null when the ERP export did not price it. */
  retail?: number | null;
  height?: number;
  depth?: number;
  lengthIn?: number;
  faceIn?: number;
  pins?: number;
  gauge?: number;
  basePlate?: string;
  widthIn?: number;
  name?: string;
  hand?: string;
  diameterIn?: number;
  heightIn?: number;
  material?: string;
  kind?: string;
  rails?: string;
  lengthFt?: number;
}

/** Date the accepted CBOS price list export was taken. */
export const CATALOG_PRICE_DATE = "2026-12-18";
export const CATALOG_PRICE_SOURCE = `CBOS price list (accepted mapping, ${CATALOG_PRICE_DATE})`;

export const CATALOG_DATA: CatalogDataEntry[] = [
  { sku: "NF096-24-1533-0805S3H45", section: "upright", description: "NF096-24-1533-0805S3H45", cost: 62.01, retail: 95.4, height: 96, depth: 24, gauge: 15, basePlate: "8x5" },
  { sku: "NF096-30-1533-0805S3H45", section: "upright", description: "NEW FRAMES, 96\" HEIGHT, 30\" DEPTH, 3\" X 3\" X 15 GAUGE COL., 5\" X 8\" X 3/8\" BASEPLATE, COLO", cost: 67.09, retail: 95.84, height: 96, depth: 30, gauge: 15, basePlate: "8x5" },
  { sku: "NF096-36-1533-0805S3H45", section: "upright", description: "NEW FRAMES, 96\"HEIGHT, 36\" DEPTH, 3\" X 3\" X 15 GAUGE COL., 5\" X 8\" X 3/8\" BASEPLATE, COLOR", cost: 73.89, retail: 110.0, height: 96, depth: 36, gauge: 15, basePlate: "8x5" },
  { sku: "NF096-42-1533-0805S3H45", section: "upright", description: "UPRIGHT-PAL RACK-42\"x8'H-15 GA-3\"x3\" COLUMNS-5\"x8\" FOOT PLATE-GREEN", cost: 86.2, retail: 123.0, height: 96, depth: 42, gauge: 15, basePlate: "8x5" },
  { sku: "NF096-48-1533-0805S3H45", section: "upright", description: "NEW FRAMES, 96\" HEIGHT, 48\" DEPTH, 3\" X 3\" X 15 GAUGE COL., 5\" X 8\" X 3/8\" BASEPLATE, COLO", cost: 73.49, retail: 115.0, height: 96, depth: 48, gauge: 15, basePlate: "8x5" },
  { sku: "NF120-30-1533-0805S3H45", section: "upright", description: "NEW FRAMES, 120\"H X 30\"D X 3\" X 3\" X 15 GA., 5\" X 8\" X 3/8\" BP, COLORl: GREEN", cost: 62.87, retail: 96.72, height: 120, depth: 30, gauge: 15, basePlate: "8x5" },
  { sku: "NF144-42-1533-0805S3H45", section: "upright", description: "NEW FRAMES, 144\" HEIGHT, 42\" DEPTH, 3\" X 3\" X 15 GAUGE COLUMN, 5\" X 8\" X 3/8\" BASEPLATE, C", cost: 100.84, retail: 144.0, height: 144, depth: 42, gauge: 15, basePlate: "8x5" },
  { sku: "NF144-48-1533-0805S3H45", section: "upright", description: "NEW FRAMES, 144\" HEIGHT, 48\" DEPTH, 3\" X 3\" X 15 GAUGE COL., 5\" X 8\" X 3/8\" BASEPLATE, COL", cost: 108.03, retail: 155.0, height: 144, depth: 48, gauge: 15, basePlate: "8x5" },
  { sku: "NF192-42-1433-0805S3H45", section: "upright", description: "PALLET RACK FRAME, 192\"H X 42\"D..3\"X3\" X 14GA COL./ 5\" X 8\" X3/8\" FOOTPLATE, COLOR GREEN", cost: 111.33, retail: 160.0, height: 192, depth: 42, gauge: 14, basePlate: "8x5" },
  { sku: "NF192-48-1433-0805S3H45", section: "upright", description: "NEW FRAMES, 192\"Hx48\"D-3x3x14 GA.-5x8x3/8 FOOT PLATE-GREEN", cost: 146.64, retail: 213.2, height: 192, depth: 48, gauge: 14, basePlate: "8x5" },
  { sku: "NF240-48-1233-0808S3H45", section: "upright", description: "NEW FRAMES, 240\"HEIGHT, 48\" DEPTH, 3\" X 3\" X 12 GAUGE COL., 8\" X 8\" X 3/8\" BASEPLATE, COLO", cost: 259.84, retail: 371.2, height: 240, depth: 48, gauge: 12, basePlate: "8x8" },
  { sku: "NF300-42-1233-0808S3H45", section: "upright", description: "UPRIGHT-PAL RACK-42\"x25'H-12 GA-3\"x3\" COLUMNS-8\"x8\" 3/8\" FOOT PLATE-GREEN", cost: 219.47, retail: 337.65, height: 300, depth: 42, gauge: 12, basePlate: "8x8" },
  { sku: "NB048-30-16-3P", section: "beam", description: "NEW BEAMS 48\" LENGTH, 3\" FACE, 3 PINS CONN., 1-5/8\" STEP, CAP. 5,830#, COLOR ORANGE", cost: 14.5, retail: 22.39, lengthIn: 48, faceIn: 3, pins: 3, gauge: 16 },
  { sku: "NB072-30-16-3P", section: "beam", description: "BEAM, REFURBISHED 72\" LONG X 3\" FACE,  3  PIN ORANGE UMH STYLE, WT. 15.9#..APPROX CAPACITY", cost: 19.67, retail: 28.1, lengthIn: 72, faceIn: 3, pins: 3, gauge: 16 },
  { sku: "NB096-25-16-3P", section: "beam", description: "NEW BEAMS, 96\" LENGTH, 2-1/2\"..FACE, 3 PINS CONN.,1-5/8\" STEP,..CAP.: 1,850#, COLOR: ORANG", cost: 18.0, retail: 27.0, lengthIn: 96, faceIn: 2.5, pins: 3, gauge: 16 },
  { sku: "NB096-35-16-3P", section: "beam", description: "NEW BEAMS, 96\" LENGTH, 3-1/2\" FACE, 3 PINS CONN., 1-5/8\" STEP, CAP.:3.450#, COLOR: ORANGE", cost: 24.8, retail: 36.0, lengthIn: 96, faceIn: 3.5, pins: 3, gauge: 16 },
  { sku: "NB096-40-16-3P", section: "beam", description: "NEW BEAMS, 96\" LENGTH, 4\" FACE, 3 PINS CONN., 1-5/8\" STEP, CAP.: 4,570#, COLOR: ORANGE", cost: 23.0, retail: 32.85, lengthIn: 96, faceIn: 4, pins: 3, gauge: 16 },
  { sku: "NB096-40-16-4P", section: "beam", description: "NEW BEAMS,96\" LENGTH, 4\" FACE..4,790#,4 PIN", cost: 24.21, retail: 35.17, lengthIn: 96, faceIn: 4, pins: 4, gauge: 16 },
  { sku: "NB096-45-16-3P", section: "beam", description: "NEW BEAMS, 96\" LENGTH, 4 1/2\" FACE, 3 PINS CONN., 1-5/8\" STEP, CAP.: 5,400#, COLOR: ORANGE", cost: 29.8, retail: 45.84, lengthIn: 96, faceIn: 4.5, pins: 3, gauge: 16 },
  { sku: "NB108-50-16-4P", section: "beam", description: "NEW BEAMS 108\" X 5\" FACE. 4 PIN. CAP. 5,790 LBS", cost: 38.66, retail: 59.47, lengthIn: 108, faceIn: 5, pins: 4, gauge: 16 },
  { sku: "NB120-50-16-4P", section: "beam", description: "NEW BEAM 120\"L W/5\" FACE-16 GA.-5,140# CAP. PER LEVEL-ORANGE", cost: 43.0, retail: 62.0, lengthIn: 120, faceIn: 5, pins: 4, gauge: 16 },
  { sku: "NB144-40-16-4P", section: "beam", description: "NEW  BEAMS, 144\" LENGTH, 4\" FACE, 4 PINS CONN., 1-5/8\" STEP, CAP.: 2.320#, COLOR: ORANGE", cost: 30.53, retail: 46.97, lengthIn: 144, faceIn: 4, pins: 4, gauge: 16 },
  { sku: "NB144-60-13-4P", section: "beam", description: "NEW BEAMS, 144\"L x 6\"F, 4 PINS CONN., 1-5/8\" STEP, STATIC CAP. 7,580#, COLOR: ORANGE", cost: 65.17, retail: 93.1, lengthIn: 144, faceIn: 6, pins: 4, gauge: 13 },
  { sku: "NB144-60-14-4P", section: "beam", description: "PALLET RACK BEAM, 144\" x 6\" FACE, 4 PIN, 6,610# CAP, ORANGE", cost: 59.92, retail: 86.0, lengthIn: 144, faceIn: 6, pins: 4, gauge: 14 },
  { sku: "NWDS4246-316-6254-WF15", section: "wireDeck", description: "NEW WIRE DECKS, 42\" DEPTH, 46\" WIDTH, CAPACITY: 2,000#, STYLE: FULL STEP CHANNEL, GALVANIZ", cost: 18.31, retail: 26.15, depth: 42, widthIn: 46 },
  { sku: "NWDS3646-314-6254", section: "wireDeck", description: "NEW WIRE DECKS, 36\" DEPTH, 46\" WIDTH, CAPACITY: 2,500#, STYLE: FULL STEP CHANNEL, GALVANIZ", cost: 15.66, retail: 24.09, depth: 36, widthIn: 46 },
  { sku: "NWDS4846-316-6254", section: "wireDeck", description: "NEW WIRE DECKS, 48\" DEPTH, 46\" WIDTH, CAPACITY: 2,000 #, FULL STEP CHANNEL, COLOR: GALVANI", cost: 22.7, retail: 32.42, depth: 48, widthIn: 46 },
  { sku: "NPSF42", section: "supportBar", description: "NEW PALLET SUPPORTS, 42\" DEPTH, FLANGED, GALVANIZED", cost: 5.23, retail: 8.28, depth: 42 },
  { sku: "NPSF36", section: "supportBar", description: "NEW PALLET SUPPORTS 36\" DEPTH, FLANGED, GALVANIZED", cost: 4.09, retail: 6.29, depth: 36 },
  { sku: "NPSF48", section: "supportBar", description: "NEW PALLET SUPPORTS, 48\" DEPTH, FLANGED, GALVANIZED", cost: 4.64, retail: 7.15, depth: 48 },
  { sku: "RS12", section: "rowSpacer", description: "ROW SPACER-12\"-- HANNIBAL", cost: 3.78, retail: 6.73, lengthIn: 12 },
  { sku: "NRS08", section: "rowSpacer", description: "NEW ROW SPACERS, 8\" LENGTH, GALVANIZED", cost: 2.5, retail: 3.57, lengthIn: 8 },
  { sku: "RS18", section: "rowSpacer", description: "18\" GALVANIZED ROW SPACER, HANNIBAL", cost: 4.04, retail: 7.23, lengthIn: 18 },
  { sku: "HILKH-EZ1/2X4-1/2", section: "anchor", description: "HILTI  ANCHOR 1/2\" X 4-1/2\" SCREW ESR-3027", cost: 1.35, retail: 3.25, name: "1/2\" x 4-1/2\" Screw Anchor" },
  { sku: "RP-42LH-MD", section: "endOfAisle", description: "End of Aisle Rack Protector Medium Duty Protected Side Left Length 42\"", cost: 94.5, retail: 135.0, depth: 42, name: "42\" LH End-of-Aisle Protector, Medium Duty", hand: "left" },
  { sku: "RP-42RH-MD", section: "endOfAisle", description: "End of Aisle Rack Protector Medium Duty Protected Side Right Length 42\"", cost: 94.5, retail: 135.0, depth: 42, name: "42\" RH End-of-Aisle Protector, Medium Duty", hand: "right" },
  { sku: "RP-42-MD", section: "endOfAisle", description: "Double Sided End of Aisle Rack Protector Medium Duty Length 42\"", cost: 123.0, retail: 175.71, depth: 42, name: "42\" Double-Sided End-of-Aisle Protector, Medium Duty", hand: "double" },
  { sku: "RP-48LH-MD", section: "endOfAisle", description: "End of Aisle Rack Protector Medium Duty Protected Side Left Length 48\"", cost: 104.25, retail: 148.93, depth: 48, name: "48\" LH End-of-Aisle Protector, Medium Duty", hand: "left" },
  { sku: "RP-48RH-MD", section: "endOfAisle", description: "End of Aisle Rack Protector Medium Duty Protected Side Right Length 48\"", cost: 104.25, retail: 148.93, depth: 48, name: "48\" RH End-of-Aisle Protector, Medium Duty", hand: "right" },
  { sku: "RP-48-MD", section: "endOfAisle", description: "Double Sided End of Aisle Rack Protector Medium Duty Length 48\"", cost: 133.5, retail: 190.71, depth: 48, name: "48\" Double-Sided End-of-Aisle Protector, Medium Duty", hand: "double" },
  { sku: "BBPCS436", section: "bollard", diameterIn: 4, heightIn: 36, material: "carbon" },
  { sku: "BBPCS442", section: "bollard", cost: 84.0, retail: 229.0, diameterIn: 4, heightIn: 42, material: "carbon" },
  { sku: "BBPCS636", section: "bollard", diameterIn: 6, heightIn: 36, material: "carbon" },
  { sku: "BBPCS642", section: "bollard", cost: 120.0, retail: 279.0, diameterIn: 6, heightIn: 42, material: "carbon" },
  { sku: "BBPSS436", section: "bollard", diameterIn: 4, heightIn: 36, material: "stainless" },
  { sku: "BBPSS442", section: "bollard", cost: 180.0, retail: 449.0, diameterIn: 4, heightIn: 42, material: "stainless" },
  { sku: "BBPSS636", section: "bollard", diameterIn: 6, heightIn: 36, material: "stainless" },
  { sku: "BBPSS642", section: "bollard", cost: 228.0, retail: 599.0, diameterIn: 6, heightIn: 42, material: "stainless" },
  { sku: "CS-1", section: "guardRail", cost: 69.0, retail: 125.45, name: "Single Guard Rail Post", kind: "post", rails: "single" },
  { sku: "CS-2", section: "guardRail", cost: 114.0, retail: 190.0, name: "Double Guard Rail Post", kind: "post", rails: "double" },
  { sku: "GR-10", section: "guardRail", cost: 135.0, retail: 245.45, kind: "rail", lengthFt: 10 },
  { sku: "GR-9", section: "guardRail", cost: 123.0, retail: 223.64, kind: "rail", lengthFt: 9 },
  { sku: "GR-8", section: "guardRail", cost: 115.5, retail: 210.0, kind: "rail", lengthFt: 8 },
  { sku: "GR-7", section: "guardRail", cost: 100.5, retail: 182.73, kind: "rail", lengthFt: 7 },
  { sku: "GR-6", section: "guardRail", cost: 90.0, retail: 163.64, kind: "rail", lengthFt: 6 },
  { sku: "GR-5", section: "guardRail", cost: 78.75, retail: 143.18, kind: "rail", lengthFt: 5 },
  { sku: "GR-4", section: "guardRail", cost: 61.5, retail: 111.82, kind: "rail", lengthFt: 4 },
  { sku: "GR-3", section: "guardRail", cost: 50.25, retail: 91.36, kind: "rail", lengthFt: 3 },
  { sku: "GR-2", section: "guardRail", cost: 39.75, retail: 72.27, kind: "rail", lengthFt: 2 },
  { sku: "CCP12", section: "accessories", description: "Corner Column Protector Height 12\" H", cost: 29.25, retail: 45.0, name: "Column Base Guard Boot (12\"H)" },
];
