// Project audit: collisions, shelf spans, tipping, fit in the room, doors, windows, walkways.
import { wallTransform } from './furniture.mjs';
import { T } from './i18n.mjs';
import { panelDeflection, tubeDeflection, tipping, massOf } from './mechanics.mjs';

const EPS = 0.6;

function overlap(a, b) {
  const r = [];
  for (let i = 0; i < 3; i++) {
    const lo = Math.max(a.min[i], b.min[i]), hi = Math.min(a.max[i], b.max[i]);
    if (hi - lo <= EPS) return null;
    r.push([lo, hi]);
  }
  return r;
}
const boxOf = (p) => ({ min: p.pos, max: p.pos.map((v, i) => v + p.dims[i]) });

// Bounding box of a piece of furniture (JSON form) in room coordinates
export function worldBox(f) {
  const t = f.transform, b = f.bounds;
  const th = (t.rot * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
  const xs = [], zs = [];
  for (const x of [b.min[0], b.max[0]]) for (const z of [b.min[2], b.max[2]]) {
    xs.push(t.x + x * c + z * s); zs.push(t.z - x * s + z * c);
  }
  return { min: [Math.min(...xs), b.min[1], Math.min(...zs)], max: [Math.max(...xs), b.max[1], Math.max(...zs)] };
}

function wallZone(room, wall, u0, u1, g0, g1) {
  const pts = [[u0, g0], [u1, g0], [u0, g1], [u1, g1]].map(([u, g]) => wallTransform(room, wall, u, g));
  return { minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minZ: Math.min(...pts.map((p) => p.z)), maxZ: Math.max(...pts.map((p) => p.z)) };
}


// data = localized project JSON (see output.mjs)
export function audit(data, lang) {
  const t = T(lang);
  const errors = [], warnings = [], ok = [], calcs = [], masses = [];
  const room = data.room;
  const shelfLoad = data.loads?.shelf ?? 75; // kg/m² on horizontal panels unless the part says otherwise
  const r = Math.round;

  for (const f of data.items) {
    const boxes = f.parts.map(boxOf);
    // 1) parts intersecting
    let hits = 0;
    for (let i = 0; i < f.parts.length; i++) for (let j = i + 1; j < f.parts.length; j++) {
      const o = overlap(boxes[i], boxes[j]);
      if (!o) continue;
      const [A, B] = [f.parts[i], f.parts[j]];
      if (A.type === 'tube' && B.type === 'tube' && A.cuts?.includes('45') && B.cuts?.includes('45')) continue; // mitred corner
      const withNotch = A.notch ? [A, boxes[i]] : B.notch ? [B, boxes[j]] : null;
      if (withNotch) {
        const [P, c] = withNotch, [na, nb] = P.notch;
        // the overlap must sit inside one of the 4 corner notches
        const inX = (o[0][0] >= c.min[0] - EPS && o[0][1] <= c.min[0] + na + EPS) || (o[0][0] >= c.max[0] - na - EPS && o[0][1] <= c.max[0] + EPS);
        const inZ = (o[2][0] >= c.min[2] - EPS && o[2][1] <= c.min[2] + nb + EPS) || (o[2][0] >= c.max[2] - nb - EPS && o[2][1] <= c.max[2] + EPS);
        if (inX && inZ) continue;
      }
      hits++;
      if (hits <= 8) errors.push(t.aCollide(f.name, A.name, B.name, o.map(([a, b]) => r(b - a)).join(' × ')));
    }
    if (!hits) ok.push(t.aNoCollide(f.name));

    // 1b) loose parts: every part must connect to the rest (directly or through hardware: hinges, slides, pins, screws)
    if (f.parts.length > 1) {
      const nodes = [...boxes];
      for (const ft of f.features || []) {
        if (ft.kind === 'appliance' || ft.kind === 'sink' || ft.kind === 'hob') continue; // drawn, not structural
        if (ft.size) nodes.push({ min: ft.pos, max: ft.pos.map((v, k) => v + ft.size[k]) });
        else if (ft.axis) {
          const k = { x: 0, y: 1, z: 2 }[ft.axis], r = (ft.dia || 4) / 2;
          const mn = ft.pos.slice(), mx = ft.pos.slice();
          for (let q = 0; q < 3; q++) { mn[q] -= r; mx[q] += r; }
          const end = ft.pos[k] + (ft.dir || 1) * (ft.len || 0);
          mn[k] = Math.min(ft.pos[k], end); mx[k] = Math.max(ft.pos[k], end);
          nodes.push({ min: mn, max: mx });
        }
      }
      const parent = nodes.map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      const near = (A, B) => [0, 1, 2].every((k) => A.max[k] >= B.min[k] - 1.5 && A.min[k] <= B.max[k] + 1.5);
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (near(nodes[i], nodes[j])) parent[find(i)] = find(j);
      const groups = new Map();
      f.parts.forEach((p, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(p); });
      if (groups.size > 1) {
        const sorted = [...groups.values()].sort((a, b) => b.length - a.length);
        for (const g of sorted.slice(1)) errors.push(t.aLoose(f.name, g.slice(0, 4).map((p) => p.name).join('", "') + (g.length > 4 ? '…' : '')));
      }
    }

    // 2) horizontal shelf spans
    for (let i = 0; i < f.parts.length; i++) {
      const p = f.parts[i];
      if (p.type !== 'sheet' || p.thicknessAxis !== 'y' || p.thickness < 9 || p.braced) continue;
      const c = boxes[i];
      const depth = c.max[2] - c.min[2];
      // supported along both long edges (front and back rails underneath)? then the tube governs
      const edgeRails = f.parts.filter((q, j) => j !== i && q.type === 'tube' && q.axis === 'x' &&
        Math.abs(boxes[j].max[1] - c.min[1]) <= 1.5 && q.length >= (c.max[0] - c.min[0]) * 0.8);
      const zs = edgeRails.map((q) => q.pos[2] + q.dims[2] / 2);
      if (zs.length >= 2 && Math.max(...zs) - Math.min(...zs) >= depth * 0.6) continue;
      const supports = [];
      for (let j = 0; j < f.parts.length; j++) {
        if (j === i) continue;
        const q = boxes[j];
        const touches = q.max[1] >= c.min[1] - 1.5 && q.min[1] <= c.max[1] + 1.5 &&
          q.max[0] >= c.min[0] - 1.5 && q.min[0] <= c.max[0] + 1.5 &&
          q.max[2] >= c.min[2] - 1.5 && q.min[2] <= c.max[2] + 1.5;
        const crosses = Math.min(q.max[2], c.max[2]) - Math.max(q.min[2], c.min[2]) >= depth * 0.5;
        const fromSide = f.parts[j].thicknessAxis === 'x';
        const fromBelow = f.parts[j].type === 'tube' && q.max[1] <= c.min[1] + 1.5;
        if (touches && crosses && (fromSide || fromBelow)) supports.push([Math.max(q.min[0], c.min[0]), Math.min(q.max[0], c.max[0])]);
      }
      supports.sort((a, b) => a[0] - b[0]);
      let span = 0, x = c.min[0], first = true;
      for (const [a, b] of supports) { const g = a - x; span = Math.max(span, first ? g * 2 : g); x = Math.max(x, b); first = false; }
      span = supports.length ? Math.max(span, (c.max[0] - x) * 2) : c.max[0] - c.min[0];
      if (span < 300) continue;
      const load = p.load ?? shelfLoad;
      const defl = panelDeflection(p, span, load), lim = span / 200;
      calcs.push({ item: f.name, part: p.name, kind: 'panel', span: r(span), load, defl: Math.round(defl * 10) / 10, limit: Math.round(lim * 10) / 10 });
      if (defl > lim) warnings.push(t.aDefl(f.name, p.name, p.materialLabel, r(span), load, Math.round(defl * 10) / 10, Math.round(lim * 10) / 10));
    }

    // 3) horizontal tubes: longest stretch between supports (ends + other tubes joined along it)
    f.parts.forEach((p, i) => {
      if (p.type !== 'tube' || p.axis === 'y' || p.brace) return;
      const ax = { x: 0, z: 2 }[p.axis], c = boxes[i];
      const sup = [[c.min[ax], c.min[ax]], [c.max[ax], c.max[ax]]];
      f.parts.forEach((q, j) => {
        if (j === i || q.type !== 'tube' || q.axis === p.axis) return;
        const o = boxes[j];
        const touch = [0, 1, 2].every((k) => o.max[k] >= c.min[k] - 1 && o.min[k] <= c.max[k] + 1);
        if (touch && o.min[ax] > c.min[ax] + 1 && o.max[ax] < c.max[ax] - 1) sup.push([o.min[ax], o.max[ax]]);
      });
      sup.sort((u, v) => u[0] - v[0]);
      let span = 0, pos = sup[0][1];
      for (const [s0, s1] of sup.slice(1)) { span = Math.max(span, s0 - pos); pos = Math.max(pos, s1); }
      // load from the panels resting on this tube: half of their width across the tube (two-rail support)
      const perp = p.axis === 'x' ? 2 : 0;
      let lineLoad = 0;
      f.parts.forEach((q, j) => {
        if (q.type !== 'sheet' || q.thicknessAxis !== 'y') return;
        const o = boxes[j];
        if (Math.abs(o.min[1] - c.max[1]) > 1.5) return;
        if (o.max[ax] < c.min[ax] || o.min[ax] > c.max[ax] || o.max[perp] < c.min[perp] - 1 || o.min[perp] > c.max[perp] + 1) return;
        // averaged over the tube: a panel only loads the stretch it covers (slats, short shelves)
        const cover = (Math.min(o.max[ax], c.max[ax]) - Math.max(o.min[ax], c.min[ax])) / (c.max[ax] - c.min[ax]);
        lineLoad += (q.load ?? shelfLoad) * ((o.max[perp] - o.min[perp]) / 2) / 1000 * cover; // kg/m
      });
      if (!lineLoad || span < 300) return;
      const defl = tubeDeflection(p, span, lineLoad), lim = span / 250;
      calcs.push({ item: f.name, part: p.name, kind: 'tube', span: Math.round(span), load: Math.round(lineLoad * 10) / 10, defl: Math.round(defl * 10) / 10, limit: Math.round(lim * 10) / 10 });
      if (defl > lim) warnings.push(t.aTubeDefl(f.name, p.name, p.materialLabel, Math.round(span), Math.round(lineLoad), Math.round(defl * 10) / 10, Math.round(lim * 10) / 10));
    });

    // 4) tipping
    const d = f.bounds.dims;
    const mo = massOf(f.parts);
    masses.push({ item: f.name, mass: Math.round(mo.mass * 10) / 10 });
    const tip = tipping(f.parts, f.features);
    if (tip && tip.factor < 1) warnings.push(t.aTipCalc(f.name, tip.loadKg, tip.drawers, Math.round(tip.factor * 100) / 100));
    else if (tip && tip.factor < 1.5) warnings.push(t.aTipLow(f.name, tip.loadKg, tip.drawers, Math.round(tip.factor * 100) / 100));
    else if (d[1] >= 1400) warnings.push(t.aTall(f.name, d[1]));
    if (tip) calcs.push({ item: f.name, part: '', kind: 'tip', factor: Math.round(Math.min(tip.factor, 99) * 100) / 100, load: tip.loadKg, drawers: tip.drawers, mass: Math.round(tip.mass * 10) / 10 });
  }

  // 5) room
  if (room) {
    const wb = data.items.map(worldBox);
    data.items.forEach((f, i) => {
      const c = wb[i];
      const out = c.min[0] < -1 || c.min[2] < -1 || c.max[0] > room.width + 1 || c.max[2] > room.depth + 1 || c.max[1] > room.height + 1;
      if (out) errors.push(t.aNotFit(f.name, r(c.min[0]), r(c.max[0]), r(c.min[2]), r(c.max[2]), r(c.max[1]), room.width, room.depth, room.height));
      else ok.push(t.aFits(f.name));
      if (c.max[1] > room.height - 100 && c.max[1] <= room.height + 1) warnings.push(t.aCeiling(f.name));
      for (let j = i + 1; j < wb.length; j++) if (overlap(c, wb[j])) errors.push(t.aOverlap(f.name, data.items[j].name));
      for (const door of room.doors) {
        const reach = door.swing === 'in' ? door.width : 50;
        const z = wallZone(room, door.wall, door.offset, door.offset + door.width, 0, reach);
        if (c.min[0] < z.maxX && c.max[0] > z.minX && c.min[2] < z.maxZ && c.max[2] > z.minZ) warnings.push(t.aDoor(f.name, t.wall[door.wall]));
      }
      for (const w of room.windows) {
        const z = wallZone(room, w.wall, w.offset, w.offset + w.width, 0, 350);
        if (c.min[0] < z.maxX && c.max[0] > z.minX && c.min[2] < z.maxZ && c.max[2] > z.minZ && c.max[1] > w.sill) warnings.push(t.aWindow(f.name, w.sill, t.wall[w.wall]));
      }
      if (f.placement.wall) {
        const used = f.bounds.dims[2] + (f.placement.gap || 0);
        const across = f.placement.wall === 'back' || f.placement.wall === 'front' ? room.depth : room.width;
        const free = across - used;
        const moving = f.steps.some((s) => s.hardware.some((h) => /hinge|slide|dobradi|corredi/i.test(h.item)));
        if (free < 700) warnings.push(t.aWalk(f.name, r(free), moving));
      }
    });
  }
  const uniq = (a) => [...new Set(a)];
  return { errors: uniq(errors), warnings: uniq(warnings), ok: uniq(ok), calcs, masses };
}
