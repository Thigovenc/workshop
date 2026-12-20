// Furniture project model. Everything in millimetres.
// Local axes of each piece of furniture: x = width (left → right), y = height (floor → up),
// z = depth (against the wall = 0 → front).
import { resolveMaterial } from './materials.mjs';
import { T, M, LANGS, defaultLangs, materialLabels, num } from './i18n.mjs';

const r1 = (v) => Math.round(v * 10) / 10;

// Edge banding from "how many edges of each side": returns { l, w } = edges on the Length / Width of the cut part.
export function edge(sideA, nA, sideB, nB) {
  return sideA >= sideB ? { l: nA, w: nB } : { l: nB, w: nA };
}

// ---------- project files with editable dimensions ----------
// export default defineProject({ meta: import.meta, params: { width: { value: 1700, min: 1000, max: 2400, step: 10, label: { pt: 'Comprimento', en: 'Length' } } },
//   build: (P) => { const p = new Project({...}); ...; return p; } });
// Running the file builds with the default values and saves to ./output (or `out`). The page lets the user change
// the params and rebuilds everything in the browser — so `build` must only use P and the kit (no outside constants).
export const paramDefaults = (params) => Object.fromEntries(Object.entries(params).map(([k, v]) => [k, v && typeof v === 'object' ? v.value : v]));

async function mainOf(meta) {
  if (!meta || typeof process === 'undefined' || !process.argv?.[1]) return null;
  const { pathToFileURL, fileURLToPath } = await import('node:url');
  return meta.url === pathToFileURL(process.argv[1]).href ? fileURLToPath : null;
}

export function defineProject({ meta, params = {}, build, out = './output' }) {
  const defaults = paramDefaults(params);
  mainOf(meta).then(async (toPath) => {
    if (!toPath) return;
    const p = build(defaults);
    p.definition = { params, values: defaults, buildSrc: build.toString() };
    await p.save(toPath(new URL(out, meta.url)));
  });
  return { params, build, defaults };
}

// Design options to compare before detailing one: concepts = [{ title, description, build: () => Project }]
export function defineConcepts({ meta, concepts, out = './output' }) {
  mainOf(meta).then(async (toPath) => {
    if (!toPath) return;
    const { saveConcepts } = await import('./output.mjs');
    saveConcepts(concepts.map((c) => ({ title: c.title, description: c.description, project: c.build() })), toPath(new URL(out, meta.url)));
  });
  return { concepts };
}

export class Project {
  // lang = language the viewer opens in; langs = languages embedded in the HTML (switchable in the viewer)
  // edgeThickness: edge banding thickness discounted from the cut size (0 = thin 0.45 mm tape, not discounted; 1 or 2 for ABS)
  // autoWeld: add weld beads wherever tubes touch (on by default)
  constructor({ name, description = '', client = '', room = null, lang = 'en', langs = null, edgeThickness = 0, autoWeld = true, loads = {} } = {}) {
    if (!name) throw new Error('Project needs a name');
    langs = langs || defaultLangs(lang);
    T(lang); langs.forEach(T); // validates
    this.langs = langs.includes(lang) ? langs : [lang, ...langs];
    this.name = name;
    this.description = description;
    this.client = client;
    this.lang = lang;
    this.edgeThickness = edgeThickness;
    this.autoWeld = autoWeld;
    this.loads = { shelf: 75, ...loads }; // kg/m² on horizontal panels: 30 decor, 50 clothes, 75 general (default), 100–150 books; override per panel with `load`
    this.room = room ? normalizeRoom(room) : null;
    this.items = [];
    this.assumptions = []; // sizes/decisions the skill assumed — always shown to the user
  }

  assume(text) { this.assumptions.push(text); return this; }

  // Unit prices for the Quote tab (all optional; the user can also type them in the HTML).
  //   { currency: 'BRL', sheets: { 'MDF 18 white': 389.9 }, tubes: { 'Tube 30x30': 95 },
  //     edgePerMeter: 1.2 | { 'MDF 18 wood': 1.8 }, hardware: [{ match: 'hinge|dobradi', price: 9.9 }],
  //     labor: { rate: 60, hours: null /* null = estimate */ }, margin: 0.3, extras: [{ item, price }] }
  prices(table) { this.priceTable = table; return this; }

  furniture(opts) {
    const f = new Furniture(this, this.items.length, opts);
    this.items.push(f);
    return f;
  }

