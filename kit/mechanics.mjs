// Simple engineering checks: weight, centre of mass, shelf/tube deflection, tipping.
// Rules of thumb with textbook formulas — good for furniture, not a substitute for structural design
// of anything people stand or sleep on.

// Typical properties. density kg/m³, E (bending) N/mm², kdef = creep factor (long-term deflection = δ × (1 + kdef)).
const PROPS = [
  [/^hdf|hardboard/i, { density: 900, E: 3500, kdef: 2.25 }],
  [/^mdf/i,           { density: 750, E: 3000, kdef: 2.25 }],
  [/^mdp|chipboard/i, { density: 650, E: 2500, kdef: 2.25 }],
  [/plywood/i,        { density: 550, E: 6000, kdef: 0.8 }],
  [/pine/i,           { density: 500, E: 8000, kdef: 0.6 }],
  [/^tube/i,          { density: 7850, E: 200000, kdef: 0 }],
  [/^granite/i,       { density: 2700, E: 50000, kdef: 0 }],
  [/^quartz/i,        { density: 2400, E: 40000, kdef: 0 }],
  [/^worktop.*laminate/i, { density: 650, E: 3000, kdef: 2 }],   // chipboard core
  [/^worktop/i,       { density: 700, E: 4000, kdef: 1.5 }],
];
export function props(materialKey, custom = {}) {
  const hit = PROPS.find(([re]) => re.test(materialKey));
  return { density: 700, E: 3000, kdef: 2, ...(hit ? hit[1] : {}), ...custom };
}

const G = 9.81e-6; // kg/m² → N/mm² (× 9.81 / 1e6)

export function partMass(p) {
  const pr = props(p.material);
  let vol; // mm³
  if (p.type === 'tube') {
    const [a, b] = p.section, t = p.wall;
    vol = (a * b - (a - 2 * t) * (b - 2 * t)) * p.length;
    if (p.mitre) vol -= (a * b - (a - 2 * t) * (b - 2 * t)) * (p.dims['xyz'.indexOf(p.mitre.across)] / 2) * (p.cuts || []).filter((c) => c === '45').length;
  } else {
    vol = p.dims[0] * p.dims[1] * p.dims[2];
    if (p.notch) vol -= 4 * p.notch[0] * p.notch[1] * p.thickness;
    for (const c of p.cutouts || []) vol -= c.w * c.d * p.thickness;
  }
  return (vol * 1e-9) * pr.density;
}

export function massOf(parts) {
  let m = 0; const c = [0, 0, 0];
  for (const p of parts) {
    const pm = partMass(p);
    m += pm;
    for (let i = 0; i < 3; i++) c[i] += pm * (p.pos[i] + p.dims[i] / 2);
  }
  return { mass: m, com: m ? c.map((v) => v / m) : [0, 0, 0] };
}

// Uniformly loaded, simply supported span. q = kg/m² over the panel; returns long-term deflection in mm.
export function panelDeflection(p, span, loadKgM2) {
  const pr = props(p.material);
  const q = loadKgM2 * G;                         // N/mm²
  const h = p.thickness;
  const inst = (60 * q * span ** 4) / (384 * pr.E * h ** 3);  // 5 q b L⁴ / (384 E b h³/12)
  return inst * (1 + pr.kdef);
}

// Hollow rectangular tube, w = horizontal side, h = vertical side, line load kg/m.
export function tubeDeflection(p, span, loadKgPerM) {
  const t = p.wall;
  const h = p.axis === 'y' ? p.dims[0] : p.dims[1];
  const w = p.axis === 'x' ? p.dims[2] : p.dims[0];
  const I = (w * h ** 3 - (w - 2 * t) * (h - 2 * t) ** 3) / 12;
  const q = loadKgPerM * 9.81 / 1000;             // N/mm
  return (5 * q * span ** 4) / (384 * 200000 * I);
}

// Tipping forward (furniture back against the wall, front = +z): a vertical load P (default 22.7 kg = 50 lb,
// as in the ASTM F2057 test) hung at the front-most reachable point — an open drawer, or the front edge.
// Returns the safety factor = restoring moment / overturning moment (< 1 tips over).
export function tipping(parts, features, loadKg = 22.7) {
  const { mass, com } = massOf(parts);
  const floor = parts.filter((p) => p.pos[1] < 1);
  if (!floor.length || !mass) return null;
  const pivot = Math.max(...floor.map((p) => p.pos[2] + p.dims[2])); // front edge of what stands on the floor
  const front = Math.max(...parts.map((p) => p.pos[2] + p.dims[2]));
  const slides = (features || []).filter((f) => f.kind === 'slide');
  const reach = slides.length ? front + Math.max(...slides.map((f) => f.size[2])) * 0.66 : front;
  const restoring = mass * (pivot - com[2]);
  const overturning = loadKg * Math.max(0, reach - pivot);
  return { mass, com, pivot, reach, loadKg, factor: overturning > 0 ? restoring / overturning : Infinity, drawers: slides.length > 0 };
}
