// Cut list, cutting plans (sheets and bars) and shopping list.
import { resolveMaterial, TUBE_BAR, SAW_SHEET, TRIM_SHEET, SAW_TUBE, edgeWidth } from './materials.mjs';
import { T, materialLabel } from './i18n.mjs';

const letterOf = (i) => {
  let s = ''; i += 1;
  while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); }
  return s;
};
const r1 = (v) => Math.round(v * 10) / 10;
const baseName = (n) => n.replace(/\s*\([^)]*\)\s*$/, '').trim();

// "Cabinet – left side" + "Cabinet – right side" -> "Cabinet – left side / right side"
function joinNames(names) {
  if (names.length < 2) return names[0];
  const parts = names.map((n) => n.split(' '));
  let k = 0;
  while (parts.every((p) => p[k] !== undefined && p[k] === parts[0][k]) && parts.every((p) => k < p.length - 1)) k++;
  if (k === 0) return names.join(' / ');
  return parts[0].slice(0, k).join(' ') + ' ' + parts.map((p) => p.slice(k).join(' ')).join(' / ');
}

// Groups identical parts and gives each group a letter. Writes the letter on each part.
export function groupParts(items, edgeThickness = 0) {
  const groups = new Map();
  for (const f of items) for (const p of f.parts) {
    const key = p.type === 'sheet'
      ? `S|${p.material}|${p.length}|${p.width}|${p.edge.l}${p.edge.w}|${p.notch ? p.notch.join('x') : ''}|${(p.cutouts || []).map((c) => `${c.x - p.pos[0]},${c.z - p.pos[2]},${c.w},${c.d}`).join(';')}`
      : `T|${p.profile}|${p.length}|${p.cuts.join(',')}`;
    if (!groups.has(key)) groups.set(key, { parts: [], names: new Set(), items: new Set() });
    const g = groups.get(key);
    g.parts.push(p); g.names.add(baseName(p.name)); g.items.add(f.name);
  }
  const sorted = [...groups.values()].sort((a, b) => {
    const pa = a.parts[0], pb = b.parts[0];
    if (pa.type !== pb.type) return pa.type === 'sheet' ? -1 : 1;
    if (pa.material !== pb.material) return pa.material.localeCompare(pb.material); // key, not label: same letters in every language
    return pb.length - pa.length || (pb.width || 0) - (pa.width || 0);
  });
  return sorted.map((g, i) => {
    const p = g.parts[0];
    const letter = letterOf(i);
    for (const q of g.parts) q.letter = letter;
    return {
      letter, type: p.type, name: joinNames([...g.names]), qty: g.parts.length,
      material: p.material, materialLabel: p.materialLabel, color: p.color, length: p.length,
      width: p.type === 'sheet' ? p.width : null, thickness: p.type === 'sheet' ? p.thickness : null,
      section: p.section || null, wall: p.wall || null, cuts: p.cuts || null,
      edge: p.edge || null, grain: !!p.grain, note: p.note || '', cutouts: p.cutouts ? p.cutouts.length : 0,
      sold: p.type === 'sheet' && resolveMaterial(p.material).sold ? 'cut' : null, items: [...g.items], ids: g.parts.map((q) => q.id),
      // cut size = finished size minus the edge banding on the banded edges (thick ABS edging is discounted)
      cutLength: p.type === 'sheet' ? r1(p.length - (p.edge?.w || 0) * edgeThickness) : p.length,
      cutWidth: p.type === 'sheet' ? r1(p.width - (p.edge?.l || 0) * edgeThickness) : null,
    };
  });
}

// ---------- sheets: guillotine packing (how a panel saw cuts) ----------
// Tries several orderings / fit rules / split rules and keeps the plan with the fewest sheets,
// then the one that leaves the biggest reusable offcuts.
const OFFCUT_MIN = [300, 100];   // an offcut is worth keeping if at least 300 × 100 mm (after trim)