  // ---------- kitchen: base run(s) + worktop + plinth + wall units, from a list of modules ----------
  // base: [{ type, width, ... }] left to right, type = doors | drawers | sink | cooktop | oven | dishwasher | fridge | gap
  //   doors: { doors, shelves } · drawers: { drawers } · sink: { bowl: [w, d] } · cooktop: { hob: [w, d], drawers }
  //   gap: { label, height, tall } (washing machine, bin…; tall: true splits the worktop like a fridge)
  // upper: 'auto' (one wall unit over each base module, a hood over the cooktop, nothing over a fridge) |
  //   [{ type: doors | open | hood | gap, width, doors, shelves, height, bottom }] | false
  // Returns { base: [Furniture], upper: [Furniture] } — one piece of furniture per continuous run.
  kitchen({
    name = null, wall = null, offset = 0, x = 0, z = 0, rotation = 0,
    base = [], upper = 'auto', height = 900, depth = 600, plinth = 150, worktop = 'Worktop 38 laminate',
    material = 'MDP 18 white', frontMaterial = null, back = 'HDF 3 white', slides = 'undermount', handle = null,
    upperBottom = 1500, upperHeight = 700, upperDepth = 350, fridgeHeight = 1850, worktopMax = 3000,
  } = {}) {
    const t = M;
    name = name || { pt: 'Cozinha', en: 'Kitchen', es: 'Cocina' };
    const TYPES = ['doors', 'drawers', 'sink', 'cooktop', 'oven', 'dishwasher', 'fridge', 'gap'];
    const mods = base.map((m, i) => {
      if (!TYPES.includes(m.type)) throw new Error(`kitchen base[${i}]: type must be one of ${TYPES.join(', ')}`);
      if (!(m.width > 0)) throw new Error(`kitchen base[${i}]: width is required (mm)`);
      if (m.type === 'oven' && m.width < 600) throw new Error(`kitchen base[${i}]: an oven needs a 600 mm module`);
      return { ...m, tall: m.type === 'fridge' || (m.type === 'gap' && !!m.tall) };
    });
    let acc = 0;
    for (const m of mods) { m.x = acc; acc += m.width; }
    const at = (start) => wall ? { wall, offset: offset + start, gap: 0 }
      : { x: x + start * Math.cos((rotation * Math.PI) / 180), z: z - start * Math.sin((rotation * Math.PI) / 180), rotation };
    const wt = resolveMaterial(worktop), T = wt.thickness;
    const fM = frontMaterial || material;
    const eF = resolveMaterial(fM).thickness, e = resolveMaterial(material).thickness;
    const D = depth - eF - 22;              // carcass depth with the back; doors at D, worktop overhangs ~22 mm
    const carcH = height - T - plinth;
    if (carcH < 400) throw new Error('kitchen: height − worktop − plinth leaves less than 400 mm for the cabinets');
    let unitNo = 0;

    // split into runs at tall modules (fridge, tall gaps): each run is its own piece of furniture
    const runs = [];
    let cur = null;
    for (const m of mods) {
      if (m.tall) { cur = null; continue; }
      if (!cur) { cur = { mods: [], x0: m.x }; runs.push(cur); }
      cur.mods.push(m);
    }
    const out = { base: [], upper: [] };
    const tallFeature = (m) => {
      // drawn as an appliance on the nearest run (local coords of that run)
      const host = runs.find((r) => r.x0 > m.x) || runs.at(-1);
      if (!host?.f) return;
      const h = m.type === 'fridge' ? (m.height || fridgeHeight) : (m.height || 2000);
      host.f.feature({ kind: 'appliance', pos: [m.x - host.x0 + 10, 0, 0], size: [m.width - 20, h, m.type === 'fridge' ? 680 : depth], label: m.type === 'fridge' ? t.appFridge : (m.label || t.kitTypeName('gap')) });
    };

    runs.forEach((run, ri) => {
      const f = this.furniture({ name: runs.length > 1 ? t.kitRun(name, ri + 1) : t.kitBase(name), ...at(run.x0) });
      run.f = f;
      const L = run.mods.reduce((s2, m) => s2 + m.width, 0);
      const carcs = [];      // { m, x, w, ids }
      const cutouts = [];
      const appl = [];
      for (const m of run.mods) {
        const mx = m.x - run.x0, w = m.width;
        const label = t.kitUnit(++unitNo, t.kitTypeName(m.type));
        const common = { x: mx, y: plinth, z: 0, width: w, height: carcH, depth: D, material, frontMaterial: fM, back, kick: 0, topRails: true, name: label, ...(handle ? { handle } : {}) };
        if (m.type === 'doors' || m.type === 'sink') {
          const c = f.cabinet({ ...common, doors: m.doors ?? (w > 500 ? 2 : 1), shelves: m.type === 'sink' ? 0 : (m.shelves ?? 1), back: m.type === 'sink' ? null : back });
          carcs.push({ m, x: mx, w, c });
          if (m.type === 'sink') {
            const [bw, bd] = m.bowl || [Math.min(w - 150, 760), 380];
            if (bw > w - 100) throw new Error(`kitchen: sink bowl ${bw} mm needs a module at least ${bw + 100} mm wide`);
            cutouts.push({ x: mx + (w - bw) / 2, z: depth - 90 - bd, w: bw, d: bd, label: t.cutSink, kind: 'sink' });
            appl.push('sink');
          }
        } else if (m.type === 'drawers' || m.type === 'cooktop') {
          const c = f.cabinet({ ...common, drawers: m.drawers ?? (m.type === 'cooktop' ? 2 : 3), slides });
          carcs.push({ m, x: mx, w, c });
          if (m.type === 'cooktop') {
            const [hw2, hd2] = m.hob || [Math.min(w - 40, 560), 490];
            cutouts.push({ x: mx + (w - hw2) / 2, z: depth - 50 - hd2, w: hw2, d: hd2, label: t.cutHob, kind: 'hob' });
            appl.push('cooktop');
          }
        } else if (m.type === 'oven') {
          const c = f.cabinet({ ...common });
          carcs.push({ m, x: mx, w, c });
          const wi = w - 2 * e, innerTop = plinth + carcH - e, yo = innerTop - 600;
          f.step({
            title: t.kitOvenTitle(label), text: t.kitOvenText({ w: wi, h: 600, d: D, filler: Math.round(yo - e - plinth - 4) }),
            hardware: [{ item: t.hwScrew50, qty: 6, unit: 'pc' }, { item: t.hwScrew25s, qty: 4, unit: 'pc' }], tools: t.toolsBox, tip: t.kitOvenTip,
            detail: { at: [mx + w / 2, yo, D], r: 260 },
          });
          const shelf = f.panel({ name: t.kitOvenShelf, pos: [mx + e, yo - e, back ? resolveMaterial(back).thickness : 0], dims: [wi, e, D - (back ? resolveMaterial(back).thickness : 0) - 40], material, edge: edge(wi, 1, D - 40, 0), braced: true, load: 150 });
          for (const zz of [80, D - 120]) {
            f.feature({ kind: 'screw', part: c.ids.sideL, pos: [mx, yo - e / 2, zz], axis: 'x', dir: 1, dia: 4, len: 50, hole: 3 });
            f.feature({ kind: 'screw', part: c.ids.sideR, pos: [mx + w, yo - e / 2, zz], axis: 'x', dir: -1, dia: 4, len: 50, hole: 3 });
          }
          f.panel({ name: t.kitOvenFiller, pos: [mx + 2, plinth + 2, D], dims: [w - 4, Math.round(yo - e - plinth - 4), eF], material: fM, edge: { l: 2, w: 2 } });
          f.feature({ kind: 'appliance', part: shelf.id, pos: [mx + (w - 560) / 2, yo, D - 540], size: [560, 590, 540], label: t.appOven });
          f.feature({ kind: 'appliance', part: shelf.id, pos: [mx + (w - 595) / 2, yo, D], size: [595, 595, 22], label: t.appOven });
          appl.push('oven');
        } else if (m.type === 'dishwasher') {
          f.feature({ kind: 'appliance', pos: [mx + 2, 0, D + eF - 575], size: [w - 4, height - T - 5, 575], label: t.appDishwasher });
          appl.push('dishwasher');
        } else if (m.type === 'gap' && m.label) {
          f.feature({ kind: 'appliance', pos: [mx + 5, 0, 20], size: [w - 10, Math.min(m.height || 850, height - T - 5), Math.min(600, depth - 20)], label: m.label });
        }
      }

      // ---- legs, joining, plinth ----
      if (carcs.length) {
        const pairs = carcs.filter((c, i) => i > 0 && Math.abs(carcs[i - 1].x + carcs[i - 1].w - c.x) < 0.5).length;
        f.step({
          title: t.kitLegsTitle(f.name), text: t.kitLegsText({ plinth, n: carcs.length, pairs }),
          hardware: [{ item: t.hwLeg(plinth), qty: carcs.length * 4, unit: 'pc' }, ...(pairs ? [{ item: t.hwJoinScrew, qty: pairs * 4, unit: 'pc' }] : [])],
          tools: t.toolsLegs, tip: t.kitLegsTip,
          detail: { at: [carcs[0].x + 60, plinth / 2, D - 60], r: 220 },
        });
        const zp = D + eF - 50 - e; // back face of the plinth board
        for (const c of carcs) {
          for (const lx of [c.x + 60, c.x + c.w - 60]) for (const lz of [80, zp - 15]) {
            f.feature({ kind: 'post', part: c.c.ids.bottom, pos: [lx, plinth, lz], axis: 'y', dir: -1, dia: 30, len: plinth });
          }
        }
        carcs.forEach((c, i) => {
          if (!i || Math.abs(carcs[i - 1].x + carcs[i - 1].w - c.x) >= 0.5) return;
          for (const yy of [plinth + 100, plinth + carcH - 100]) for (const zz of [60, D - 60]) {
            f.feature({ kind: 'screw', part: carcs[i - 1].c.ids.sideR, pos: [c.x - e, yy, zz], axis: 'x', dir: 1, dia: 4, len: 30, hole: 3 });
          }
        });
        // plinth: one board per stretch of adjacent cabinets, set back 50 mm from the fronts
        const segs = [];
        for (const c of carcs) {
          const last = segs.at(-1);
          if (last && Math.abs(last.x1 - c.x) < 0.5) last.x1 = c.x + c.w; else segs.push({ x0: c.x, x1: c.x + c.w });
        }
        f.step({
          title: t.kitPlinthTitle(f.name), text: t.kitPlinthText({ h: plinth, setback: 50, n: segs.length }),
          hardware: [{ item: t.hwPlinthClip, qty: carcs.length * 2, unit: 'pc' }], tools: t.toolsPlinth,
          detail: { at: [segs[0].x0 + 60, plinth / 2, zp + e], r: 220 },
        });
        for (const sg of segs) f.panel({ name: t.partPlinth, pos: [sg.x0, 0, zp], dims: [sg.x1 - sg.x0, plinth, e], material: fM, edge: edge(sg.x1 - sg.x0, 1, plinth, 0) });
      }

      // ---- worktop (split into pieces no longer than worktopMax, at module joints) ----
      const cutsAt = [0];
      let start = 0;
      const bounds2 = [];
      { let a2 = 0; for (const m of run.mods) { a2 += m.width; bounds2.push(a2); } }
      while (L - start > worktopMax) {
        const b2 = bounds2.filter((b3) => b3 > start + 300 && b3 <= start + worktopMax).at(-1);
        if (!b2) throw new Error(`kitchen: cannot split the ${L} mm worktop into pieces of at most ${worktopMax} mm at module joints`);
        cutsAt.push(b2); start = b2;
      }
      cutsAt.push(L);
      f.step({
        title: t.kitWorktopTitle(f.name),
        text: t.kitWorktopText({ mat: materialLabels(wt.name), pieces: cutsAt.slice(1).map((v, i) => v - cutsAt[i]), depth, T, cut: cutouts.map((c) => c.kind), sold: !!wt.sold }),
        hardware: [
          { item: t.hwWorktopScrew(T), qty: Math.max(4, carcs.length * 4), unit: 'pc' },
          ...(cutouts.length ? [{ item: t.hwSilicone, qty: 1, unit: 'pc' }] : []),
          ...(cutsAt.length > 2 ? [{ item: t.hwWorktopBolt, qty: (cutsAt.length - 2) * 3, unit: 'pc' }] : []),
        ],
        tools: t.toolsWorktop, tip: t.kitWorktopTip,
        detail: { at: cutouts.length ? [cutouts[0].x + cutouts[0].w / 2, height, cutouts[0].z + cutouts[0].d / 2] : [L / 2, height, depth / 2], r: 420 },
      });
      for (let k = 0; k + 1 < cutsAt.length; k++) {
        const a2 = cutsAt[k], b2 = cutsAt[k + 1];
        const mine = cutouts.filter((c) => c.x >= a2 && c.x + c.w <= b2);
        const top = f.panel({ name: t.partWorktop, pos: [a2, height - T, 0], dims: [b2 - a2, T, depth], material: wt.name, cutouts: mine, load: 100 });
        for (const c of mine) {
          if (c.kind === 'sink') {
            f.feature({ kind: 'sink', part: top.id, pos: [c.x - 15, height, c.z - 15], size: [c.w + 30, 2, c.d + 30] });
            const z0 = Math.max(c.z + 10, 110), z1 = Math.min(c.z + c.d - 10, D - 105);
            f.feature({ kind: 'sink', part: top.id, pos: [c.x + 10, height - T - 160, z0], size: [c.w - 20, 160, z1 - z0] });
          } else {
            f.feature({ kind: 'hob', part: top.id, pos: [c.x - 15, height, c.z - 10], size: [c.w + 30, 5, c.d + 20] });
          }
        }
      }
      if (appl.length) f.step({ title: t.kitAppTitle(f.name), text: t.kitAppText(appl), tools: [], hardware: [] });
      out.base.push(f);
    });
    mods.filter((m) => m.tall).forEach(tallFeature);

    // ---- wall units ----
    let up = [];
    if (upper === 'auto') {
      for (const m of mods) {
        if (m.tall) { up.push({ type: 'gap', width: m.width }); continue; }
        if (m.type === 'cooktop') { up.push({ type: 'hood', width: m.width }); continue; }
        // wide wall units sag with plates on one shelf: split anything over 600 mm into two
        if (m.width > 600) up.push({ type: 'doors', width: m.width / 2 }, { type: 'doors', width: m.width / 2 });
        else up.push({ type: 'doors', width: m.width });
      }
    } else if (Array.isArray(upper)) up = upper.map((u) => ({ ...u }));
    let ux = 0;
    for (const u of up) { if (!(u.width > 0)) throw new Error('kitchen upper: width is required'); u.x = ux; ux += u.width; }
    const uRuns = [];
    let ucur = null;
    for (const u of up) {
      if (u.type === 'gap' || u.type === 'hood') { ucur = null; continue; }
      if (!ucur) { ucur = { mods: [], x0: u.x }; uRuns.push(ucur); }
      ucur.mods.push(u);
    }
    let upNo = 0;
    uRuns.forEach((run, ri) => {
      const f = this.furniture({ name: uRuns.length > 1 ? t.kitUpperRun(name, ri + 1) : t.kitUpper(name), ...at(run.x0) });
      const cabs = [];
      for (const u of run.mods) {
        const ux0 = u.x - run.x0, h = u.height || upperHeight, yb = u.bottom ?? (upperBottom + upperHeight - h);
        const c = f.cabinet({
          x: ux0, y: yb, z: 0, width: u.width, height: h, depth: u.depth || upperDepth, material, frontMaterial: fM, back, kick: 0,
          doors: u.type === 'open' ? 0 : (u.doors ?? (u.width > 500 ? 2 : 1)), shelves: u.shelves ?? (h >= 600 ? 2 : 1),
          name: t.kitUpperUnit(++upNo, t.kitTypeName(u.type === 'open' ? 'open' : 'doors')), ...(handle ? { handle } : {}),
        });
        cabs.push({ u, x: ux0, w: u.width, y: yb, h, c });
      }
      const pairs = cabs.filter((c, i) => i > 0 && Math.abs(cabs[i - 1].x + cabs[i - 1].w - c.x) < 0.5).length;
      f.step({
        title: t.kitHangTitle(f.name), text: t.kitHangText({ bottom: upperBottom, n: cabs.length, pairs, gap: upperBottom - height }),
        hardware: [{ item: t.hwHanger, qty: cabs.length * 2, unit: 'pc' }, { item: t.hwPlug, qty: cabs.length * 4, unit: 'pc' }, ...(pairs ? [{ item: t.hwJoinScrew, qty: pairs * 4, unit: 'pc' }] : [])],
        tools: t.toolsHang, tip: t.kitHangTip,
        detail: { at: [cabs[0].x + 30, cabs[0].y + cabs[0].h - 40, 20], r: 200 },
      });
      for (const c of cabs) for (const hx of [c.x + e, c.x + c.w - e - 30]) {
        f.feature({ kind: 'bracket', part: hx === c.x + e ? c.c.ids.sideL : c.c.ids.sideR, pos: [hx, c.y + c.h - e - 60, (back ? resolveMaterial(back).thickness : 0)], size: [30, 60, 40] });
      }
      cabs.forEach((c, i) => {
        if (!i || Math.abs(cabs[i - 1].x + cabs[i - 1].w - c.x) >= 0.5) return;
        const y0 = Math.max(c.y, cabs[i - 1].y), y1 = Math.min(c.y + c.h, cabs[i - 1].y + cabs[i - 1].h);
        for (const yy of [y0 + 80, y1 - 80]) for (const zz of [60, (c.u.depth || upperDepth) - 60]) {
          f.feature({ kind: 'screw', part: cabs[i - 1].c.ids.sideR, pos: [c.x - e, yy, zz], axis: 'x', dir: 1, dia: 4, len: 30, hole: 3 });
        }
      });
      out.upper.push(f);
    });
    // hood over the cooktop: drawn on the base run that holds the cooktop
    for (const u of up.filter((q) => q.type === 'hood')) {
      const host = runs.find((r) => u.x >= r.x0 && u.x < r.x0 + r.mods.reduce((s2, m) => s2 + m.width, 0));
      if (host) host.f.feature({ kind: 'appliance', pos: [u.x - host.x0 + Math.max(0, (u.width - 600) / 2), upperBottom + upperHeight - 450, 0], size: [Math.min(600, u.width), 120, 480], label: t.appHood });
    }
    return out;
  }

