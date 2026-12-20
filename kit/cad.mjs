// CAD export with no dependencies: STEP (AP214, B-rep solids, one product per part, colours) and DXF (R12).
// Runs in Node (output.mjs) and inside the generated HTML (output.mjs injects this file with `export` removed),
// so keep it free of imports and Node/browser APIs.
// Input: one localized data set (see output.mjs buildData): { name, items: [{ transform, parts, features }], cut }.

// ---------- geometry ----------
const AX = { x: 0, y: 1, z: 2 };
// extrusion axis -> the two in-plane axes (u, v) so that u × v = +axis (right-handed)
const PLANE = { x: ['y', 'z'], y: ['z', 'x'], z: ['x', 'y'] };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const area2 = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

// Part -> prism: { axis, w0, w1 (extent along axis), outer: [[u,v]...] CCW, holes: [[[u,v]...] CW] } in furniture-local coords
export function partPrism(p) {
  const axis = p.type === 'tube' ? p.axis : p.thicknessAxis;
  const [ua, va] = PLANE[axis];
  const i = AX[axis], iu = AX[ua], iv = AX[va];
  const u0 = p.pos[iu], v0 = p.pos[iv], U = p.dims[iu], V = p.dims[iv];
  let outer;
  if (p.notch && axis === 'y') {
    // notch is given as [along x, along z]; plane for y is (u = z, v = x)
    const [nx, nz] = p.notch;
    const W = p.dims[0], Dz = p.dims[2], x0 = p.pos[0], z0 = p.pos[2];
    const xz = [[nx, 0], [W - nx, 0], [W - nx, nz], [W, nz], [W, Dz - nz], [W - nx, Dz - nz], [W - nx, Dz], [nx, Dz], [nx, Dz - nz], [0, Dz - nz], [0, nz], [nx, nz]];
    outer = xz.map(([x, z]) => [z0 + z, x0 + x]);
  } else {
    outer = [[u0, v0], [u0 + U, v0], [u0 + U, v0 + V], [u0, v0 + V]];
  }
  if (area2(outer) < 0) outer.reverse();
  const holes = [];
  if (p.type === 'tube') {
    const t = p.wall;
    const h = [[u0 + t, v0 + t], [u0 + t, v0 + V - t], [u0 + U - t, v0 + V - t], [u0 + U - t, v0 + t]];
    if (area2(h) > 0) h.reverse();
    holes.push(h);
  }
  for (const c of (axis === 'y' && p.cutouts) || []) {
    const h = [[c.z, c.x], [c.z + c.d, c.x], [c.z + c.d, c.x + c.w], [c.z, c.x + c.w]];
    if (area2(h) > 0) h.reverse();
    holes.push(h);
  }
  const w0 = p.pos[i], w1 = p.pos[i] + p.dims[i];
  // true 45° ends: the extrusion start/end depend on the position across the tube (planar, inclined end faces)
  let at0 = () => w0, at1 = () => w1;
  if (p.type === 'tube' && p.mitre) {
    const k = p.mitre.across, cmin = p.pos[AX[k]], cmax = cmin + p.dims[AX[k]];
    const c = (u, v) => (k === ua ? u : v);
    const off = (u, v) => (p.mitre.inner > 0 ? c(u, v) - cmin : cmax - c(u, v));
    if (p.cuts?.[0] === '45') at0 = (u, v) => w0 + off(u, v);
    if (p.cuts?.[1] === '45') at1 = (u, v) => w1 - off(u, v);
  }
  return { axis, w0, w1, at0, at1, outer, holes };
}

// Volume removed by the 45° ends of a mitred tube (section area × half its width across the cut, per end).
export function mitreLoss(p) {
  if (p.type !== 'tube' || !p.mitre) return 0;
  const [a, b] = p.section, t = p.wall;
  const ends = (p.cuts || []).filter((c) => c === '45').length;
  return (a * b - (a - 2 * t) * (b - 2 * t)) * (p.dims[AX[p.mitre.across]] / 2) * ends;
}