function packOnce(pieces, W, H, order, fit, split) {
  const items = pieces.slice().sort(order);
  const sheets = [];
  for (const g of items) {
    const w0 = g.cutLength + SAW_SHEET, h0 = g.cutWidth + SAW_SHEET;
    const orient = g.grain ? [[w0, h0, false]] : [[w0, h0, false], [h0, w0, true]];
    let best = null;
    const tryIn = (sh, si) => sh.free.forEach((r, ri) => {
      for (const [w, h, rot] of orient) if (w <= r.w + 1e-6 && h <= r.h + 1e-6) {
        const score = fit === 'area' ? r.w * r.h - w * h : Math.min(r.w - w, r.h - h);
        if (!best || score < best.score) best = { si, ri, w, h, rot, score };
      }
    });
    sheets.forEach(tryIn);
    if (!best) {
      sheets.push({ free: [{ x: 0, y: 0, w: W, h: H }], parts: [] });
      tryIn(sheets.at(-1), sheets.length - 1);
      if (!best) { sheets.pop(); return { failed: g }; }
    }
    const sh = sheets[best.si];
    const r = sh.free.splice(best.ri, 1)[0];
    sh.parts.push({ letter: g.letter, x: r.x, y: r.y, w: best.w - SAW_SHEET, h: best.h - SAW_SHEET, rot: best.rot });
    const dw = r.w - best.w, dh = r.h - best.h;
    const vertical = split === 'short' ? dw < dh : split === 'long' ? dw >= dh : split === 'v';
    if (vertical) {
      if (dw > 0) sh.free.push({ x: r.x + best.w, y: r.y, w: dw, h: best.h });
      if (dh > 0) sh.free.push({ x: r.x, y: r.y + best.h, w: r.w, h: dh });
    } else {
      if (dw > 0) sh.free.push({ x: r.x + best.w, y: r.y, w: dw, h: r.h });
      if (dh > 0) sh.free.push({ x: r.x, y: r.y + best.h, w: best.w, h: dh });
    }
  }
  return { sheets };
}

function sheetPlan(groups, t) {
  const byMat = new Map();
  for (const g of groups) if (g.type === 'sheet' && !resolveMaterial(g.material).sold) {
    if (!byMat.has(g.material)) byMat.set(g.material, []);
    for (let k = 0; k < g.qty; k++) byMat.get(g.material).push(g);
  }
  const ORDERS = [
    (a, b) => b.cutLength * b.cutWidth - a.cutLength * a.cutWidth,
    (a, b) => Math.max(b.cutLength, b.cutWidth) - Math.max(a.cutLength, a.cutWidth),
    (a, b) => b.cutLength - a.cutLength || b.cutWidth - a.cutWidth,
    (a, b) => b.cutWidth - a.cutWidth || b.cutLength - a.cutLength,
    (a, b) => b.cutLength + b.cutWidth - a.cutLength - a.cutWidth,
  ];
  const out = [], errors = [];
  for (const [material, pieces] of byMat) {
    const mat = resolveMaterial(material);
    const [SL, SW] = mat.sheet;
    const W = SL - 2 * TRIM_SHEET + SAW_SHEET, H = SW - 2 * TRIM_SHEET + SAW_SHEET;
    let best = null, failed = null;
    for (const order of ORDERS) for (const fit of ['short', 'area']) for (const split of ['short', 'long', 'h', 'v']) {
      const r = packOnce(pieces, W, H, order, fit, split);
      if (r.failed) { failed = r.failed; continue; }
      const offs = r.sheets.flatMap((sh) => sh.free.filter((f) => Math.min(f.w, f.h) - SAW_SHEET >= OFFCUT_MIN[1] && Math.max(f.w, f.h) - SAW_SHEET >= OFFCUT_MIN[0]));
      const bigOff = offs.reduce((m, f) => Math.max(m, f.w * f.h), 0);
      const score = [r.sheets.length, -bigOff];
      if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && score[1] < best.score[1])) best = { ...r, score };
    }
    if (!best) {
      const g = failed;
      errors.push(t.errSheet(g.letter, g.cutLength, g.cutWidth, g.materialLabel, SL, SW, g.grain));
      continue;
    }
    // most-used sheets first
    const used = (sh) => sh.parts.reduce((s, p) => s + p.w * p.h, 0);
    best.sheets.sort((a, b) => used(b) - used(a));
    for (const sh of best.sheets) {
      const offcuts = sh.free
        .map((f) => ({ x: f.x + TRIM_SHEET, y: f.y + TRIM_SHEET, w: Math.min(f.w - SAW_SHEET, SL - TRIM_SHEET - (f.x + TRIM_SHEET)), h: Math.min(f.h - SAW_SHEET, SW - TRIM_SHEET - (f.y + TRIM_SHEET)) }))
        .filter((f) => Math.min(f.w, f.h) >= OFFCUT_MIN[1] && Math.max(f.w, f.h) >= OFFCUT_MIN[0])
        .map((f) => ({ ...f, w: Math.floor(f.w), h: Math.floor(f.h) }))
        .sort((a, b) => b.w * b.h - a.w * a.h);
      out.push({
        material, materialLabel: pieces[0].materialLabel, length: SL, width: SW, color: mat.color,
        parts: sh.parts.map((p) => ({ ...p, x: p.x + TRIM_SHEET, y: p.y + TRIM_SHEET })),
        offcuts, usage: Math.round((used(sh) / (SL * SW)) * 100),
      });
    }
  }
  return { sheets: out, errors };
}