  async save(dir) {
    const { saveProject } = await import('./output.mjs');
    return saveProject(this, dir);
  }

  toJSON() {
    return {
      name: this.name, description: this.description, client: this.client, lang: this.lang, langs: this.langs, edgeThickness: this.edgeThickness, loads: this.loads, prices: this.priceTable || null,
      room: this.room, assumptions: this.assumptions, items: this.items.map((f) => f.toJSON()),
    };
  }
}

function normalizeRoom(r) {
  const room = {
    name: r.name || 'Room',
    width: r.width, depth: r.depth, height: r.height ?? 2600,
    doors: (r.doors || []).map((d) => ({ height: 2100, width: 800, swing: 'in', hinge: 'left', ...d })),
    windows: (r.windows || []).map((w) => ({ sill: 1000, height: 1200, ...w })),
  };
  if (!room.width || !room.depth) throw new Error('Room needs width and depth (mm)');
  for (const o of [...room.doors, ...room.windows]) if (!['back', 'left', 'right', 'front'].includes(o.wall)) throw new Error(`Invalid wall "${o.wall}" (use back, left, right, front)`);
  return room;
}

// A point "on a wall" -> room coordinates. Looking at the wall from inside the room,
// `offset` is measured from the LEFT corner; `gap` is the distance out from the wall.
export function wallTransform(room, wall, offset = 0, gap = 0) {
  const W = room?.width ?? 0, D = room?.depth ?? 0;
  switch (wall) {
    case 'back':  return { x: offset, z: gap, rot: 0 };
    case 'left':  return { x: gap, z: D - offset, rot: 90 };
    case 'right': return { x: W - gap, z: offset, rot: -90 };
    case 'front': return { x: W - offset, z: D - gap, rot: 180 };
    default: throw new Error(`Invalid wall "${wall}" (use back, left, right, front)`);
  }
}

export class Furniture {
  constructor(project, index, { name, description = '', wall = null, offset = 0, gap = 0, x = 0, z = 0, rotation = 0 } = {}) {
    if (!name) throw new Error('Furniture needs a name');
    this.project = project;
    this.index = index;
    this.name = name;
    this.description = description;
    this.placement = wall ? { wall, offset, gap } : { x, z, rotation };
    this.parts = [];
    this.steps = [];
    this.features = []; // hardware, holes and joints drawn in 3D and exported to DXF
    this._step = null;
    this.notes = [];
  }

  // Generated texts come out in every language at once ({ pt, en }); output.mjs resolves them.
  get t() { return M; }
  get lang() { return this.project.lang; }

  transform() {
    if (this.placement.wall) {
      const { wall, offset, gap } = this.placement;
      return wallTransform(this.project.room, wall, offset, gap);
    }
    return { x: this.placement.x, z: this.placement.z, rot: this.placement.rotation };
  }

  note(text) { this.notes.push(text); return this; }

  // Opens an assembly step. Parts created afterwards belong to it.
  // hardware: [{ item, qty, unit }] where unit is pc | kg | pair | bottle | m
  // detail: { at: [x, y, z], r } — point (local coords) the viewer zooms to with the "detail" button.
  step({ title, text = '', hardware = [], tools = [], tip = '', detail = null }) {
    const s = { index: this.steps.length, title, text, hardware, tools, tip, detail, parts: [] };
    this.steps.push(s);
    this._step = s;
    return s;
  }

  // Hardware / machining drawn in 3D (and holes exported to DXF). Belongs to the current step.
  //   kind: 'screw' | 'hole' | 'cup' | 'pin' | 'post' | 'hinge' | 'slide' | 'handle' | 'bracket' | 'cap' | 'weld'
  //   part: id of the part it is attached to (moves with it in the exploded view; holes are drilled into it)
  //   pos: [x,y,z] start point on the surface; axis: 'x'|'y'|'z'; dir: +1|-1 (into the material)
  //   dia, len: cylinders (screw, hole, cup, pin); size: [dx,dy,dz] for boxes (pos = minimum corner)
  feature(f) {
    const ft = { id: `${this.index}-f${this.features.length}`, item: this.index, step: this._step ? this._step.index : null, dir: 1, ...f };
    if (ft.part && typeof ft.part === 'object') ft.part = ft.part.id;
    this.features.push(ft);
    return ft;
  }

  _add(part) {
    part.id = `${this.index}-${this.parts.length}`;
    part.item = this.index;
    part.step = this._step ? this._step.index : null;
    if (this._step) this._step.parts.push(part.id);
    this.parts.push(part);
    return part;
  }

  // ---------- primitives ----------

  // Sheet part: axis-aligned box. pos = minimum corner (x,y,z); dims = [dx, dy, dz].
  // One of the dims must equal the material thickness.
  // load: kg/m² this panel carries (default project loads.shelf) — used by the deflection check
  // cutouts: openings through a horizontal panel (sink, cooktop, cable grommet): [{ x, z, w, d, label }] in the
  // furniture's local coords (x, z = minimum corner; w along x, d along z). Drawn in 3D, cut in STEP, outlined in DXF.
  panel({ name, pos, dims, material, edge: e = { l: 0, w: 0 }, notch = null, note = '', braced = false, load = null, cutouts = null }) {
    const mat = resolveMaterial(material);
    if (mat.type !== 'sheet') throw new Error(`${name}: ${mat.name} is not a sheet material`);
    if (dims.some((d) => !(d > 0))) throw new Error(`Panel "${JSON.stringify(name)}" has dims ${dims} — check the deductions`);
    const ax = dims.findIndex((d) => Math.abs(d - mat.thickness) < 0.01);
    if (ax < 0) throw new Error(`${name}: none of the dims ${dims} matches the ${mat.thickness} mm thickness of ${mat.name}`);
    const others = dims.filter((_, i) => i !== ax).sort((a, b) => b - a);
    if (cutouts && cutouts.length) {
      if (ax !== 1) throw new Error(`${JSON.stringify(name)}: cutouts only on horizontal panels`);
      for (const c of cutouts) {
        const inside = c.w > 0 && c.d > 0 && c.x > pos[0] + 1 && c.z > pos[2] + 1 && c.x + c.w < pos[0] + dims[0] - 1 && c.z + c.d < pos[2] + dims[2] - 1;
        if (!inside) throw new Error(`${JSON.stringify(name)}: cutout ${JSON.stringify(c)} must lie inside the panel with material all round`);
      }
    }
    return this._add({
      type: 'sheet', name, material: mat.name, materialLabel: materialLabels(mat.name), color: mat.color, grain: !!mat.grain,
      pos: pos.map(r1), dims: dims.map(r1), thicknessAxis: 'xyz'[ax],
      thickness: mat.thickness, length: r1(others[0]), width: r1(others[1]),
      edge: { l: e.l || 0, w: e.w || 0 }, notch, note, braced, ...(load != null ? { load } : {}),
      ...(cutouts && cutouts.length ? { cutouts: cutouts.map((c) => ({ x: r1(c.x), z: r1(c.z), w: r1(c.w), d: r1(c.d), ...(c.label ? { label: c.label } : {}) })) } : {}),
    });
  }