function toWorld(tf) {
  const th = (tf.rot * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
  const r = (v) => Math.round(v * 1e5) / 1e5;
  return {
    pt: (p) => [r(tf.x + p[0] * c + p[2] * s), r(p[1]), r(tf.z - p[0] * s + p[2] * c)],
    dir: (d) => [d[0] * c + d[2] * s, d[1], -d[0] * s + d[2] * c],
  };
}
function lift(axis, u, v, w) {
  const [ua, va] = PLANE[axis];
  const p = [0, 0, 0]; p[AX[ua]] = u; p[AX[va]] = v; p[AX[axis]] = w;
  return p;
}

// ---------- STEP ----------
function stepNum(v) {
  if (Math.abs(v) < 1e-9) v = 0;
  let s = v.toFixed(6).replace(/0+$/, '');
  if (s.endsWith('.')) return s;
  return s.includes('.') ? s : s + '.';
}
function stepStr(s) {
  let out = '';
  for (const ch of String(s ?? '')) {
    const c = ch.codePointAt(0);
    if (ch === "'") out += "''";
    else if (ch === '\\') out += '\\\\';
    else if (c < 32) out += ' ';
    else if (c > 126) out += '\\X2\\' + c.toString(16).toUpperCase().padStart(4, '0') + '\\X0\\';
    else out += ch;
  }
  return `'${out}'`;
}
function hexColor(h) {
  const n = parseInt(String(h).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => stepNum(v / 255));
}

export function toSTEP(data, fileName = 'model.step') {
  const L = [];
  let n = 0;
  const E = (s) => { n++; L.push(`#${n}=${s};`); return `#${n}`; };
  const P3 = (p) => E(`CARTESIAN_POINT('',(${p.map(stepNum).join(',')}))`);
  const DIR = (d) => E(`DIRECTION('',(${unit(d).map(stepNum).join(',')}))`);
  const AXIS = (o, z, x) => E(`AXIS2_PLACEMENT_3D('',${P3(o)},${DIR(z)},${DIR(x)})`);

  const appCtx = E(`APPLICATION_CONTEXT('automotive design')`);
  E(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${appCtx})`);
  const prodCtx = E(`PRODUCT_CONTEXT('',${appCtx},'mechanical')`);
  const pdCtx = E(`PRODUCT_DEFINITION_CONTEXT('part definition',${appCtx},'design')`);
  const mm = E(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`);
  const rad = E(`(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))`);
  const sr = E(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())`);
  const unc = E(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),${mm},'distance_accuracy_value','confusion accuracy')`);
  const ctx = E(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${unc}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${rad},${sr}))REPRESENTATION_CONTEXT('Context3D','3D'))`);

  const product = (name) => {
    const pr = E(`PRODUCT(${stepStr(name)},${stepStr(name)},'',(${prodCtx}))`);
    E(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${pr}))`);
    const pdf = E(`PRODUCT_DEFINITION_FORMATION('','',${pr})`);
    const pd = E(`PRODUCT_DEFINITION('design','',${pdf},${pdCtx})`);
    const pds = E(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);
    return { pd, pds };
  };

  const root = product(data.name);
  const rootAx = AXIS([0, 0, 0], [0, 0, 1], [1, 0, 0]);
  const rootRep = E(`SHAPE_REPRESENTATION('',(${rootAx}),${ctx})`);
  E(`SHAPE_DEFINITION_REPRESENTATION(${root.pds},${rootRep})`);

  const styled = [];
  const styleCache = new Map();
  const style = (color) => {
    if (!styleCache.has(color)) {
      const rgb = E(`COLOUR_RGB('',${hexColor(color).join(',')})`);
      const fasc = E(`FILL_AREA_STYLE_COLOUR('',${rgb})`);
      const fas = E(`FILL_AREA_STYLE('',(${fasc}))`);
      const ssfa = E(`SURFACE_STYLE_FILL_AREA(${fas})`);
      const sss = E(`SURFACE_SIDE_STYLE('',(${ssfa}))`);
      const ssu = E(`SURFACE_STYLE_USAGE(.BOTH.,${sss})`);
      styleCache.set(color, E(`PRESENTATION_STYLE_ASSIGNMENT((${ssu}))`));
    }
    return styleCache.get(color);
  };

  let occ = 0;
  for (const f of data.items) {
    const W = toWorld(f.transform);
    for (const p of f.parts) {
      const pr = partPrism(p);
      const n0 = W.dir(lift(pr.axis, 0, 0, 1)); // extrusion direction in world
      const rings = [pr.outer, ...pr.holes];
      const bottom = rings.map((r) => r.map(([u, v]) => W.pt(lift(pr.axis, u, v, pr.at0(u, v)))));
      const top = rings.map((r) => r.map(([u, v]) => W.pt(lift(pr.axis, u, v, pr.at1(u, v)))));
      // Newell normal of a loop (end faces may be inclined on mitred tubes)
      const newell = (lp) => unit(lp.reduce((nn, a2, j) => {
        const b2 = lp[(j + 1) % lp.length].p, a3 = a2.p;
        return [nn[0] + (a3[1] - b2[1]) * (a3[2] + b2[2]), nn[1] + (a3[2] - b2[2]) * (a3[0] + b2[0]), nn[2] + (a3[0] - b2[0]) * (a3[1] + b2[1])];
      }, [0, 0, 0]));

      const vmap = new Map();
      const V = (q) => {
        const k = q.map((x) => x.toFixed(4)).join(',');
        if (!vmap.has(k)) vmap.set(k, { p: q, ref: E(`VERTEX_POINT('',${P3(q)})`), id: vmap.size });
        return vmap.get(k);
      };
      const emap = new Map();
      const OE = (a, b) => {
        const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
        let e = emap.get(key);
        if (!e) {
          const dv = sub(b.p, a.p);
          const line = E(`LINE('',${P3(a.p)},${E(`VECTOR('',${DIR(dv)},${stepNum(len(dv))})`)})`);
          e = { ref: E(`EDGE_CURVE('',${a.ref},${b.ref},${line},.T.)`), a };
          emap.set(key, e);
        }
        return E(`ORIENTED_EDGE('',*,*,${e.ref},${e.a === a ? '.T.' : '.F.'})`);
      };
      const face = (loops, normal) => {
        const bounds = loops.map((lp, li) => {
          const loop = E(`EDGE_LOOP('',(${lp.map((v, j) => OE(v, lp[(j + 1) % lp.length])).join(',')}))`);
          return E(`${li ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'}('',${loop},.T.)`);
        });
        const p0 = loops[0][0].p;
        const plane = E(`PLANE('',${AXIS(p0, normal, sub(loops[0][1].p, p0))})`);
        return E(`ADVANCED_FACE('',(${bounds.join(',')}),${plane},.T.)`);
      };
      const bV = bottom.map((r) => r.map(V)), tV = top.map((r) => r.map(V));
      const faces = [];
      const bLoops = bV.map((r) => r.slice().reverse());
      faces.push(face(bLoops, newell(bLoops[0])));
      faces.push(face(tV, newell(tV[0])));
      bV.forEach((r, ri) => r.forEach((b, i) => {
        const j = (i + 1) % r.length;
        const nrm = unit(cross(sub(r[j].p, b.p), n0));
        faces.push(face([[b, r[j], tV[ri][j], tV[ri][i]]], nrm));
      }));
      const shell = E(`CLOSED_SHELL('',(${faces.join(',')}))`);
      const label = `${p.letter} ${p.name}`;
      const solid = E(`MANIFOLD_SOLID_BREP(${stepStr(label)},${shell})`);
      styled.push(E(`STYLED_ITEM('color',(${style(p.color)}),${solid})`));

      // one product per part, placed in the root assembly with an identity transform (geometry is already in world coords)
      const child = product(label);
      const ax = AXIS([0, 0, 0], [0, 0, 1], [1, 0, 0]);
      const rep = E(`ADVANCED_BREP_SHAPE_REPRESENTATION(${stepStr(label)},(${solid},${ax}),${ctx})`);
      E(`SHAPE_DEFINITION_REPRESENTATION(${child.pds},${rep})`);
      occ++;
      const nauo = E(`NEXT_ASSEMBLY_USAGE_OCCURRENCE('${occ}',${stepStr(label)},'',${root.pd},${child.pd},$)`);
      const pdsN = E(`PRODUCT_DEFINITION_SHAPE('','',${nauo})`);
      const idt = E(`ITEM_DEFINED_TRANSFORMATION('','',${ax},${rootAx})`);
      const rr = E(`(REPRESENTATION_RELATIONSHIP('','',${rep},${rootRep})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${idt})SHAPE_REPRESENTATION_RELATIONSHIP())`);
      E(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(${rr},${pdsN})`);
    }
  }
  E(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${styled.join(',')}),${ctx})`);

  const now = new Date().toISOString().slice(0, 19);
  return [
    'ISO-10303-21;', 'HEADER;',
    `FILE_DESCRIPTION(('${'workshop skill export'}'),'2;1');`,
    `FILE_NAME(${stepStr(fileName)},'${now}',(''),(''),'workshop skill','workshop skill','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));", 'ENDSEC;', 'DATA;',
    ...L, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n');
}

// ---------- DXF (R12) ----------
// Plain ASCII for CAM/CNC software: no accents, dashes or other symbols.
function dxfText(s) {
  return String(s ?? '').replace(/[–—]/g, '-').replace(/×/g, 'x').replace(/°/g, ' deg')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
}
function dxfDoc() {
  const ents = [], layers = new Map();
  const layer = (name, color) => { if (!layers.has(name)) layers.set(name, color); return name; };
  const r = (v) => Math.round(v * 1000) / 1000;
  return {
    layer,
    line(ly, x1, y1, x2, y2) { ents.push(`0\nLINE\n8\n${ly}\n10\n${r(x1)}\n20\n${r(y1)}\n30\n0\n11\n${r(x2)}\n21\n${r(y2)}\n31\n0`); },
    poly(ly, pts) { pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.line(ly, p[0], p[1], q[0], q[1]); }); },
    rect(ly, x, y, w, h) { this.poly(ly, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); },
    circle(ly, x, y, d) { ents.push(`0\nCIRCLE\n8\n${ly}\n10\n${r(x)}\n20\n${r(y)}\n30\n0\n40\n${r(d / 2)}`); },
    text(ly, x, y, h, s, center = false) {
      ents.push(`0\nTEXT\n8\n${ly}\n10\n${r(x)}\n20\n${r(y)}\n30\n0\n40\n${r(h)}\n1\n${dxfText(s)}` + (center ? `\n72\n1\n11\n${r(x)}\n21\n${r(y)}\n31\n0` : ''));
    },
    toString() {
      const lt = '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n';
      const ly = `0\nTABLE\n2\nLAYER\n70\n${layers.size}\n` + [...layers].map(([n, c]) => `0\nLAYER\n2\n${n}\n70\n0\n62\n${c}\n6\nCONTINUOUS`).join('\n') + '\n0\nENDTAB\n0\nENDSEC\n';
      return `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n${lt}${ly}0\nSECTION\n2\nENTITIES\n${ents.join('\n')}\n0\nENDSEC\n0\nEOF\n`;
    },
  };
}

// Holes drilled into the face of a sheet part, in the part's 2D frame (x along its length, y along its width).
export function partHoles(p, features) {
  const axis = p.thicknessAxis;
  const others = ['x', 'y', 'z'].filter((a) => a !== axis);
  const [la, wa] = p.dims[AX[others[0]]] >= p.dims[AX[others[1]]] ? others : [others[1], others[0]];
  const out = [], edges = [];
  for (const f of features) {
    if (f.part !== p.id || !['hole', 'screw', 'cup', 'pin', 'cam'].includes(f.kind)) continue;
    if (f.axis !== axis) {
      // drilled into an edge (dowel, cam-lock bolt): record which edge, where along it and how deep
      const k = AX[f.axis];
      const atMin = Math.abs(f.pos[k] - p.pos[k]) < 0.6, atMax = Math.abs(f.pos[k] - (p.pos[k] + p.dims[k])) < 0.6;
      if (!atMin && !atMax) continue;
      edges.push({
        along: f.axis === la ? 'L' : 'W', atMin,
        x: f.pos[AX[la]] - p.pos[AX[la]], y: f.pos[AX[wa]] - p.pos[AX[wa]],
        z: Math.round((f.pos[AX[axis]] - p.pos[AX[axis]]) * 10) / 10, dia: f.dia, depth: f.len,
      });
      continue;
    }
    const dia = f.kind === 'screw' ? (f.hole || 3) : f.dia;
    const t = p.dims[AX[axis]];
    const lenIn = f.kind === 'screw' ? Math.min(f.len, t) : f.len;
    const fromMin = Math.abs(f.pos[AX[axis]] - p.pos[AX[axis]]) < 0.6;
    out.push({
      x: f.pos[AX[la]] - p.pos[AX[la]], y: f.pos[AX[wa]] - p.pos[AX[wa]], dia,
      depth: Math.round(lenIn * 10) / 10, through: lenIn >= t - 0.01, face: fromMin ? 'B' : 'A', kind: f.kind,
    });
  }
  return { holes: out, edges, length: p.dims[AX[la]], width: p.dims[AX[wa]], la, wa };
}

const fmt = (v) => String(Math.round(v * 10) / 10);
const holeLayer = (h) => `DRILL_D${fmt(h.dia)}_${h.through ? 'THRU' : 'Z' + fmt(h.depth)}_FACE_${h.face}`;

// One drawing with every sheet part (one per letter): outline, holes by layer, label. Tubes listed as text.
export function toDXFParts(data, labels = {}) {
  const doc = dxfDoc();
  doc.layer('OUTLINE', 7); doc.layer('LABEL', 3); doc.layer('NOTE', 8);
  const allFeat = data.items.flatMap((f) => f.features || []);
  const byLetter = new Map();
  for (const f of data.items) for (const p of f.parts) { if (!byLetter.has(p.letter)) byLetter.set(p.letter, []); byLetter.get(p.letter).push(p); }
  // rows grow downwards: every drawing hangs from the row's top line
  let x = 0, top = 0, rowH = 0, y = 0;
  const MAXW = 6000, GAP = 150;
  for (const g of data.cut.groups) {
    if (g.type !== 'sheet') continue;
    // parts with the same letter can still differ in drilling (left/right sides are mirror images): one drawing per pattern
    const patterns = new Map();
    for (const p of byLetter.get(g.letter)) {
      const ph = partHoles(p, allFeat);
      const sig = [...ph.holes.map((h) => `${fmt(h.x)},${fmt(h.y)},${h.dia},${h.depth},${h.face}`), ...ph.edges.map((h) => `E${h.along}${h.atMin},${fmt(h.x)},${fmt(h.y)},${h.dia},${h.depth}`)].sort().join('|');
      if (!patterns.has(sig)) patterns.set(sig, { p, ph, n: 0, names: new Set() });
      const pt = patterns.get(sig); pt.n++; pt.names.add(p.name);
    }
    for (const { p, ph, n, names } of patterns.values()) {
      const { holes, length: Lp, width: Wp, la } = ph; // ph.edges drawn below
      const th = Math.max(18, Math.min(45, Wp * 0.12));
      if (x > 0 && x + Lp > MAXW) { x = 0; top -= rowH + GAP; rowH = 0; }
      y = top - th * 1.8 - Wp;
      if (p.notch) {
        // notch is [along x, along z]; map it to the drawing's length/width axes
        const [na, nb] = la === 'x' ? p.notch : [p.notch[1], p.notch[0]];
        doc.poly('OUTLINE', [[na, 0], [Lp - na, 0], [Lp - na, nb], [Lp, nb], [Lp, Wp - nb], [Lp - na, Wp - nb], [Lp - na, Wp], [na, Wp], [na, Wp - nb], [0, Wp - nb], [0, nb], [na, nb]].map(([px, py]) => [x + px, y + py]));
      } else doc.rect('OUTLINE', x, y, Lp, Wp);
      // openings through the panel (sink, cooktop): inner contour on its own layer
      for (const c of p.cutouts || []) {
        const ly = doc.layer('CUTOUT', 30);
        const [cx, cy, cw, ch] = la === 'x' ? [c.x - p.pos[0], c.z - p.pos[2], c.w, c.d] : [c.z - p.pos[2], c.x - p.pos[0], c.d, c.w];
        doc.rect(ly, x + cx, y + cy, cw, ch);
        if (c.label) doc.text('NOTE', x + cx + cw / 2, y + cy + ch / 2, Math.min(40, ch * 0.15), c.label, true);
      }
      for (const h of holes) { const ly = doc.layer(holeLayer(h), h.through ? 1 : 5); doc.circle(ly, x + h.x, y + h.y, h.dia); }
      // edge drilling: a slot drawn from the edge inwards (depth × diameter), centred at its position along the edge
      for (const h of ph.edges) {
        const ly = doc.layer(`EDGE_D${fmt(h.dia)}_Z${fmt(h.depth)}_AT${fmt(h.z)}`, 6);
        if (h.along === 'L') { const x0 = h.atMin ? x : x + Lp - h.depth; doc.rect(ly, x0, y + h.y - h.dia / 2, h.depth, h.dia); }
        else { const y0 = h.atMin ? y : y + Wp - h.depth; doc.rect(ly, x + h.x - h.dia / 2, y0, h.dia, h.depth); }
      }
      const nm = patterns.size > 1 ? [...names].join(' / ') : g.name;
      doc.text('LABEL', x, y + Wp + th * 0.6, th, `${g.letter}  ${nm}  ${n}x  ${fmt(g.length)} x ${fmt(g.width)} x ${fmt(g.thickness)}  ${g.materialLabel}`);
      if (holes.some((h) => h.face === 'B')) doc.text('NOTE', x, y - th * 1.4, th * 0.7, labels.faceB || 'FACE_B = drilled from the other face');
      const labelW = (`${g.letter}  ${nm}  ${n}x  ${fmt(g.length)} x ${fmt(g.width)} x ${fmt(g.thickness)}  ${g.materialLabel}`).length * th * 0.62;
      x += Math.max(Lp, labelW) + GAP; rowH = Math.max(rowH, Wp + th * 4);
    }
  }
  const tubes = data.cut.groups.filter((g) => g.type === 'tube');
  if (tubes.length) {
    y = top - rowH - GAP * 2;
    tubes.forEach((g, i) => doc.text('LABEL', 0, y - i * 60, 40, `${g.letter}  ${g.name}  ${g.qty}x  ${fmt(g.length)} mm  ${g.materialLabel}  (${g.cuts.join('/')})`));
  }
  return doc.toString();
}

// Cutting plan: each sheet as a rectangle with its parts, letters and sizes; reusable offcuts hatched by outline.
export function toDXFCutPlan(data) {
  const doc = dxfDoc();
  doc.layer('SHEET', 8); doc.layer('PART', 7); doc.layer('LABEL', 3); doc.layer('OFFCUT', 4);
  let y = 0;
  data.cut.sheets.forEach((s, i) => {
    doc.rect('SHEET', 0, y, s.length, s.width);
    doc.text('LABEL', 0, y + s.width + 40, 60, `${s.materialLabel} #${i + 1}  ${s.length} x ${s.width}  ${s.usage}%`);
    for (const p of s.parts) {
      const py = y + s.width - p.y - p.h; // DXF y grows upward
      doc.rect('PART', p.x, py, p.w, p.h);
      doc.text('LABEL', p.x + p.w / 2, py + p.h / 2, Math.max(25, Math.min(80, Math.min(p.w, p.h) * 0.25)), `${p.letter} ${fmt(p.rot ? p.h : p.w)}x${fmt(p.rot ? p.w : p.h)}`, true);
    }
    for (const o of s.offcuts || []) {
      const oy = y + s.width - o.y - o.h;
      doc.rect('OFFCUT', o.x, oy, o.w, o.h);
      doc.text('OFFCUT', o.x + o.w / 2, oy + o.h / 2, 30, `${fmt(o.w)}x${fmt(o.h)}`, true);
    }
    y -= s.width + 400;
  });
  return doc.toString();
}