// ---------- tubes: 6 m bars (First Fit Decreasing) ----------
function barPlan(groups, t) {
  const byProf = new Map(), errors = [], bars = [];
  for (const g of groups) if (g.type === 'tube') {
    if (!byProf.has(g.material)) byProf.set(g.material, []);
    for (let k = 0; k < g.qty; k++) byProf.get(g.material).push(g);
  }
  for (const [profile, pieces] of byProf) {
    const list = [];
    pieces.sort((a, b) => b.length - a.length);
    for (const g of pieces) {
      if (g.length > TUBE_BAR) { errors.push(t.errTube(g.letter, g.length, TUBE_BAR)); continue; }
      let b = list.find((b) => b.used + g.length <= TUBE_BAR + 1e-6);
      if (!b) { b = { profile, materialLabel: g.materialLabel, length: TUBE_BAR, cuts: [], used: 0 }; list.push(b); }
      b.cuts.push({ letter: g.letter, x: b.used, length: g.length });
      b.used += g.length + SAW_TUBE;
    }
    for (const b of list) b.offcut = Math.max(0, Math.round(TUBE_BAR - b.used + SAW_TUBE));
    bars.push(...list);
  }
  return { bars, errors };
}

function sumHardware(items) {
  const map = new Map();
  for (const f of items) for (const s of f.steps) for (const h of s.hardware || []) {
    const k = `${h.item}|${h.unit || 'pc'}`;
    map.set(k, (map.get(k) || 0) + h.qty);
  }
  return [...map].map(([k, qty]) => { const [item, unit] = k.split('|'); return { item, qty, unit }; });
}

function sumEdge(groups, lang) {
  const map = new Map();
  for (const g of groups) if (g.type === 'sheet' && g.edge && (g.edge.l || g.edge.w) && !resolveMaterial(g.material).sold) {
    map.set(g.material, (map.get(g.material) || 0) + g.qty * (g.edge.l * g.length + g.edge.w * g.width));
  }
  return [...map].map(([material, mm]) => ({
    material, materialLabel: materialLabel(lang, material), width: edgeWidth(resolveMaterial(material).thickness),
    meters: Math.round(mm / 100) / 10, buy: Math.ceil((mm / 1000) * 1.1),
  }));
}