  // Steel tube along an axis. pos = minimum corner. section = [horizontal side, vertical side] for lying tubes;
  // for upright tubes (axis y) = [side along x, side along z].
  // brace: true = bracing member that carries no load from above (skipped by the span check)
  // flip: true swaps the section sides (e.g. a 50×30 rail standing 50 tall instead of lying flat)
  // mitre: { across: 'x'|'y'|'z', inner: +1|-1 } turns '45' cuts into true 45° ends: the tube gets shorter towards
  // the `inner` side of the `across` axis (the inside of the corner). Without it a '45' end is drawn square.
  tube({ name, pos, axis, length, profile, cuts = ['90', '90'], note = '', brace = false, flip = false, mitre = null }) {
    const mat = resolveMaterial(profile);
    if (mat.type !== 'tube') throw new Error(`${name}: ${mat.name} is not a tube profile`);
    if (!(length > 0)) throw new Error(`Tube "${JSON.stringify(name)}" has length ${length} — check the deductions`);
    const [a, b] = flip ? [mat.section[1], mat.section[0]] : mat.section;
    const dims = axis === 'x' ? [length, b, a] : axis === 'y' ? [a, length, b] : [a, b, length];
    return this._add({
      type: 'tube', name, material: mat.name, materialLabel: materialLabels(mat.name), color: mat.color, profile: mat.name,
      section: [a, b], wall: mat.wall, axis, length: r1(length), cuts,
      pos: pos.map(r1), dims: dims.map(r1), note, brace,
      ...(mitre && cuts.includes('45') ? { mitre: { across: mitre.across, inner: mitre.inner >= 0 ? 1 : -1 } } : {}),
    });
  }

  // ---------- ready-made assemblies ----------

  // Rectangular steel frame: 4 legs + rings of rails at each level.
  // levels = heights (from the furniture's floor) of the TOP of each ring of rails.
  metalFrame({
    x = 0, y = 0, z = 0, width: W, height: H, depth: D, profile = 'Tube 30x30',
    levels, sideRails = [], joint = 'weld', centerRail = 'auto', feet = true, name = null, finish = true,
  }) {
    const t = this.t;
    name = name || { pt: 'Estrutura', en: 'Frame' };
    const mat = resolveMaterial(profile);
    const label = materialLabels(mat.name);
    const [a, b] = mat.section;
    levels = (levels && levels.length ? levels : [H]).slice().sort((p, q) => p - q);
    if (levels.at(-1) > H + 0.01) throw new Error('Level above the leg height');
    const lx = W - 2 * a, lz = D - 2 * b;
    const center = centerRail === true || (centerRail === 'auto' && lx > 900);
    const joints = (levels.length * (4 + (center ? 1 : 0)) + sideRails.length * 2) * 2;
    const sideHeights = [...levels, ...sideRails].sort((p, q) => p - q);
    const weld = joint === 'weld';

    this.step({
      title: t.frameCutTitle(name),
      text: t.frameCutText({ mat: label, H, lx, lz, L: W, P: D, a, b }),
      tools: t.frameCutTools, tip: t.frameCutTip,
    });

    const lowest = sideHeights[0];
    this.step({
      detail: { at: [x + a, y + lowest - b / 2, z + b], r: Math.max(160, a * 6) },
      title: t.frameSidesTitle(name),
      text: weld ? t.frameSidesWeld({ heights: sideHeights }) : t.frameSidesBolt({ heights: sideHeights }),
      tools: weld ? t.toolsWeld : t.toolsBolt,
      tip: t.frameSidesTip,
    });
    const legs = [];
    for (const [px, pz, side] of [[0, 0, 'lb'], [0, D - b, 'lf'], [W - a, 0, 'rb'], [W - a, D - b, 'rf']]) {
      legs.push(this.tube({ name: t.legName(side), pos: [x + px, y, z + pz], axis: 'y', length: H, profile }));
    }
    // Legs: a along x, b along z. Side rails (along z): a wide, b tall. Front/back rails (along x): b deep, a tall.
    // Every rail is flush with the legs' outer faces and its top sits at the level height.
    for (const h of sideHeights) {
      const brace = !levels.includes(h); // side-only rails just brace the frame
      const rl = this.tube({ name: t.sideRailL(h), pos: [x, y + h - b, z + b], axis: 'z', length: lz, profile, brace });
      const rr = this.tube({ name: t.sideRailR(h), pos: [x + W - a, y + h - b, z + b], axis: 'z', length: lz, profile, brace });
      if (!weld) for (const [rail, xx] of [[rl, x], [rr, x + W - a]]) for (const zz of [z + b, z + D - b - 3]) {
        this.feature({ kind: 'bracket', part: rail.id, pos: [xx + a * 0.15, y + h - b - a * 0.7, zz], size: [a * 0.7, a * 0.7 + b, 3] });
      }
    }

    this.step({
      detail: { at: [x + a, y + levels[0] - a / 2, z + D - b / 2], r: Math.max(160, a * 6) },
      title: t.frameJoinTitle(name),
      text: t.frameJoinText({ lx, lz, center }),
      hardware: weld
        ? [{ item: t.hwElectrode, qty: 1, unit: 'kg' }]
        : [{ item: t.hwAngle(a), qty: joints, unit: 'pc' }, { item: t.hwSelfDrill, qty: joints * 4, unit: 'pc' }],
      tools: weld ? t.toolsJoinWeld : t.toolsJoinBolt,
    });
    for (const h of levels) {
      const rb = this.tube({ name: t.backRail(h), pos: [x + a, y + h - a, z], axis: 'x', length: lx, profile, flip: true });
      const rf = this.tube({ name: t.frontRail(h), pos: [x + a, y + h - a, z + D - b], axis: 'x', length: lx, profile, flip: true });
      if (!weld) for (const [rail, zz] of [[rb, z], [rf, z + D - b]]) for (const xx of [x + a, x + W - a - 3]) {
        this.feature({ kind: 'bracket', part: rail.id, pos: [xx, y + h - a - a * 0.7, zz + b * 0.15], size: [3, a * 0.7 + a, b * 0.7] });
      }
      if (center) {
        const rc = this.tube({ name: t.centerRail(h), pos: [x + W / 2 - a / 2, y + h - b, z + b], axis: 'z', length: lz, profile });
        if (!weld) for (const zz of [z + b, z + D - b - 3]) this.feature({ kind: 'bracket', part: rc.id, pos: [x + W / 2 - a / 2, y + h - b - a * 0.7, zz], size: [a, a * 0.7 + b, 3] });
      }
    }

    const fr = { x, y, z, width: W, height: H, depth: D, a, b, levels, profile: mat.name, legs, center, joint, feet, name };
    // finish: false → weld your own extra tubes first, then call f.finishFrame(fr) (paint comes after all welding)
    if (finish) this.finishFrame(fr);
    return fr;
  }

  // Grinding, primer and paint of a metalFrame (+ caps on the legs). Called by metalFrame unless finish: false.
  finishFrame(fr) {
    const t = this.t;
    const { x, y, z, a, b, depth: D, legs, feet, name } = fr;
    const weld = fr.joint === 'weld';
    this.step({
      detail: feet ? { at: [x + a / 2, y, z + D - b / 2], r: Math.max(140, a * 5) } : null,
      title: t.frameFinishTitle(name),
      text: t.frameFinishText({ weld, feet }),
      hardware: [
        { item: t.hwPrimer, qty: 1, unit: 'pc' },
        { item: t.hwPaint, qty: 1, unit: 'pc' },
        ...(feet ? [{ item: t.hwFoot(a, b), qty: 4, unit: 'pc' }] : []),
      ],
      tools: t.toolsFinish,
    });

    if (feet) for (const leg of legs) this.feature({ kind: 'cap', part: leg.id, pos: [leg.pos[0] - 1, y - 4, leg.pos[2] - 1], size: [a + 2, 6, b + 2] });
    return fr;
  }

