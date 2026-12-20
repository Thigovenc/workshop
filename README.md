<div align="center">

# 🪚 workshop

**A Claude skill that designs furniture in wood and steel tube — and shows you exactly how to build it.**

From *"I want a 1.70 m desk with room for a monitor arm"* to a buildable project: 3D model in your room,
exploded view, step-by-step assembly with every screw and hinge, cut list, cutting plan, shopping list, quote and
CAD files — in one offline HTML page. In English, Portuguese and Spanish.

[**🇧🇷 Leia em português**](README.pt-BR.md) · [![test](https://github.com/Thigovenc/workshop/actions/workflows/test.yml/badge.svg)](https://github.com/Thigovenc/workshop/actions/workflows/test.yml)

![The desk being assembled step by step, each part moving into place](docs/assembly.gif)

</div>

---

## Why

Most "AI furniture" stops at a pretty picture. A woodworker or a metalworker needs **numbers that are right**: the
shelf is not 800 mm, it is 764 mm because it sits between two 18 mm sides; the rail is 1,420 mm because it goes
between two 40 mm legs. **workshop** splits the job: Claude decides *what* to build (sizes, material, joints) and a
small deterministic kit computes *every part*, checks the design and draws it.

Inspired by [anatomy](https://github.com/wheresryan22/anatomy), which explains how objects work, `workshop`
explains how to *make* them.

## What you get

| | |
|---|---|
| 🧊 **3D in your room** | Walls, door swing and windows; the audit warns if a piece blocks the door, covers a window or squeezes the walkway |
| 🧩 **Exploded view & assembly steps** | Each step animates its parts into place, with the hardware drawn in 3D (screws, hinge cups, shelf pins, slides, cam locks, dowels, welds), **X-ray** and a **zoom on each joint** |
| 📐 **Editable dimensions** | Change length, height, tube or board *in the page* — parts, cutting plan, steps, quote and CAD files are rebuilt in the browser |
| 🅰🅱 **Concept options** | For open briefs, 2–3 complete alternatives side by side before detailing one |
| 🪵 **Cut list & cutting plan** | Letters per part, cut sizes discounting thick edge banding, guillotine sheet plan (multi-heuristic) with reusable offcuts, 6 m tube bars, printable **part labels** |
| 🛒 **Shopping list & quote** | Sheets, bars, edge banding, hardware; editable unit prices remembered in your browser, labour and margin |
| 🤝 **Client proposal** | One printable page for the client — pictures, sizes, materials, price, lead time and payment terms, no workshop details |
| 🍳 **Kitchens** | A whole kitchen from a list of modules: drawers, sink, dishwasher, hob, oven housing, fridge; legs and recessed plinth, worktop with cut-outs (granite, quartz or laminate ordered cut to size), wall units with a hood gap |
| 🔬 **Engineering checks** | Collisions, loose parts, shelf **sag** with load and creep, tube deflection, **weight**, **tipping** with 22.7 kg on an open drawer |
| 📦 **CAD export** | **STEP** (one solid per part, colours, true 45° mitres and cut-outs — Fusion, SolidWorks, FreeCAD), **DXF** with face *and edge* drilling by layer (CNC) and cut-outs, cutting-plan DXF, STL/OBJ |
| ✂️ **For the panel shop** | Cut list as CSV, plus files that cutting software imports: a generic `;` list with grain and edge columns (Cut Pro, Corte Certo, MaxCut, OptiCut…), [CutList Optimizer](https://cutlistoptimizer.com) and [CutList Evo](https://cutlistevo.com) |
| 📷 **From a photo or a sketch** | Send a picture of furniture you like or a hand drawing with measurements — Claude reads it, lists what it read and what it assumed |
| 🌍 **PT ⇄ EN ⇄ ES, mm ⇄ in** | One switch translates everything (inch mode converts the sizes inside the steps too); measuring tape; assembly **video**; print/PDF |
| ✈️ **Offline** | A single ~1 MB HTML file, three.js embedded — open it on a phone in the workshop |

### Examples

Each folder has the `project.mjs` Claude wrote and the generated `output/` (open `index.html` in any browser).

| Example | What it shows |
|---|---|
| [`kitchen-pt`](examples/kitchen-pt) | 3.90 m straight kitchen: granite worktop with cut-outs, undermount slides, oven housing, wall units — PT/EN/ES, editable |
| [`office-desk-pt`](examples/office-desk-pt) | 1.70 m desk on a set-back steel frame (room for a monitor-arm clamp on any edge) — editable |
| [`desk-concepts-pt`](examples/desk-concepts-pt) | Three concepts for the same desk brief, side by side |
| [`wardrobe-en`](examples/wardrobe-en) | Sliding-door wardrobe with two bays, rail and hat shelf — editable |
| [`bedroom-office-pt`](examples/bedroom-office-pt) | A room: industrial shelf, desk and chest of drawers, with door and window checks |
| [`garage-workshop-en`](examples/garage-workshop-en) | Workbench and storage for a garage |

### Ready-made assemblies

`kitchen` (whole kitchens from a list of modules) · `table` (top on a set-back steel frame) · `cabinet` (doors,
drawers on ball-bearing or undermount slides, sliding doors, dividers, wardrobe rails; screw / dowel / cam-lock
joints; hinge-plate drilling) · `metalFrame` + `shelvesOnFrame` · `bed` (frame, middle legs, slats, headboard)
· `mitreFrame` (true 45° corners) — and anything else from `panel()` and `tube()`.

![A straight kitchen: fridge, drawers, sink, dishwasher, hob over drawers and an oven housing, with wall units](examples/kitchen-pt/preview.png)

## Install

**Claude (app)** — zip this repository's folder (or use *Code → Download ZIP*) and add it as a skill in Claude
(where your plan allows custom skills).

**Claude Code** — copy the folder into your skills directory:

```bash
git clone https://github.com/Thigovenc/workshop ~/.claude/skills/workshop
```

Then just ask, in any of the three languages:

- *"Design a 1.70 × 0.60 m desk in steel tube with room for a monitor arm"*
- *"Quero um guarda-roupa de 1,60 m com portas de correr"*
- *"Cocina lineal de 3,20 m con fregadero, lavavajillas y horno, encimera de cuarzo"*
- a photo of a piece you like + *"something like this, 1.20 m wide"*

## Use the kit directly (Node 18+, no dependencies)

```js
import { defineProject, Project } from './kit/furniture.mjs';

export default defineProject({
  meta: import.meta,
  params: { width: { value: 1700, min: 900, max: 2400, step: 10, label: { pt: 'Comprimento', en: 'Length' } } },
  build: (P) => {
    const p = new Project({ name: { pt: 'Mesa', en: 'Desk' }, lang: 'en' });
    p.furniture({ name: { pt: 'Mesa', en: 'Desk' } })
     .table({ width: P.width, depth: 600, height: 750, overhang: 100, profile: 'Tube 40x40' });
    return p;
  },
});
```

```bash
node project.mjs        # → output/index.html, cut-list.csv, model.step, parts.dxf, cutting-plan.dxf, cut-*.csv
node scripts/test.mjs   # builds every example, checks the audit and (optionally) validates the CAD files
node scripts/gif.mjs examples/office-desk-pt/output   # records the assembly as a GIF (Playwright + ffmpeg)
```

A kitchen is one call on the project:

```js
p.kitchen({
  wall: 'back', worktop: 'Granite 20 black', frontMaterial: 'MDF 18 wood', slides: 'undermount',
  base: [
    { type: 'fridge', width: 700 }, { type: 'drawers', width: 450 }, { type: 'sink', width: 800 },
    { type: 'dishwasher', width: 600 }, { type: 'cooktop', width: 800 }, { type: 'oven', width: 600 },
  ],
});
```

| Output file | For |
|---|---|
| `index.html` | The page: 3D, steps, parts, cutting plan, shopping, quote, client proposal — offline |
| `cut-list.csv` | Cut list in your language (Excel, the panel shop) |
| `cut-panel-saw.csv` | Generic `;` list with grain and edge columns — Cut Pro, Corte Certo, MaxCut, OptiCut… |
| `cut-optimizer.csv` · `cut-evo.txt` | [CutList Optimizer](https://cutlistoptimizer.com) · [CutList Evo](https://cutlistevo.com) import |
| `model.step` | CAD assembly, one solid per part |
| `parts.dxf` · `cutting-plan.dxf` | Parts with drilling and cut-outs by layer (CNC) · sheets with the parts laid out |
| `project.json` | Every number, per language |

Full API: [`references/kit-api.md`](references/kit-api.md).

## How it works

```
your request ─► Claude (SKILL.md + references) ─► project.mjs
                                                      │
                     kit/  furniture → cutlist → audit/mechanics → bundle → cad
                                                      │
                     output/  index.html (viewer + data + kit)  ·  STEP  ·  DXF  ·  CSV for cutting software
```

- **`SKILL.md`** — the workflow Claude follows (understand, or read a photo/sketch → concepts → materials → script →
  check → deliver).
- **`references/`** — standard dimensions, accessory clearances, materials, joinery & hardware, assembly writing, API.
- **`kit/`** — pure ES modules; the same code runs in Node and, bundled, inside the page.
- **`scripts/`** — `test.mjs` (builds every example and `fixtures/`), `check_cad.py`, `screenshot.mjs`, `gif.mjs`.
- **Validation** — the STEP files are checked in OpenCascade (valid solids, exact volumes and positions) and the
  DXFs with `ezdxf` (`scripts/check_cad.py`). GitHub Actions runs it all on every push.

## Limits

General guidance for furniture, not structural design: be conservative with anything people sit, sleep or climb on.
Sheet sizes and hardware vary by country and supplier — confirm before buying. Undermount-slide clearances differ by
brand — check the maker's sheet. It has not yet been validated on enough real builds: that is the next step (below).

## Help it get better — build something

The numbers are checked by code; the **steps, hardware and shopping list** need real workshops. If you build (or
quote) something with it, follow the short [field test](docs/field-test.md) and open a *Field report* issue —
every report becomes a fix or a better default. Code contributions: [CONTRIBUTING.md](CONTRIBUTING.md).

## Roadmap

Corner kitchen units (L and U) and tall oven/pantry units · inset and handleless doors · more cutting-software
formats confirmed with shops · a standalone app with a furniture library, connected to an AI.

## License

[MIT](LICENSE) © Thiago Venceslau. Embeds [three.js](https://threejs.org) (MIT).
