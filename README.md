<div align="center">

# 🪚 workshop

**A Claude skill that designs furniture in wood and steel tube — and shows you exactly how to build it.**

From *"I want a 1.70 m desk with room for a monitor arm"* to a buildable project: 3D model in your room,
exploded view, step-by-step assembly with every screw and hinge, cut list, cutting plan, shopping list, quote and
CAD files — in one offline HTML page.

[**🇧🇷 Leia em português**](README.pt-BR.md) · [**▶ Live demos**](https://thigovenc.github.io/workshop/) · [**⬇ Download the skill**](https://github.com/Thigovenc/workshop/releases/latest)

![Bedroom with an industrial shelf, a desk and a chest of drawers](examples/bedroom-office-pt/preview.png)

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
| 🔬 **Engineering checks** | Collisions, loose parts, shelf **sag** with load and creep, tube deflection, **weight**, **tipping** with 22.7 kg on an open drawer |
| 📦 **CAD export** | **STEP** (one solid per part, colours — Fusion, SolidWorks, FreeCAD), **DXF** with face *and edge* drilling by layer (CNC), cutting-plan DXF, STL/OBJ, CSV |
| 🌍 **PT ⇄ EN, mm ⇄ in** | One switch translates everything; measuring tape; assembly **video** recording; print/PDF |
| ✈️ **Offline** | A single ~1 MB HTML file, three.js embedded — open it on a phone in the workshop |

### Ready-made assemblies

`table` (top on a set-back steel frame) · `cabinet` (doors, drawers, sliding doors, dividers, wardrobe rails;
screw / dowel / cam-lock joints) · `metalFrame` + `shelvesOnFrame` · `bed` (frame, middle legs, slats, headboard)
· `mitreFrame` — and anything else from `panel()` and `tube()`.

## Live demos

| Demo | |
|---|---|
| [Office desk with editable dimensions](https://thigovenc.github.io/workshop/examples/office-desk-pt/output/index.html) | Open the **Medidas / Dimensions** tab |
| [Wardrobe — hanging rail, shelves, sliding doors, cam locks](https://thigovenc.github.io/workshop/examples/wardrobe-en/output/index.html) | Look at the cutting plan and labels |
| [Three desk concepts](https://thigovenc.github.io/workshop/examples/desk-concepts-pt/output/index.html) | Switch between options A · B · C |
| [Bedroom with three pieces](https://thigovenc.github.io/workshop/examples/bedroom-office-pt/output/index.html) | Room, door swing, window |
| [Garage workbench + tool cabinet](https://thigovenc.github.io/workshop/examples/garage-workshop-en/output/index.html) | Welded frame, quote in USD |

## Install

**Claude (app)** — download `workshop.skill` from the [latest release](https://github.com/Thigovenc/workshop/releases/latest)
and add it as a skill in Claude (where your plan allows custom skills).

**Claude Code** — copy the folder into your skills directory:

```bash
git clone https://github.com/Thigovenc/workshop ~/.claude/skills/workshop
```

Then just ask: *"Design a 1.70 × 0.60 m desk in steel tube with room for a monitor arm"* or
*"quero um guarda-roupa de 1,60 m com portas de correr"*.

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
node project.mjs        # → output/index.html, cut-list.csv, model.step, parts.dxf, cutting-plan.dxf
node scripts/test.mjs   # builds every example, checks the audit and (optionally) validates the CAD files
```

Full API: [`references/kit-api.md`](references/kit-api.md).

## How it works

```
your request ─► Claude (SKILL.md + references) ─► project.mjs
                                                      │
                     kit/  furniture → cutlist → audit/mechanics → bundle → cad
                                                      │
                     output/  index.html (viewer + data + kit)  ·  STEP  ·  DXF  ·  CSV
```

- **`SKILL.md`** — the workflow Claude follows (understand → concepts → materials → script → check → deliver).
- **`references/`** — standard dimensions, accessory clearances, materials, joinery & hardware, assembly writing, API.
- **`kit/`** — pure ES modules; the same code runs in Node and, bundled, inside the page.
- **Validation** — the STEP files are checked in OpenCascade (valid solids, exact volumes and positions) and the
  DXFs with `ezdxf` (`scripts/check_cad.py`).

## Limits

General guidance for furniture, not structural design: be conservative with anything people sit, sleep or climb on.
Sheet sizes and hardware vary by country and supplier — confirm before buying. Mitred tubes are drawn as overlapping
bars (the 45° cut is not modelled yet).

## Roadmap

Kitchen cabinets with appliance niches · true 45° geometry · undermount slides · hinge-plate drilling in the DXF ·
more languages (add a block to `kit/i18n.mjs`).

## License

[MIT](LICENSE) © Thiago Venceslau. Embeds [three.js](https://threejs.org) (MIT).