// ---------- cut lists for panel-saw / optimiser software ----------
// Only sheet parts cut from stock (made-to-order worktops are left out). Sizes are CUT sizes (edge banding discounted).
const sheetGroups = (data) => data.cut.groups.filter((g) => g.type === 'sheet' && !g.sold);
const clean = (s, bad) => String(s ?? '').replace(bad, ' ').replace(/\s+/g, ' ').trim();
const num1 = (v) => String(Math.round(v * 10) / 10);

// cutlistoptimizer.com — "Import" accepts Length,Width,Qty,Material,Label,Enabled (comma-separated, no commas in values).
export function toCutlistOptimizer(data) {
  const rows = ['Length,Width,Qty,Material,Label,Enabled'];
  for (const g of sheetGroups(data)) rows.push([num1(g.cutLength), num1(g.cutWidth), g.qty, clean(g.materialLabel, /[,;"]/g), clean(`${g.letter} ${g.name}`, /[,;"]/g), 'true'].join(','));
  return rows.join('\n') + '\n';
}

// cutlistevo.com — tab-separated: Length, Width, Thickness, Quantity, Rotation (L = locked to the grain, R = may rotate), Name, Material, Banding.
export function toCutlistEvo(data) {
  const rows = [['Length', 'Width', 'Thickness', 'Quantity', 'Rotation', 'Name', 'Material', 'Banding'].join('\t')];
  for (const g of sheetGroups(data)) {
    const band = g.edge && (g.edge.l || g.edge.w) ? 'Y' : 'N';
    rows.push([num1(g.cutLength), num1(g.cutWidth), num1(g.thickness), g.qty, g.grain ? 'L' : 'R', clean(`${g.letter} ${g.name}`, /[\t\n]/g), clean(g.materialLabel, /[\t\n]/g), band].join('\t'));
  }
  return rows.join('\n') + '\n';
}