  // Sheet shelves resting on the rail rings of a metalFrame.
  // Levels below the top of the legs get notches at the 4 corners to wrap around the legs.
  shelvesOnFrame(fr, { material = 'MDF 18 wood', levels = 'all', overhang = 0 } = {}) {
    const t = this.t;
    const mat = resolveMaterial(material);
    const lv = levels === 'all' ? fr.levels : levels;
    const W = fr.width + 2 * overhang, D = fr.depth + 2 * overhang;
    const notched = lv.filter((h) => h < fr.height - 0.01).length > 0;
    const firstNotched = lv.find((h) => h < fr.height - 0.01);
    this.step({
      detail: { at: [fr.x + fr.a, fr.y + (firstNotched ?? lv[0]), fr.z + fr.depth - fr.b], r: 220 },
      title: t.shelvesTitle,
      text: t.shelvesText({ L: W, P: D, notched, a: fr.a, b: fr.b, thin: mat.thickness < 18 }),
      hardware: [{ item: t.hwScrew25, qty: lv.length * 4 + (fr.center ? lv.length * 2 : 0), unit: 'pc' }],
      tools: t.toolsShelves,
      tip: notched ? t.shelvesTip : '',
    });
    return lv.map((h) => {
      const top = h >= fr.height - 0.01;
      const sh = this.panel({
        name: top ? t.topName : t.shelfName(h),
        pos: [fr.x - overhang, fr.y + h, fr.z - overhang],
        dims: [W, mat.thickness, D], material,
        edge: { l: 2, w: 2 },
        notch: top ? null : [fr.a + overhang, fr.b + overhang],
        note: top ? '' : t.notchObs(fr.a + overhang, fr.b + overhang),
      });
      // screws from below through the front and back rails (and the centre rail)
      const pts = [];
      for (const zz of [fr.z + fr.b / 2, fr.z + fr.depth - fr.b / 2]) for (const xx of [fr.x + fr.width * 0.25, fr.x + fr.width * 0.75]) pts.push([xx, zz]);
      if (fr.center) for (const zz of [fr.z + fr.depth * 0.3, fr.z + fr.depth * 0.7]) pts.push([fr.x + fr.width / 2, zz]);
      pts.forEach(([xx, zz], k) => {
        const rh = k < 4 ? fr.a : fr.b; // front/back rails stand a tall, the centre rail b tall
        this.feature({ kind: 'screw', part: sh.id, pos: [xx, fr.y + h - rh, zz], axis: 'y', dir: 1, dia: 4, len: rh + Math.min(15, mat.thickness - 3), hole: 3 });
      });
      return sh;
    });
  }