export function computeCutList(items, lang, { edgeThickness = 0 } = {}) {
  const t = T(lang);
  const groups = groupParts(items, edgeThickness);
  const sp = sheetPlan(groups, t);
  const bp = barPlan(groups, t);
  const edges = sumEdge(groups, lang);
  const hardware = sumHardware(items);

  const sheetsByMat = new Map();
  for (const s of sp.sheets) sheetsByMat.set(s.material, (sheetsByMat.get(s.material) || 0) + 1);
  const barsByProf = new Map();
  for (const b of bp.bars) barsByProf.set(b.profile, (barsByProf.get(b.profile) || 0) + 1);

  const U = t.unit;
  const shopping = [
    ...[...sheetsByMat].map(([m, n]) => {
      const mat = resolveMaterial(m);
      const last = sp.sheets.filter((s) => s.material === m).at(-1);
      const tip = last && last.usage < 45 ? t.wasteTip(last.usage, n > 1) : '';
      return { kind: 'sheet', key: m, group: t.grpSheets, item: t.sheetItem(materialLabel(lang, m), mat.sheet[0], mat.sheet[1]), tip: tip.replace(/^ — /, ''), qty: n, unit: n > 1 ? U.sheets : U.sheet };
    }),
    ...[...barsByProf].map(([p, n]) => {
      const last = bp.bars.filter((b) => b.profile === p).at(-1);
      const usedLast = last ? TUBE_BAR - last.offcut : 0;
      const tip = last && usedLast / TUBE_BAR < 0.45 ? t.barTip(Math.ceil(usedLast / 100) / 10, n > 1) : '';
      return { kind: 'tube', key: p, group: t.grpTubes, item: t.tubeItem(materialLabel(lang, p), resolveMaterial(p).wall), tip, qty: n, unit: n > 1 ? U.bars : U.bar };
    }),
    // made-to-order parts (worktops, stone): one line per letter with its size and cut-outs
    ...groups.filter((g) => g.type === 'sheet' && resolveMaterial(g.material).sold).map((g) => ({
      kind: 'order', key: g.letter, material: g.material, area: Math.round(g.qty * g.length * g.width / 1e4) / 100, group: t.grpOrders,
      item: t.orderItem(g.letter, g.materialLabel, g.length, g.width, g.cutouts || 0), qty: g.qty, unit: U.pc,
    })),
    ...edges.map((e) => ({ kind: 'edge', key: e.material, group: t.grpEdge, item: t.edgeItem(e.width, e.materialLabel, e.meters), qty: e.buy, unit: U.m })),
    ...hardware.map((h) => ({ kind: 'hardware', key: h.item, group: t.grpHardware, item: h.item, qty: h.qty, unit: U[h.unit] || h.unit })),
  ];
  // glue only when panels are joined to panels (a carcass with upright sides)
  if (items.some((f) => f.parts.some((p) => p.type === 'sheet' && p.thicknessAxis === 'x'))) shopping.push({ kind: 'hardware', key: 'glue', group: t.grpHardware, item: t.glue, qty: 1, unit: U.bottle });

  return { groups, sheets: sp.sheets, bars: bp.bars, edges, hardware, shopping, errors: [...sp.errors, ...bp.errors] };
}

export function cutListCSV(groups, lang) {
  const t = T(lang);
  const rows = [t.csvHead];
  for (const g of groups) {
    if (g.type === 'sheet') rows.push([g.letter, g.name, g.qty, g.length, g.width, g.thickness, g.cutLength, g.cutWidth, g.materialLabel, t.edgeCode(g.edge.l, g.edge.w), g.note]);
    else rows.push([g.letter, g.name, g.qty, g.length, `${g.section[0]}x${g.section[1]}`, g.wall, g.length, '', g.materialLabel, '', t.csvCuts(g.cuts.map((c) => c + '°').join('/'))]);
  }
  return rows.map((r) => r.map((c) => (/[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(';')).join('\n');
}