// Generic panel-saw list: semicolon-separated, decimal point, one header row — maps column by column into
// Promob Cut Pro, Corte Certo, MaxCut, OptiCut, SmartCut and most shop software ("import CSV" + column layout).
// Edge columns: 1 = banded, 0 = not (L1/L2 = the two long edges, W1/W2 = the two short edges).
export function toPanelSawCSV(data) {
  const head = ['Letter', 'Name', 'Material', 'Thickness', 'Qty', 'Length', 'Width', 'Grain', 'EdgeL1', 'EdgeL2', 'EdgeW1', 'EdgeW2', 'FinishedLength', 'FinishedWidth', 'Note'];
  const rows = [head.join(';')];
  for (const g of sheetGroups(data)) {
    const e = g.edge || { l: 0, w: 0 };
    rows.push([g.letter, clean(g.name, /[;"\n]/g), clean(g.materialLabel, /[;"\n]/g), num1(g.thickness), g.qty, num1(g.cutLength), num1(g.cutWidth), g.grain ? 1 : 0,
      e.l >= 1 ? 1 : 0, e.l >= 2 ? 1 : 0, e.w >= 1 ? 1 : 0, e.w >= 2 ? 1 : 0, num1(g.length), num1(g.width), clean(g.note, /[;"\n]/g)].join(';'));
  }
  return rows.join('\n') + '\n';
}