  // Sheet-material cabinet (carcass) with full-height sides.
  // Origin (x,y,z) = back-left-bottom corner. Depth includes the back panel, not doors/fronts.
  cabinet({
    x = 0, y = 0, z = 0, width: W, height: H, depth: D, material = 'MDF 18 white',
    back = 'HDF 3 white', kick = 0, shelves = 0, doors = 0, drawers = 0, sliding = 0,
    dividers = 0, rails = false, joint = 'screw', slides = 'ball', topRails = false,
    frontMaterial = null, drawerMaterial = 'MDF 15 white', name = null, handle = null, hinges: hingeCount = null,
  }) {
    const t = this.t;
    name = name || { pt: 'Caixa', en: 'Cabinet' };
    handle = handle || t.handle;
    const mat = resolveMaterial(material);
    const e = mat.thickness;
    const tb = back ? resolveMaterial(back).thickness : 0;
    const Dc = D - tb;
    const zc = z + tb;
    const wi = W - 2 * e;
    const matF = frontMaterial || material;
    const eF = resolveMaterial(matF).thickness;
    if ([doors, drawers, sliding].filter(Boolean).length > 1) throw new Error('Use doors OR drawers OR sliding doors in one cabinet (stack cabinets to combine).');
    if (drawers && dividers) throw new Error('Drawers span the whole width: no dividers in a drawer cabinet.');
    if (!['screw', 'dowel', 'camlock'].includes(joint)) throw new Error(`joint must be screw, dowel or camlock`);
    if (!['ball', 'undermount'].includes(slides)) throw new Error(`slides must be ball or undermount`);

    // bays between sides/dividers
    const nb = dividers + 1;
    const bw = (wi - dividers * e) / nb;
    const bays = Array.from({ length: nb }, (_, k) => ({ x0: x + e + k * (bw + e), x1: x + e + k * (bw + e) + bw }));
    const perBay = (v) => (Array.isArray(v) ? bays.map((_, k) => v[k] ?? 0) : bays.map(() => v));
    const shelvesBay = perBay(shelves), railsBay = perBay(rails);

    // ---- carcass ----
    const nJoints = 4;
    const hw = joint === 'screw' ? [{ item: t.hwScrew50, qty: nJoints * 3 + (kick ? 4 : 0), unit: 'pc' }]
      : joint === 'dowel' ? [{ item: t.hwDowel, qty: nJoints * 3, unit: 'pc' }, ...(kick ? [{ item: t.hwScrew50, qty: 4, unit: 'pc' }] : [])]
      : [{ item: t.hwCam, qty: nJoints * 2, unit: 'pc' }, { item: t.hwDowel, qty: nJoints, unit: 'pc' }, ...(kick ? [{ item: t.hwScrew50, qty: 4, unit: 'pc' }] : [])];
    this.step({
      detail: { at: [x + e, y + kick + e / 2, zc + Dc - 50], r: 200 },
      title: t.cabBoxTitle(name),
      text: joint === 'screw' ? t.cabBoxText({ H, D: Dc, kick, wi, W, t: e })
        : joint === 'dowel' ? t.cabBoxDowel({ H, D: Dc, kick, wi, W, t: e }) : t.cabBoxCam({ H, D: Dc, kick, wi, W, t: e }),
      hardware: hw,
      tools: joint === 'screw' ? t.toolsBox : joint === 'dowel' ? t.toolsDowel : t.toolsCam,
      tip: joint === 'camlock' ? t.cabCamTip : t.cabBoxTip,
    });
    const sideE = edge(H, 1, Dc, 0);
    const sideL = this.panel({ name: t.partSideL(name), pos: [x, y, zc], dims: [e, H, Dc], material, edge: sideE });
    const sideR = this.panel({ name: t.partSideR(name), pos: [x + W - e, y, zc], dims: [e, H, Dc], material, edge: sideE });
    const hzE = edge(wi, 1, Dc, 0);
    const bottom = this.panel({ name: t.partBottom(name), pos: [x + e, y + kick, zc], dims: [wi, e, Dc], material, edge: hzE, braced: true });
    // topRails: two 100 mm strips instead of a full top (kitchen base units: room for the sink, lighter, the worktop covers it)
    const topP = topRails
      ? this.panel({ name: t.partTopRail(name), pos: [x + e, y + H - e, zc], dims: [wi, e, 100], material, braced: true })
      : this.panel({ name: t.partTop(name), pos: [x + e, y + H - e, zc], dims: [wi, e, Dc], material, edge: hzE, braced: true });
    const frontRail = topRails ? this.panel({ name: t.partTopRail(name), pos: [x + e, y + H - e, zc + Dc - 100], dims: [wi, e, 100], material, edge: edge(wi, 1, 100, 0), braced: true }) : null;
    // joints: side ↔ bottom/top. s = +1 for the left side (inside is +x), −1 for the right side
    const joinAt = (side, target, outerX, s, yy, zs) => {
      const inner = outerX + s * e;
      if (joint === 'screw') {
        for (const zz of zs) this.feature({ kind: 'screw', part: side.id, pos: [outerX, yy, zz], axis: 'x', dir: s, dia: 4, len: 50, hole: 3 });
        return;
      }
      const dowel = (zz) => {
        this.feature({ kind: 'hole', part: side.id, pos: [inner, yy, zz], axis: 'x', dir: -s, dia: 8, len: 12 });
        this.feature({ kind: 'hole', part: target.id, pos: [inner, yy, zz], axis: 'x', dir: s, dia: 8, len: 25 });
        this.feature({ kind: 'dowel', part: target.id, pos: [inner - s * 12, yy, zz], axis: 'x', dir: s, dia: 8, len: 37 });
      };
      if (joint === 'dowel') { zs.forEach(dowel); return; }
      // camlock: 2 minifix at the ends + 1 dowel in the middle
      const faceUp = target === bottom; // cam on the face inside the carcass
      const fy = faceUp ? yy + e / 2 : yy - e / 2;
      for (const zz of [zs[0], zs[2]]) {
        this.feature({ kind: 'hole', part: side.id, pos: [inner, yy, zz], axis: 'x', dir: -s, dia: 5, len: 11 });
        this.feature({ kind: 'hole', part: target.id, pos: [inner, yy, zz], axis: 'x', dir: s, dia: 8, len: 34 });
        this.feature({ kind: 'cam', part: target.id, pos: [inner + s * 34, fy, zz], axis: 'y', dir: faceUp ? -1 : 1, dia: 15, len: 12.5 });
      }
      dowel(zs[1]);
    };
    const zs = [zc + 50, zc + Dc / 2, zc + Dc - 50];
    for (const [target, yy] of [[bottom, y + kick + e / 2], ...(topRails ? [] : [[topP, y + H - e / 2]])]) {
      joinAt(sideL, target, x, 1, yy, zs);
      joinAt(sideR, target, x + W, -1, yy, zs);
    }
    if (topRails) for (const [rail, zz] of [[topP, [zc + 30, zc + 70]], [frontRail, [zc + Dc - 70, zc + Dc - 30]]]) for (const z2 of zz) {
      this.feature({ kind: 'screw', part: sideL.id, pos: [x, y + H - e / 2, z2], axis: 'x', dir: 1, dia: 4, len: 50, hole: 3 });
      this.feature({ kind: 'screw', part: sideR.id, pos: [x + W, y + H - e / 2, z2], axis: 'x', dir: -1, dia: 4, len: 50, hole: 3 });
    }
    if (kick) {
      this.panel({ name: t.partKick(name), pos: [x + e, y, zc + Dc - e - 20], dims: [wi, kick, e], material });
      for (const yy of [y + kick * 0.3, y + kick * 0.7]) {
        this.feature({ kind: 'screw', part: sideL.id, pos: [x, yy, zc + Dc - 20 - e / 2], axis: 'x', dir: 1, dia: 4, len: 50, hole: 3 });
        this.feature({ kind: 'screw', part: sideR.id, pos: [x + W, yy, zc + Dc - 20 - e / 2], axis: 'x', dir: -1, dia: 4, len: 50, hole: 3 });
      }
    }

    // ---- dividers ----
    const supports = [sideL];
    if (dividers) {
      this.step({
        detail: { at: [bays[0].x1, y + H - e, zc + Dc - 50], r: 200 },
        title: t.cabDivTitle(name),
        text: t.cabDivText({ n: dividers, h: H - kick - 2 * e, d: Dc, bw: r1(bw) }),
        hardware: [{ item: t.hwScrew50, qty: dividers * 6, unit: 'pc' }],
        tools: t.toolsBox,
      });
      for (let k = 0; k < dividers; k++) {
        const dx = bays[k].x1;
        const dv = this.panel({ name: t.partDivider(name), pos: [dx, y + kick + e, zc], dims: [e, H - kick - 2 * e, Dc], material, edge: edge(H - kick - 2 * e, 1, Dc, 0) });
        supports.push(dv);
        for (const zz of zs) {
          this.feature({ kind: 'screw', part: topP.id, pos: [dx + e / 2, y + H, zz], axis: 'y', dir: -1, dia: 4, len: 50, hole: 3 });
          this.feature({ kind: 'screw', part: bottom.id, pos: [dx + e / 2, y + kick, zz], axis: 'y', dir: 1, dia: 4, len: 50, hole: 3 });
        }
      }
    }
    supports.push(sideR);

    if (back) {
      this.step({
        detail: { at: [x, y + kick, z], r: 260 },
        title: t.cabBackTitle(name),
        text: t.cabBackText({ mat: materialLabels(resolveMaterial(back).name), W, H: H - kick }),
        hardware: [{ item: t.hwNails, qty: Math.ceil((2 * W + 2 * (H - kick)) / 150), unit: 'pc' }],
        tools: t.toolsBack,
      });
      this.panel({ name: t.partBack(name), pos: [x, y + kick, z], dims: [W, H - kick, tb], material: back });
    }

    // ---- shelves (per bay) and hanging rails ----
    const front = doors || sliding;
    const sd = Dc - (front ? 20 : 0);
    const innerBottom = y + kick + e, innerTop = y + H - e;
    const shelfYs = bays.map((_, k) => {
      const n = drawers ? 0 : shelvesBay[k];
      if (!n) return [];
      if (railsBay[k]) return Array.from({ length: n }, (_, i) => innerTop - (i + 1) * 320); // shelves above the rail ("maleiro")
      const pitch = (innerTop - innerBottom) / (n + 1);
      return Array.from({ length: n }, (_, i) => innerBottom + (i + 1) * pitch - e / 2);
    });
    const totalShelves = shelfYs.reduce((s2, a2) => s2 + a2.length, 0);
    if (totalShelves) {
      const k0 = shelfYs.findIndex((a2) => a2.length);
      this.step({
        detail: { at: [bays[k0].x0, shelfYs[k0][0], zc + 40], r: 160 },
        title: t.cabShelvesTitle(name),
        text: t.cabShelvesText({ w: r1(bw - 2), d: sd, doors: front, n: totalShelves, pitch: shelfYs[k0].length > 1 ? Math.abs(shelfYs[k0][1] - shelfYs[k0][0]) : 0 }),
        hardware: [{ item: t.hwPins, qty: totalShelves * 4, unit: 'pc' }],
        tools: t.toolsPins,
      });
      bays.forEach((bay, k) => {
        for (const yk of shelfYs[k]) {
          this.panel({ name: t.partShelf(name), pos: [bay.x0 + 1, yk, zc], dims: [bw - 2, e, sd], material, edge: edge(bw - 2, 1, sd, 0) });
          for (const zz of [zc + 40, zc + sd - 40]) {
            this.feature({ kind: 'pin', part: supports[k].id, pos: [bay.x0, yk - 3, zz], axis: 'x', dir: -1, dia: 5, len: 10 });
            this.feature({ kind: 'pin', part: supports[k + 1].id, pos: [bay.x1, yk - 3, zz], axis: 'x', dir: 1, dia: 5, len: 10 });
          }
        }
      });
    }
    const railBays = bays.map((b2, k) => ({ ...b2, k })).filter((b2) => railsBay[b2.k] && !drawers);
    if (railBays.length) {
      const railY = (k) => (shelfYs[k].length ? Math.min(...shelfYs[k]) : innerTop) - 60;
      this.step({
        detail: { at: [railBays[0].x0, railY(railBays[0].k), zc + Dc / 2], r: 200 },
        title: t.cabRailTitle(name),
        text: t.cabRailText({ y: Math.round(railY(railBays[0].k) - y), w: r1(bw), d: Dc }),
        hardware: [{ item: t.hwRail(Math.round(bw - 4)), qty: railBays.length, unit: 'pc' }, { item: t.hwScrew16, qty: railBays.length * 6, unit: 'pc' }],
        tools: t.toolsRail,
      });
      for (const rb of railBays) {
        const ry = railY(rb.k), rz = zc + Dc / 2;
        this.feature({ kind: 'post', part: supports[rb.k].id, pos: [rb.x0, ry, rz], axis: 'x', dir: 1, dia: 25, len: bw });
        this.feature({ kind: 'bracket', part: supports[rb.k].id, pos: [rb.x0, ry - 20, rz - 20], size: [6, 40, 40] });
        this.feature({ kind: 'bracket', part: supports[rb.k + 1].id, pos: [rb.x1 - 6, ry - 20, rz - 20], size: [6, 40, 40] });
      }
    }

    // ---- sliding doors ----
    if (sliding) {
      const ov = 30;                                   // overlap between doors
      const hd = H - kick - 30;                        // room for the top and bottom tracks
      const wd = (W + (sliding - 1) * ov) / sliding;
      const trackD = 2 * eF + 12;
      this.step({
        detail: { at: [x + W / 2, y + H - 15, z + D + trackD / 2], r: 220 },
        title: t.cabSlideDoorTitle(name),
        text: t.cabSlideDoorText({ n: sliding, w: r1(wd), h: hd, ov }),
        hardware: [{ item: t.hwSlidingKit(sliding, W), qty: 1, unit: 'pc' }, { item: t.hwFlushPull, qty: sliding, unit: 'pc' }, { item: t.hwScrew16, qty: 16, unit: 'pc' }],
        tools: t.toolsSliding,
      });
      this.feature({ kind: 'slide', part: topP.id, pos: [x, y + H - 15, z + D], size: [W, 15, trackD] });
      this.feature({ kind: 'slide', part: bottom.id, pos: [x, y + kick, z + D], size: [W, 15, trackD] });
      for (let k = 0; k < sliding; k++) {
        const plane = k % 2 === 0 ? z + D + trackD - 6 - eF : z + D + 6; // alternate front/back track
        const x0 = x + k * (wd - ov);
        const door = this.panel({ name: t.partSlideDoor(name), pos: [x0, y + kick + 15, plane], dims: [wd, hd, eF], material: matF, edge: { l: 2, w: 2 } });
        const hx = k === 0 ? x0 + 60 : k === sliding - 1 ? x0 + wd - 60 : x0 + wd / 2;
        this.feature({ kind: 'cup', part: door.id, pos: [hx, Math.min(y + kick + 15 + hd / 2, y + 1100), plane + eF], axis: 'z', dir: -1, dia: 35, len: 10 });
      }
    }

    if (doors) {
      const hd = H - kick - 4;
      const wd = (W - 4 - (doors - 1) * 3) / doors;
      const hinges = hingeCount || (hd <= 900 ? 2 : hd <= 1600 ? 3 : hd <= 2000 ? 4 : 5);
      const hingeYs = Array.from({ length: hinges }, (_, i) => y + kick + 2 + 100 + i * ((hd - 200) / (hinges - 1)));
      this.step({
        detail: { at: [x + 2 + 22, hingeYs.at(-1), z + D], r: 170 },
        title: t.cabDoorsTitle(name),
        text: t.cabDoorsText({ n: doors, w: r1(wd), h: hd, hinges }),
        hardware: [
          { item: t.hwHinge, qty: hinges * doors, unit: 'pc' },
          { item: t.hwScrew16, qty: hinges * doors * 4, unit: 'pc' },
          { item: handle, qty: doors, unit: 'pc' },
        ],
        tools: t.toolsDoors, tip: t.cabDoorsTip,
      });
      for (let k = 0; k < doors; k++) {
        const x0 = x + 2 + k * (wd + 3);
        const door = this.panel({ name: t.partDoor(name), pos: [x0, y + kick + 2, z + D], dims: [wd, hd, eF], material: matF, edge: { l: 2, w: 2 } });
        const hingeRight = doors > 1 && k % 2 === 1;               // pairs open from the middle
        const cx = hingeRight ? x0 + wd - 22.5 : x0 + 22.5;        // cup centre 22.5 mm from the edge (5 mm + radius)
        // the hinge plate goes on the side or divider behind the hinged edge
        const sup = supports.reduce((best, sp) => (Math.abs(sp.pos[0] + e / 2 - (hingeRight ? x0 + wd : x0)) < Math.abs(best.pos[0] + e / 2 - (hingeRight ? x0 + wd : x0)) ? sp : best));
        const sx = hingeRight ? sup.pos[0] - 14 : sup.pos[0] + e;
        for (const cy of hingeYs) {
          this.feature({ kind: 'cup', part: door.id, pos: [cx, cy, z + D], axis: 'z', dir: 1, dia: 35, len: 12 });
          this.feature({ kind: 'hinge', part: door.id, pos: [Math.min(sx, cx), cy - 22, zc + Dc - 70], size: [Math.abs(cx - sx) + 14, 44, 70 + tb + 2] });
          // mounting plate: 2 pilot holes ∅5 × 10 on the side/divider, 37 mm from its front edge, 32 mm apart (system 32)
          const face = hingeRight ? sup.pos[0] : sup.pos[0] + e;
          for (const dy of [-16, 16]) this.feature({ kind: 'hole', part: sup.id, pos: [face, cy + dy, zc + Dc - 37], axis: 'x', dir: hingeRight ? 1 : -1, dia: 5, len: 10 });
        }
        const hx = hingeRight ? x0 + 40 : x0 + wd - 40;
        const hl = 160, hy = Math.min(y + kick + 2 + hd / 2, y + 1100) - hl / 2;
        this.feature({ kind: 'handle', part: door.id, pos: [hx - 6, hy, z + D + eF], size: [12, hl, 28] });
        for (const yy of [hy + 16, hy + hl - 16]) this.feature({ kind: 'hole', part: door.id, pos: [hx, yy, z + D + eF], axis: 'z', dir: -1, dia: 5, len: eF });
      }
    }

    if (drawers) {
      const hf = (H - kick - 4 - (drawers - 1) * 3) / drawers;
      const under = slides === 'undermount';
      const slide = [550, 500, 450, 400, 350, 300, 250].find((c) => c <= Dc - 10) || 250;
      const eG = resolveMaterial(drawerMaterial).thickness;
      const gapSide = under ? 5 : 12.5;   // ball-bearing: 12.5 mm each side; undermount: ~5 mm (check the slide's sheet)
      const wb = wi - 2 * gapSide;
      const bl = under ? slide - 10 : slide; // undermount boxes are 10 mm shorter than the nominal slide
      const rise0 = under ? 14 : 3;
      const hb = Math.max(80, Math.min(200, Math.floor(hf - 50 - (rise0 - 3))));
      const rise = under ? 14 : 3;          // undermount runners sit under the box sides
      this.step({
        detail: { at: [x + e + gapSide, y + kick + 2 + e + 5 + rise + hb / 2, z + D - bl], r: 220 },
        title: t.cabDrawersTitle(name),
        text: under ? t.cabDrawersTextUnder({ wb, wi, slide, bl, hb, inner: wb - 2 * eG }) : t.cabDrawersText({ wb, wi, slide, hb, inner: wb - 2 * eG }),
        hardware: [{ item: t.hwScrew40, qty: drawers * 8, unit: 'pc' }, { item: t.hwNail15, qty: drawers * 12, unit: 'pc' }],
        tools: t.toolsDrawers,
      });
      const drawerSides = [];
      for (let k = 0; k < drawers; k++) {
        const yf = y + kick + 2 + k * (hf + 3);
        const yb = yf + e + 5 + (under ? rise - 3 : 0); // drawer bottom above the carcass bottom
        const zb = z + D - bl;
        const dl = this.panel({ name: t.partDrawerSide(name), pos: [x + e + gapSide, yb + 3, zb], dims: [eG, hb, bl], material: drawerMaterial, edge: edge(bl, 1, hb, 0) });
        const dr = this.panel({ name: t.partDrawerSide(name), pos: [x + W - e - gapSide - eG, yb + 3, zb], dims: [eG, hb, bl], material: drawerMaterial, edge: edge(bl, 1, hb, 0) });
        const backP = this.panel({ name: t.partDrawerFB(name), pos: [x + e + gapSide + eG, yb + 3, zb], dims: [wb - 2 * eG, hb, eG], material: drawerMaterial, edge: edge(wb - 2 * eG, 1, hb, 0) });
        drawerSides.push({ dl, dr, backP, yb, ys: under ? yb + 3 - 12 : yb + 3 + hb / 2 - 22.5, zb });
        this.panel({ name: t.partDrawerFB(name), pos: [x + e + gapSide + eG, yb + 3, z + D - eG], dims: [wb - 2 * eG, hb, eG], material: drawerMaterial, edge: edge(wb - 2 * eG, 1, hb, 0) });
        if (under) this.panel({ name: t.partDrawerBottom(name), pos: [x + e + gapSide + eG, yb + 3 + 13, zb + eG], dims: [wb - 2 * eG, 3, bl - 2 * eG], material: 'HDF 3 white' });
        else this.panel({ name: t.partDrawerBottom(name), pos: [x + e + gapSide, yb, zb], dims: [wb, 3, bl], material: 'HDF 3 white' });
      }
      this.step({
        detail: { at: [x + e + 6, drawerSides[0].ys + 22, z + D - 40], r: 200 },
        title: t.cabSlidesTitle(name),
        text: under ? t.cabSlidesTextUnder({ w: W - 4, h: r1(hf) }) : t.cabSlidesText({ w: W - 4, h: r1(hf) }),
        hardware: [
          { item: under ? t.hwSlideUnder(slide) : t.hwSlide(slide), qty: drawers, unit: 'pair' },
          ...(under ? [{ item: t.hwSlideClip, qty: drawers, unit: 'pair' }] : []),
          { item: t.hwScrew14, qty: drawers * 12, unit: 'pc' },
          { item: t.hwScrew25s, qty: drawers * 4, unit: 'pc' },
          { item: handle, qty: drawers, unit: 'pc' },
        ],
        tools: t.toolsSlides,
      });
      for (const d of drawerSides) {
        if (under) {
          this.feature({ kind: 'slide', part: d.dl.id, pos: [d.dl.pos[0] - 4, d.ys, d.zb], size: [eG + 8, 12, bl] });
          this.feature({ kind: 'slide', part: d.dr.id, pos: [d.dr.pos[0] - 4, d.ys, d.zb], size: [eG + 8, 12, bl] });
          // rear hook hole in the drawer back: ∅6 × 10, 7 mm in from each side, 11 mm above the bottom edge of the back
          for (const hx of [d.dl.pos[0] + eG + 7, d.dr.pos[0] - 7]) this.feature({ kind: 'hole', part: d.backP.id, pos: [hx, d.yb + 3 + 11, d.zb], axis: 'z', dir: 1, dia: 6, len: 10 });
        } else {
          this.feature({ kind: 'slide', part: d.dl.id, pos: [x + e, d.ys, d.zb], size: [12.5, 45, slide] });
          this.feature({ kind: 'slide', part: d.dr.id, pos: [x + W - e - 12.5, d.ys, d.zb], size: [12.5, 45, slide] });
        }
      }
      for (let k = 0; k < drawers; k++) {
        const yf = y + kick + 2 + k * (hf + 3);
        const front = this.panel({ name: t.partDrawerFront(name), pos: [x + 2, yf, z + D], dims: [W - 4, hf, eF], material: matF, edge: { l: 2, w: 2 } });
        const hl = 160, hx = x + W / 2 - hl / 2, hy = yf + hf / 2;
        this.feature({ kind: 'handle', part: front.id, pos: [hx, hy - 6, z + D + eF], size: [hl, 12, 28] });
        for (const xx of [hx + 16, hx + hl - 16]) this.feature({ kind: 'hole', part: front.id, pos: [xx, hy, z + D + eF], axis: 'z', dir: -1, dia: 5, len: eF });
      }
    }

    return {
      x, y, z, width: W, height: H, depth: D + (doors || drawers ? eF : sliding ? 2 * eF + 12 : 0), thickness: e, bays,
      ids: { sideL: sideL.id, sideR: sideR.id, bottom: bottom.id, top: topP.id, frontRail: frontRail?.id ?? null },
    };
  }

