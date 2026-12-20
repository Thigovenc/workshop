# Kit API

Everything in millimetres. `import { Project, edge } from '<skill>/kit/furniture.mjs'`.

**Texts:** anywhere this page says "text" or "name", pass a string or `{ pt: '…', en: '…' }`. Strings appear
unchanged in every language of the viewer; `{ pt, en }` objects follow the PT | EN switch. Arrays work too:
`tools: { pt: ['Furadeira'], en: ['Drill'] }`.

## Project files: `defineProject` (editable in the page) and `defineConcepts` (options)

```js
import { defineProject, defineConcepts, Project } from '<skill>/kit/furniture.mjs';

export default defineProject({
  meta: import.meta,                 // required: the file builds and saves when run with node
  out: './output',                   // default
  params: {
    width: { value: 1700, min: 900, max: 2400, step: 10, label: { pt: 'Comprimento', en: 'Length' } },
    top:   { value: 'MDF 25 wood', label: { pt: 'Tampo', en: 'Top' }, options: [{ value: 'MDF 18 wood', label: 'MDF 18' }, 'MDF 25 wood'] },
    doors: { value: true, label: { pt: 'Com portas', en: 'With doors' } },   // boolean → checkbox
  },
  build: (P) => { const p = new Project({ ... }); /* uses P.width, P.top… */ return p; },
});
```
The page gets a **Dimensions** tab: the user changes the values and everything (3D, parts, cutting plan, steps,
quote, STEP/DXF downloads) is rebuilt in the browser. `build` is shipped to the page as source code, so it must use
only `P` and kit names (`Project`, `edge`, materials…) — no constants or imports from outside `build`.

```js
export default defineConcepts({
  meta: import.meta,
  concepts: [
    { title: { pt: 'Estrutura recuada', en: 'Set-back frame' }, description: { pt: '…', en: '…' }, build: () => new Project(...) },
    { title: { pt: 'Régua traseira', en: 'Back strip' }, description: { … }, build: () => … },
  ],
});
```
One page with option pills (A, B, C) in the header: each option is a full build to compare (size, parts, weight,
cost). Use it before detailing when the brief is ambiguous.

## Project

```js
const p = new Project({
  name: 'Living room',              // required
  lang: 'en',                       // 'pt' | 'en' | 'es' — language the viewer opens in (and of cut-list.csv)
  langs: ['pt', 'en'],              // languages embedded in the HTML (default pt + en; es + en + pt when lang is 'es') — one entry = no switch
  edgeThickness: 0,                 // edge banding discounted from cut sizes: 0 = thin tape; 1 or 2 = ABS
  loads: { shelf: 75 },             // kg/m² on horizontal panels for the sag check (30 decor, 50 clothes, 75 general, 100–150 books)
  autoWeld: true,                   // weld beads added wherever two tubes touch
  description: 'TV unit + panel',   // shown in the Project tab
  room: {                           // optional — without it the furniture is shown on its own
    name: 'Living room', width: 4000, depth: 3500, height: 2600,
    doors:   [{ wall: 'front', offset: 300, width: 800, height: 2100, swing: 'in', hinge: 'left' }],
    windows: [{ wall: 'right', offset: 1000, width: 1500, height: 1200, sill: 1000 }],
  },
});
p.assume('text');           // assumed size/decision → shown to the user (write it in `lang`)
p.prices({                  // optional — the user can type/edit every price in the Quote tab of the HTML
  currency: 'BRL',
  sheets: { 'MDF 18 white': 389.9 }, tubes: { 'Tube 30x30': 98 },
  edgePerMeter: 1.2,                                // or { 'MDF 18 wood': 1.8 }
  hardware: [{ match: 'hinge|dobradi', price: 9.9 }], // regex tested against the hardware item text (both languages)
  labor: { rate: 55, hours: null },                 // hours: null = estimated from parts/steps
  margin: 0.3, extras: [{ item: 'Delivery', price: 80 }],
});
await p.save('./output');   // writes index.html, project.json, cut-list.csv, model.step, parts.dxf, cutting-plan.dxf; prints the audit
```

