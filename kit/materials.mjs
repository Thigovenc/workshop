// Material catalog. All sizes in millimetres.
// Sheet sizes vary by country and supplier — confirm locally, or pass a custom material object:
//   { name: 'MDF 18 Oak', type: 'sheet', thickness: 18, sheet: [2750, 1840], color: '#b8905e', grain: true }
// Display names per language live in i18n.mjs (MATERIAL_LABELS).

const BR = [2750, 1840];      // common MDF/MDP sheet in Brazil
const US = [2440, 1220];      // 4 × 8 ft (US/UK plywood, MDF)
const EU = [2800, 2070];      // common MDF/chipboard sheet in Europe

export const SHEETS = {
  'MDF 6 white':        { thickness: 6,  sheet: BR, color: '#f1efe9' },
  'MDF 15 white':       { thickness: 15, sheet: BR, color: '#f4f2ec' },
  'MDF 18 white':       { thickness: 18, sheet: BR, color: '#f4f2ec' },
  'MDF 25 white':       { thickness: 25, sheet: BR, color: '#f4f2ec' },
  'MDF 15 wood':        { thickness: 15, sheet: BR, color: '#b58a5c', grain: true },
  'MDF 18 wood':        { thickness: 18, sheet: BR, color: '#b58a5c', grain: true },
  'MDF 25 wood':        { thickness: 25, sheet: BR, color: '#a97f52', grain: true },
  'MDF 18 black':       { thickness: 18, sheet: BR, color: '#2b2b2d' },
  'MDF 18 grey':        { thickness: 18, sheet: BR, color: '#8d8f92' },
  'MDP 15 white':       { thickness: 15, sheet: BR, color: '#f2f0ea' },
  'MDP 18 white':       { thickness: 18, sheet: BR, color: '#f2f0ea' },
  'MDP 18 wood':        { thickness: 18, sheet: BR, color: '#b38959', grain: true },
  'HDF 3 white':        { thickness: 3,  sheet: BR, color: '#ecebe6' },
  'Plywood 15':         { thickness: 15, sheet: [2200, 1600], color: '#d2ab78', grain: true },
  'Plywood 18':         { thickness: 18, sheet: [2200, 1600], color: '#d2ab78', grain: true },
  'Marine plywood 20':  { thickness: 20, sheet: [2200, 1600], color: '#c99d66', grain: true },
  'Pine panel 18':      { thickness: 18, sheet: [2500, 1220], color: '#e2c28f', grain: true },
  'Pine panel 25':      { thickness: 25, sheet: [2500, 1220], color: '#e2c28f', grain: true },
  // 4 × 8 ft sheets (US/UK). 3/4" plywood is ~18 mm actual.
  'Plywood 12 4x8':     { thickness: 12, sheet: US, color: '#d6b083', grain: true },
  'Plywood 18 4x8':     { thickness: 18, sheet: US, color: '#d6b083', grain: true },
  'MDF 18 4x8':         { thickness: 18, sheet: US, color: '#c9b79c' },
  'Hardboard 3 4x8':    { thickness: 3,  sheet: US, color: '#8b6b4a' },
  // Europe
  'MDF 18 EU':          { thickness: 18, sheet: EU, color: '#c9b79c' },
  'Chipboard 18 white EU': { thickness: 18, sheet: EU, color: '#f2f0ea' },
  // Worktops ordered cut to size (worktop supplier or stone shop): listed as orders, not packed on sheets.
  'Worktop 38 laminate':  { thickness: 38, sold: 'cut', color: '#d9d4cb' },
  'Worktop 38 wood':      { thickness: 38, sold: 'cut', color: '#a77b4f', grain: true },
  'Granite 20 black':     { thickness: 20, sold: 'cut', color: '#2c2c2e' },
  'Granite 20 grey':      { thickness: 20, sold: 'cut', color: '#8e8c88' },
  'Quartz 20 white':      { thickness: 20, sold: 'cut', color: '#ecebe7' },
};

// Rectangular/square steel tube ("metalon" in Brazil). section = [width, height] mm.
// Wall 1.2 mm (#18 gauge) is right for most furniture; 1.5 mm (#16) for tables and loads.
export const TUBES = {
  'Tube 20x20': { section: [20, 20], wall: 1.2 },
  'Tube 30x20': { section: [30, 20], wall: 1.2 },
  'Tube 30x30': { section: [30, 30], wall: 1.2 },
  'Tube 40x20': { section: [40, 20], wall: 1.2 },
  'Tube 40x40': { section: [40, 40], wall: 1.5 },
  'Tube 50x30': { section: [50, 30], wall: 1.5 },
  'Tube 50x50': { section: [50, 50], wall: 1.5 },
};
export const TUBE_BAR = 6000;     // standard bar length
export const TUBE_COLOR = '#2a2b2e';

export const SAW_SHEET = 4;   // panel saw kerf
export const TRIM_SHEET = 10; // edge trim each side of a sheet
export const SAW_TUBE = 3;    // cut-off disc / band saw kerf

export function resolveMaterial(m) {
  if (m && typeof m === 'object') return { type: 'sheet', sheet: BR, color: '#cccccc', ...m };
  if (SHEETS[m]) return { name: m, type: 'sheet', ...SHEETS[m] };
  if (TUBES[m]) return { name: m, type: 'tube', ...TUBES[m], color: TUBE_COLOR };
  throw new Error(`Unknown material "${m}". Use one from kit/materials.mjs or pass an object.`);
}

// Edge banding: nearest commercial width above the board thickness.
export function edgeWidth(thickness) {
  if (thickness <= 15) return 19;
  if (thickness <= 18) return 22;
  if (thickness <= 25) return 35;
  return 45;
}