  // ---------- table: top on a steel frame set back from the edges ----------
  // overhang: mm the top passes the frame (number = all sides, or { front, back, left, right }).
  // A clear band under the edge leaves room for monitor-arm clamps, knees and chairs.
  table({
    x = 0, y = 0, z = 0, width: W, depth: D, height: H, top = 'MDF 25 wood', overhang = 50,
    profile = 'Tube 40x40', lowRails = ['sides', 'back'], lowHeight = 150, crossbars = 'auto', name = null, topLoad = null,
  }) {
    const t = this.t;
    name = name || { pt: 'Mesa', en: 'Table' };
    const o = typeof overhang === 'number' ? { front: overhang, back: overhang, left: overhang, right: overhang } : { front: 0, back: 0, left: 0, right: 0, ...overhang };
    const topMat = resolveMaterial(top), T = topMat.thickness;
    const tube = resolveMaterial(profile), [a, b] = tube.section;
    const fw = W - o.left - o.right, fd = D - o.front - o.back, FH = H - T;
    const fx = x + o.left, fz = z + o.back;
    const fr = this.metalFrame({
      x: fx, y, z: fz, width: fw, height: FH, depth: fd, profile, levels: [FH],
      sideRails: lowRails.includes('sides') ? [lowHeight] : [], centerRail: crossbars, finish: false, name: { pt: 'Estrutura', en: 'Frame' },
    });
    if (lowRails.includes('back')) {
      this.step({
        detail: { at: [fx + a, y + lowHeight - a / 2, fz], r: 200 },
        title: t.tableLowBackTitle, text: t.tableLowBackText({ len: fw - 2 * a, h: lowHeight }),
        tools: t.toolsJoinWeld,
      });
      this.tube({ name: t.lowBackRail, pos: [fx + a, y + lowHeight - a, fz], axis: 'x', length: fw - 2 * a, profile, brace: true, flip: true });
    }
    if (lowRails.includes('front')) {
      this.tube({ name: t.lowFrontRail, pos: [fx + a, y + lowHeight - a, fz + fd - b], axis: 'x', length: fw - 2 * a, profile, brace: true, flip: true });
    }
    this.finishFrame(fr);
    const xs = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => fx + fw * k);
    this.step({
      detail: { at: [fx, y + FH, fz + fd], r: 220 },
      title: t.tableTopTitle, text: t.tableTopText({ W, D, o, fw, fd }),
      hardware: [{ item: t.hwScrew30, qty: 10 + (fr.center ? 2 : 0), unit: 'pc' }],
      tools: t.toolsTop,
      tip: t.tableTopTip,
    });
    const tp = this.panel({ name: t.topName, pos: [x, y + FH, z], dims: [W, T, D], material: top, edge: { l: 2, w: 2 }, ...(topLoad != null ? { load: topLoad } : {}) });
    for (const xx of xs) for (const zz of [fz + b / 2, fz + fd - b / 2]) this.feature({ kind: 'screw', part: tp.id, pos: [xx, y + FH - a, zz], axis: 'y', dir: 1, dia: 4, len: a + Math.min(20, T - 5), hole: 3 });
    if (fr.center) for (const zz of [fz + fd * 0.35, fz + fd * 0.65]) this.feature({ kind: 'screw', part: tp.id, pos: [fx + fw / 2, y + FH - b, zz], axis: 'y', dir: 1, dia: 4, len: b + Math.min(20, T - 5), hole: 3 });
    return { frame: fr, top: tp, overhang: o };
  }

  // ---------- bed: steel frame, wooden slats, optional headboard ----------
  // mattress = [width, length]; height = top of the slats. Bed length runs along z (headboard at z = 0).
  bed({
    x = 0, y = 0, z = 0, mattress = [1380, 1880], height = 300, profile = 'Tube 40x40', slats = 'Pine panel 18',
    slatWidth = 70, slatGap = 50, headboard = null, name = null,
  }) {
    const t = this.t;
    name = name || { pt: 'Cama', en: 'Bed' };
    const tube = resolveMaterial(profile), [a, b] = tube.section;
    const sm = resolveMaterial(slats), st = sm.thickness;
    const hb = headboard ? { height: 1000, material: 'MDF 18 wood', ...headboard } : null;
    const hbT = hb ? resolveMaterial(hb.material).thickness : 0;
    const W = mattress[0] + 20 + 2 * a, L = mattress[1] + 20 + 2 * b;   // 10 mm clearance around the mattress
    const FH = height - st;
    const fz = z + hbT;
    const fr = this.metalFrame({ x, y, z: fz, width: W, height: FH, depth: L, profile, levels: [FH], centerRail: W - 2 * a > 1000, finish: false, name });
    // mid legs under the long rails (and the centre rail): a sleeping adult must not bounce the frame
    this.step({
      detail: { at: [x, y + FH / 2, fz + L / 2], r: 260 },
      title: t.bedLegsTitle, text: t.bedLegsText({ h: FH - b, center: fr.center }),
      tools: t.toolsJoinWeld,
    });
    const midZ = fz + L / 2 - b / 2;
    for (const xx of [x, x + W - a, ...(fr.center ? [x + W / 2 - a / 2] : [])]) {
      this.tube({ name: t.bedMidLeg, pos: [xx, y, midZ], axis: 'y', length: FH - b, profile });
    }
    this.finishFrame(fr);
    // slats across the width, resting on the side rails and the centre rail
    const n = Math.floor((L - 2 * b + slatGap) / (slatWidth + slatGap));
    const pitch = (L - 2 * b - slatWidth) / (n - 1);
    this.step({
      detail: { at: [x, y + FH, fz + b], r: 220 },
      title: t.bedSlatsTitle, text: t.bedSlatsText({ n, w: W, sw: slatWidth, gap: Math.round(pitch - slatWidth) }),
      hardware: [{ item: t.hwScrew30, qty: n * (fr.center ? 3 : 2), unit: 'pc' }],
      tools: t.toolsTop,
    });
    for (let k = 0; k < n; k++) {
      const zz = fz + b + k * pitch;
      const sl = this.panel({ name: t.bedSlat, pos: [x, y + FH, zz], dims: [W, st, slatWidth], material: slats, edge: { l: 0, w: 0 }, load: 150 });
      for (const xx of [x + a / 2, x + W - a / 2, ...(fr.center ? [x + W / 2] : [])]) {
        this.feature({ kind: 'screw', part: sl.id, pos: [xx, y + FH - b, zz + slatWidth / 2], axis: 'y', dir: 1, dia: 4, len: b + st - 3, hole: 3 });
      }
    }
    if (hb) {
      this.step({
        detail: { at: [x + a / 2, y + FH, z + hbT], r: 260 },
        title: t.bedHeadTitle, text: t.bedHeadText({ w: W, h: hb.height }),
        hardware: [{ item: t.hwBolt6, qty: 4, unit: 'pc' }],
        tools: t.toolsHead,
      });
      const hp = this.panel({ name: t.bedHead, pos: [x, y + 150, z], dims: [W, hb.height - 150, hbT], material: hb.material, edge: { l: 2, w: 2 } });
      for (const xx of [x + a / 2, x + W - a / 2]) for (const yy of [y + FH * 0.3, y + FH * 0.8]) {
        this.feature({ kind: 'screw', part: hp.id, pos: [xx, yy, z], axis: 'z', dir: 1, dia: 6, len: hbT + b, hole: 6.5 });
      }
    }
    return { frame: fr, width: W, length: L + hbT, slats: n };
  }

  // ---------- mitred steel frame (45° corners) ----------
  // plane 'xy' = upright frame facing front (e.g. a mirror or a cabinet face); 'xz' = lying flat (e.g. under a top).
  mitreFrame({ x = 0, y = 0, z = 0, width: W, height: H, profile = 'Tube 20x20', plane = 'xy', name = null }) {
    const t = this.t;
    name = name || { pt: 'Moldura', en: 'Frame' };
    const [a, b] = resolveMaterial(profile).section;
    this.step({
      title: t.mitreTitle(name), text: t.mitreText({ W, H, a }),
      hardware: [{ item: t.hwElectrode, qty: 1, unit: 'kg' }],
      tools: t.toolsMitre, tip: t.mitreTip,
      detail: { at: plane === 'xy' ? [x, y, z] : [x, y, z], r: 160 },
    });
    const cuts = ['45', '45'];
    if (plane === 'xy') {
      this.tube({ name: t.mitreBottom, pos: [x, y, z], axis: 'x', length: W, profile, cuts, mitre: { across: 'y', inner: 1 } });
      this.tube({ name: t.mitreTop, pos: [x, y + H - b, z], axis: 'x', length: W, profile, cuts, mitre: { across: 'y', inner: -1 } });
      this.tube({ name: t.mitreSide, pos: [x, y, z], axis: 'y', length: H, profile, cuts, mitre: { across: 'x', inner: 1 } });
      this.tube({ name: t.mitreSide, pos: [x + W - a, y, z], axis: 'y', length: H, profile, cuts, mitre: { across: 'x', inner: -1 } });
    } else {
      this.tube({ name: t.mitreBottom, pos: [x, y, z], axis: 'x', length: W, profile, cuts, mitre: { across: 'z', inner: 1 } });
      this.tube({ name: t.mitreTop, pos: [x, y, z + H - a], axis: 'x', length: W, profile, cuts, mitre: { across: 'z', inner: -1 } });
      this.tube({ name: t.mitreSide, pos: [x, y, z], axis: 'z', length: H, profile, cuts, mitre: { across: 'x', inner: 1 } });
      this.tube({ name: t.mitreSide, pos: [x + W - a, y, z], axis: 'z', length: H, profile, cuts, mitre: { across: 'x', inner: -1 } });
    }
    return { x, y, z, width: W, height: H, a, b };
  }

  // Adds a weld bead wherever two tubes touch and no weld/bracket is there yet (called by save()).
  autoWeld() {
    if (this._welded) return;
    this._welded = true;
    const box = (p) => ({ min: p.pos, max: p.pos.map((v, i) => v + p.dims[i]) });
    const fbox = (f) => ({ min: f.pos, max: f.pos.map((v, i) => v + f.size[i]) });
    const joints = this.features.filter((f) => (f.kind === 'weld' || f.kind === 'bracket') && f.size).map(fbox);
    const tubes = this.parts.filter((p) => p.type === 'tube');
    for (let i = 0; i < tubes.length; i++) for (let j = i + 1; j < tubes.length; j++) {
      const A = box(tubes[i]), B = box(tubes[j]);
      const lo = [0, 1, 2].map((k) => Math.max(A.min[k], B.min[k])), hi = [0, 1, 2].map((k) => Math.min(A.max[k], B.max[k]));
      const ext = hi.map((h, k) => h - lo[k]);
      if (ext.some((e) => e < -1)) continue;                       // apart
      const plane = ext.findIndex((e) => Math.abs(e) <= 1);
      if (plane < 0 || ext.filter((e) => e > 1).length !== 2) continue; // not a face-to-face contact
      const c = (lo[plane] + hi[plane]) / 2;
      const wmin = lo.slice(), wmax = hi.slice();
      wmin[plane] = c - 2; wmax[plane] = c + 2;
      const mid = wmin.map((v, k) => (v + wmax[k]) / 2); // a joint already covers the centre of this contact?
      const hit = joints.some((J) => [0, 1, 2].every((k) => J.min[k] - 3 <= mid[k] && mid[k] <= J.max[k] + 3));
      if (hit) continue;
      const later = (tubes[i].step ?? -1) >= (tubes[j].step ?? -1) ? tubes[i] : tubes[j];
      const f = this.feature({ kind: 'weld', part: later.id, pos: wmin, size: wmax.map((v, k) => v - wmin[k]) });
      f.step = later.step;
      joints.push({ min: wmin, max: wmax });
    }
  }

  bounds() {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of this.parts) for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.pos[i]); max[i] = Math.max(max[i], p.pos[i] + p.dims[i]);
    }
    return { min, max, dims: max.map((v, i) => r1(v - min[i])) };
  }

  toJSON() {
    return {
      index: this.index, name: this.name, description: this.description,
      placement: this.placement, transform: this.transform(), bounds: this.bounds(),
      notes: this.notes, parts: this.parts, steps: this.steps, features: this.features,
    };
  }
}

export { num };