**Walls:** `back`, `left`, `right`, `front` (the front is where the door usually is). The room spans x = 0 to
`width` and z = 0 (back wall) to `depth`. `offset` is always measured **from the left corner of someone standing
inside the room facing that wall**. E.g. wall `right`, offset 1000 = 1 m from the corner with the back wall.
Doors: `swing: 'in' | 'out'`, `hinge: 'left' | 'right'` (as seen from inside).

## Furniture

```js
const f = p.furniture({ name: 'TV unit', wall: 'back', offset: 500, gap: 0 });
// or free placement in the room: p.furniture({ name, x, z, rotation })   (degrees, 0 = back to the back wall)
f.note('Anchor to the wall with 2 brackets.');
```

The back-left-bottom corner of the piece (local origin) sits at `offset` along the wall and against it
(+`gap`). Parts with negative `pos` (e.g. a top with overhang) extend past the origin — compensate with
`gap`/`offset`, otherwise the audit reports it doesn't fit.

## Assembly step

```js
f.step({
  title: 'Fix the top',
  text: 'Say what to do, where to drill, what to measure. Use the real sizes.',
  hardware: [{ item: 'Chipboard screw 4.0×30 mm', qty: 6, unit: 'pc' }],   // unit: pc | kg | pair | bottle | m
  tools: ['Drill', '4 mm bit'],
  tip: 'optional — one workshop tip',
  detail: { at: [x, y, z], r: 200, dir: [0.4, -0.2, -1] },   // optional — "zoom into the joint" frames this point (local coords); dir = optional view direction (from the point towards the camera)
});
```
Parts created after `step()` belong to it (highlighted and "flying into place" in 3D). Steps without parts are
fine for cutting, finishing, checks. Hardware from all steps adds up in the Shopping tab.

## Primitives

```js
f.panel({ name, pos: [x, y, z], dims: [dx, dy, dz], material, edge: { l: 0..2, w: 0..2 }, notch: [a, b], note, braced, load,
          cutouts: [{ x, z, w, d, label }] });
```
- `cutouts`: openings through a **horizontal** panel (sink, hob, cable grommet), in furniture coords (x, z = min
  corner). Must leave material all round. Cut in 3D and STEP, drawn on the `CUTOUT` layer of `parts.dxf`.
- One of `dims` must equal the material thickness (that's how the kit knows the orientation).
- `edge`: how many edges along the **length** (l) and **width** (w) of the cut part get edge banding. Use
  `edge(sideA, nA, sideB, nB)` when you know "the front edge measures X" and don't want to think about which
  side is the length.
- `notch`: only for horizontal panels that wrap around legs (a × b notch at the 4 corners).
- `braced: true`: screwed on both sides and locked by the back panel (cabinet bottom/top) — skipped by the span warning.

```js
f.tube({ name, pos: [x, y, z], axis: 'x' | 'y' | 'z', length, profile: 'Tube 30x30', cuts: ['90', '90'], brace, flip });
```
- `pos` = minimum corner. Upright tube: section takes `section[0]` in x and `section[1]` in z. Lying: `section[1]` is the height.
- 45° cuts (`['45', '45']`) for mitred frames — length measured on the long side. Add
  `mitre: { across: 'x' | 'y' | 'z', inner: 1 | -1 }` (the axis across the tube in the frame's plane, and which way
  the inside of the corner is) to model the true 45° ends in 3D and STEP; `mitreFrame()` does it for you.
- `flip: true` swaps the section sides (a 50×30 rail standing 50 tall).
- `brace: true` for bracing members that carry no load from above (low rails): skipped by the span warning.

A `metalFrame` with `finish: false` leaves out the paint step: add your extra tubes (with `weld` features), then call
`f.finishFrame(fr)` so painting comes after all welding.

## Features — hardware and drilling (`f.feature`)

Drawn in 3D (toggle "Hardware", see through panels with "X-ray") and, for holes on a sheet's face, exported to
`parts.dxf` on layers `DRILL_D{dia}_{THRU|Z{depth}}_FACE_{A|B}`. A feature belongs to the current step and moves
with its `part` in the exploded view. The assemblies add their own; add them for custom parts.

```js
f.feature({ kind: 'screw',  part: side, pos: [x, y, z], axis: 'x', dir: 1, dia: 4, len: 50, hole: 3 }); // hole = pilot Ø in the part
f.feature({ kind: 'hole',   part: door, pos, axis: 'z', dir: -1, dia: 5, len: 18 });   // plain drilling (len ≥ thickness = through)
f.feature({ kind: 'cup',    part: door, pos, axis: 'z', dir: 1, dia: 35, len: 12 });   // hinge cup
f.feature({ kind: 'pin',    part: side, pos, axis: 'x', dir: -1, dia: 5, len: 10 });   // shelf pin hole + pin
f.feature({ kind: 'dowel' | 'cam', part, pos, axis, dir, dia, len });                // wood dowel / cam-lock cam
// a 'hole' whose axis is NOT the panel's thickness axis and starts on an end face = edge drilling (DXF layer EDGE_…)
f.feature({ kind: 'hinge' | 'slide' | 'handle' | 'bracket' | 'cap' | 'weld', part, pos, size: [dx, dy, dz] }); // boxes, pos = min corner
f.feature({ kind: 'post', part, pos, axis: 'y', dir: 1, dia: 35, len: 400 }); // illustrative cylinder (e.g. monitor-arm pole)
```
`pos` is on the surface where the drill/screw enters; `dir` points into the material along `axis`.

## Ready-made assemblies

### `f.cabinet({...})` — sheet carcass with full-height sides
| option | default | |
|---|---|---|
| `x, y, z` | 0 | back-left-bottom corner |
| `width, height, depth` | — | outside; depth includes the back panel, not doors/fronts |
| `material` | `'MDF 18 white'` | carcass |
| `back` | `'HDF 3 white'` | `null` for no back |
| `kick` | 0 | kick plate height (the bottom moves up) |
| `shelves` | 0 | evenly spaced, on 5 mm pins |
| `doors` | 0 | full overlay, 2 mm gap, 3 mm between doors, hinge count from height |
| `drawers` | 0 | 15 mm box + HDF bottom, overlay fronts |
| `slides` | `'ball'` | `'ball'` = side-mounted ball-bearing (12.5 mm/side) · `'undermount'` = concealed soft-close (5 mm/side, box 10 mm shorter, bottom recessed 13 mm, rear hook holes drilled) |
| `sliding` | 0 | sliding doors (2–3) on top/bottom tracks in front of the carcass |
| `dividers` | 0 | vertical dividers → equal bays (not with drawers) |
| `shelves` | 0 | number, or an array per bay (`[1, 5]`) |
| `rails` | `false` | wardrobe rail: `true` or per bay (`[true, false]`); shelves in a rail bay go above it (hat shelf) |
| `joint` | `'screw'` | `'dowel'` (glued, invisible) or `'camlock'` (minifix, knock-down) — drilling goes to the DXF |
| `frontMaterial` | = material | doors and fronts |
| `drawerMaterial` | `'MDF 15 white'` | drawer boxes |
| `handle` | localized "Handle" | text in the shopping list |
| `hinges` | from door height | hinges per door (2 up to 900 mm, 3 to 1600, 4 to 2000, then 5) — the mounting-plate pilot holes (Ø5 × 10, 37 mm from the front, 32 mm apart) go to the DXF |
| `topRails` | `false` | two 100 mm rails instead of a full top (kitchen base units under a worktop) |
| `name` | localized "Cabinet" | prefix of part names |

Doors and drawers in one cabinet: no — stack two cabinets (`y` of the second = height of the first) or build
a divider with single panels. Returns `{ x, y, z, width, height, depth, thickness, bays, ids }` (depth includes
fronts; `ids` = part ids of `sideL`, `sideR`, `bottom`, `top`, `frontRail` for attaching your own features).

### `f.table({...})` — top on a steel frame set back from the edges
| option | default | |
|---|---|---|
| `width, depth, height` | — | outside of the top; height to the top surface |
| `top` | `'MDF 25 wood'` | top material |
| `overhang` | 50 | mm the top passes the frame: number or `{ front, back, left, right }` — ≥ 100 leaves room for clamps |
| `profile` | `'Tube 40x40'` | frame tube |
| `lowRails` | `['sides', 'back']` | low bracing rails (`'front'` too, if no legs go there) |
| `lowHeight` | 150 | height of the low rails |
| `crossbars` | `'auto'` | centre rail under the top |
| `topLoad` | project default | kg/m² for the sag check |

### `f.bed({...})` — steel bed with slats
| option | default | |
|---|---|---|
| `mattress` | `[1380, 1880]` | width × length (10 mm clearance is added around) |
| `height` | 300 | top of the slats |
| `profile` | `'Tube 40x40'` | frame |
| `slats` | `'Pine panel 18'` | slat material; `slatWidth` 70, `slatGap` 50 |
| `headboard` | `null` | `{ height: 1000, material: 'MDF 18 wood' }` |
Length runs along z (headboard at z = 0). Adds middle legs and a centre rail for widths > 1000. Slats check sag at 150 kg/m².

### `f.mitreFrame({ x, y, z, width, height, profile, plane: 'xy' | 'xz' })`
Four tubes cut at 45°, lengths measured outside. The mitred ends are real geometry in the page and the STEP.

### `f.metalFrame({...})` — 4 legs + rings of rails
| option | default | |
|---|---|---|
| `width, height, depth` | — | outside of the frame (without the top) |
| `profile` | `'Tube 30x30'` | see catalog |
| `levels` | `[height]` | heights of the **top** of each ring of rails (front, back and sides) |
| `sideRails` | `[]` | heights of rails on the sides only (e.g. a desk, so knees don't hit) |
| `joint` | `'weld'` | `'bolt'` = angle brackets + self-drilling screws (no welder) |
| `centerRail` | `'auto'` | centre rail when the clear width exceeds 900 mm |
| `feet` | `true` | tube caps on the legs |
| `name` | localized "Frame" | prefix of step titles |
| `finish` | `true` | `false` = leave out the paint step; add your tubes, then `f.finishFrame(fr)` |

Rails sit BETWEEN the legs: front/back = width − 2 × side; sides = depth − 2 × side.
Returns `fr` with `levels`, `a`, `b` (tube sides) etc. for `shelvesOnFrame`.

### `f.shelvesOnFrame(fr, { material, levels: 'all' | [..], overhang: 0 })`
One panel per level, resting on the ring. Levels below the top get corner notches for the legs.
`overhang` = how far the panel extends past the frame on each side.

### `p.kitchen({...})` — a whole kitchen (method of the **project**)
```js
p.kitchen({
  name: { pt: 'Cozinha', en: 'Kitchen', es: 'Cocina' }, wall: 'back', offset: 50,   // or x, z, rotation
  height: 900, depth: 600, plinth: 150, worktop: 'Granite 20 black', worktopMax: 3000,
  material: 'MDP 18 white', frontMaterial: 'MDF 18 wood', back: 'HDF 3 white', slides: 'undermount', handle,
  upper: 'auto', upperBottom: 1500, upperHeight: 700, upperDepth: 350, fridgeHeight: 1850,
  base: [
    { type: 'fridge', width: 700 },                 // tall: splits the base run, nothing above
    { type: 'drawers', width: 450, drawers: 3 },
    { type: 'sink', width: 800, bowl: [650, 380] }, // no back, no shelf; worktop cut-out + bowl drawn
    { type: 'dishwasher', width: 600 },             // gap under the worktop
    { type: 'cooktop', width: 800, hob: [560, 490], drawers: 2 },
    { type: 'oven', width: 600 },                   // housing: oven shelf + fixed front below
    { type: 'doors', width: 450, doors: 1, shelves: 1 },
    { type: 'gap', width: 600, label: { pt: 'Máquina de lavar', en: 'Washing machine' } },
  ],
});
```
Base units sit on 4 adjustable legs each (top rails, not a full top), joined with 4 screws per joint; a plinth
board runs under each row of adjoining units, 50 mm back from the doors. The worktop covers the whole run (split
at a module joint when longer than `worktopMax`). `upper: 'auto'` puts a wall unit over every base module (two
over modules wider than 600), a hood over the cooktop and nothing over the fridge; or pass a list
`[{ type: 'doors' | 'open' | 'hood' | 'gap', width, doors, shelves, height, bottom, depth }]` left to right.
Each continuous run becomes its own piece of furniture (`{ base: [...], upper: [...] }` is returned). Carcass
depth = `depth − front − 22`; carcass height = `height − worktop − plinth`.

## Materials (`kit/materials.mjs`, display names in `kit/i18n.mjs`)
Sheets (Brazil 2750×1840): `MDF 6/15/18/25 white`, `MDF 15/18/25 wood`, `MDF 18 black/grey`, `MDP 15/18 white`,
`MDP 18 wood`, `HDF 3 white`. Plywood/pine (BR sizes): `Plywood 15/18`, `Marine plywood 20`, `Pine panel 18/25`.
4 × 8 ft (2440×1220): `Plywood 12 4x8`, `Plywood 18 4x8`, `MDF 18 4x8`, `Hardboard 3 4x8`.
Europe (2800×2070): `MDF 18 EU`, `Chipboard 18 white EU`.
Tubes (6 m bars): `Tube 20x20, 30x20, 30x30, 40x20, 40x40, 50x30, 50x50`.
Made to order (`sold: 'cut'`: listed under "Made to order" with size and cut-outs, not packed on sheets, priced per
m² with `prices({ orders: { 'Granite 20 black': 450 } })`): `Worktop 38 laminate`, `Worktop 38 wood`,
`Granite 20 black`, `Granite 20 grey`, `Quartz 20 white`.
Custom: `{ name: 'MDF 18 Walnut', type: 'sheet', thickness: 18, sheet: [2750, 1840], color: '#5b3b25', grain: true }`.

## Output
Files: `index.html`, `project.json`, `cut-list.csv`, `model.step`, `parts.dxf`, `cutting-plan.dxf`,
`cut-panel-saw.csv` (`;`, decimal point: Letter, Name, Material, Thickness, Qty, Length, Width, Grain 0/1,
EdgeL1, EdgeL2, EdgeW1, EdgeW2, FinishedLength, FinishedWidth, Note — map the columns once in Cut Pro, Corte
Certo, MaxCut, OptiCut…), `cut-optimizer.csv` (cutlistoptimizer.com import) and `cut-evo.txt` (cutlistevo.com).
Cut sizes everywhere; made-to-order parts are left out of the optimiser files.

`output/project.json` = `{ default, langs: { pt: {...}, en: {...} } }`; each language has everything
(`cut.groups` also carry `cutLength`/`cutWidth`; `cut.sheets[].offcuts` lists reusable offcuts ≥ 300 × 100 mm;
`quote` has the default prices and the labour estimate): `cut.groups` (parts grouped by letter with qty and sizes), `cut.sheets`,
`cut.bars`, `cut.shopping`, `audit`. Read sizes from here when quoting them in the reply.
