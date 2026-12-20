---
name: workshop
description: Designs furniture in wood (MDF, plywood, pine, chipboard) and/or steel tube and explains how to build it — interactive 3D model inside the room, exploded view, step-by-step assembly with the hardware drawn in 3D, parts list with exact sizes, cutting plans, labels, shopping list, quote, weight/sag/tipping checks and CAD files (STEP, DXF), in the user's language (English, Portuguese or Spanish), plus a one-page client proposal and cut lists for panel-saw software. Dimensions can be edited inside the generated page. Can start from a photo or a hand sketch. Use when someone wants to build, make, design or understand how to make a piece of furniture (shelf, table, desk, TV unit, cabinet, wardrobe, kitchen, chest of drawers, bed, shoe rack, workbench...), wants furniture that fits a room, or asks for a cut list or cutting plan for woodworking or metalwork. Also for woodworkers and metalworkers producing build documentation. Triggers in Portuguese and Spanish too: marcenaria, móvel, metalon, plano de corte, lista de corte, serralheria, guarda-roupa, cozinha planejada, mesa, cama; carpintería, mueble, plano de corte, cocina, armario.
---

# Workshop — design and explain furniture

Claude writes a short script (`project.mjs`) with the kit in this folder; the kit computes every part with the
correct deductions, adds the hardware and joints, packs the cutting plan, checks the design (collisions, loose parts,
sag, tipping, room fit) and generates one offline `index.html`: 3D in the room, exploded view, animated assembly
steps with a zoom on each joint and X-ray, parts, cutting plan with offcuts and printable labels, shopping list,
editable quote and one-page client proposal, weight and checks, a measuring tape, mm/inch switch, PT | EN | ES
switch, assembly video recording — plus CAD files (STEP with one solid per part, DXF with face and edge drilling,
cut-outs and the cutting plan) and the cut list in the formats panel-saw / optimiser software imports.

**Core principle:** Claude decides *what* to build (sizes, material, joints); the code computes *each part's size*.
Never work out part sizes in your head — read them from `output/project.json`.

Everything is in **millimetres**. Axes of each piece: `x` = width (left→right), `y` = height, `z` = depth
(0 = against the wall, growing toward the front).

## Language

Set `lang` to the user's language (`'pt'`, `'en'` or `'es'`): the page opens in it and `cut-list.csv` uses it.
Everything the kit generates comes in every language. By default a page embeds pt + en (es + en + pt when
`lang: 'es'`); pass `langs: ['pt', 'en', 'es']` to add one. **Write your own texts as `{ pt: '…', en: '…', es: '…' }`**
(names, `assume()`, `note()`, custom steps) for every language you embed; a missing one falls back to English, and
`save()` lists texts left in one language. Talk to the user in their language. Inches: convert to mm for the kit;
the page has an mm/in switch that also converts the sizes inside the step texts.

## Workflow

1. **Understand the request.** Type of furniture, use and load, where it goes (room, doors, windows), style/material,
   and **the tools the person has** (welder? saw? will the shop cut and drill?). No welder → no welded design
   (`joint: 'bolt'` frame, wood, or a local metal shop). Missing sizes: take them from `references/dimensions.md`
   and record each with `assume()` — don't stall. Accessories that need room (monitor arm, grommet, TV, oven,
   PC, hangers, drawer units): check `references/accessories.md`.

   **Starting from a photo or a sketch.** When the user sends a picture of furniture they like, a hand drawing or a
   photo of the room, read it before asking anything:
   - *Furniture photo* ("I want something like this"): name the type, structure (carcass, frame, legs), materials and
     finish you see, the visible joints and hardware, and the proportions. Derive sizes from proportions plus one
     known reference (a door is ~2100 mm, a standard drawer front, a chair seat at ~450, a 600 mm kitchen unit) and
     record each with `assume()`. Say which details a photo cannot show (back, joints inside, drawer runners) and
     what you chose for them. Never copy a brand's design one-to-one — build the idea in the user's sizes.
   - *Hand sketch with dimensions*: transcribe every written dimension into a short table in your reply (what you
     read), flag anything illegible or inconsistent (parts that don't add up to the overall size), and use the
     numbers as written — don't "correct" them silently.
   - *Room photo*: estimate only what you must (wall length from tiles, doors, sockets) and ask for the 2–3
     measurements that decide the design (wall width, ceiling height, window position).
   Ambiguous picture → go to step 2 with 2–3 concepts that read it differently.

2. **If the request is open to interpretation, show options first.** When the brief could be built in clearly
   different ways ("space for a monitor arm", "storage for the living room", "a bed with storage"), make a concept
   page with 2–3 options using `defineConcepts` and ask the user to pick before detailing. Each option is a real
   build (sizes, parts, weight, price), so the user compares solutions, not sketches. Skip this when the request
   is specific.

3. **Choose material and joints.** `references/materials.md` and `references/joinery-hardware.md`. Say *why*.
   Sheet sizes differ by country (BR 2750 × 1840, 4 × 8 ft, EU 2800 × 2070).

4. **Write `project.mjs`** in a working folder (not inside the skill). Prefer `defineProject` with the main
   dimensions as params — the user can then change them **in the page** and everything is recalculated there:

   ```js
   import { defineProject, Project } from '/path/to/skill/kit/furniture.mjs';
   export default defineProject({
     meta: import.meta,
     params: { width: { value: 1700, min: 900, max: 2400, step: 10, label: { pt: 'Comprimento', en: 'Length' } } },
     build: (P) => {                       // uses only P and the kit — no constants from outside build()
       const p = new Project({ name: { pt: 'Mesa', en: 'Desk' }, lang: 'pt' });
       p.assume({ pt: '…', en: '…' });
       p.furniture({ name: { pt: 'Mesa', en: 'Desk' } }).table({ width: P.width, depth: 600, height: 750, overhang: 100 });
       return p;
     },
   });
   ```
   Ready-made assemblies (full API in `references/kit-api.md`) — they deduct thicknesses, add hardware and joints,
   write the assembly steps:
   - `table()` — top on a steel frame set back from the edges (clear band for clamps, knees).
   - `cabinet()` — carcass with `shelves`, `doors`, `drawers`, `sliding` doors, `dividers` (bays), `rails`
     (wardrobe), `kick`, `joint: 'screw' | 'dowel' | 'camlock'`, `slides: 'ball' | 'undermount'`, `topRails`.
   - `metalFrame()` + `shelvesOnFrame()` — steel frame with rings of rails, shelves notched around the legs.
   - `bed()` — steel frame, middle legs, slats, optional headboard.
   - `mitreFrame()` — 45° steel frame (true mitred ends in 3D and STEP).
   - `p.kitchen()` (on the **project**) — a whole kitchen from a list of modules left to right
     (`doors`, `drawers`, `sink`, `cooktop`, `oven`, `dishwasher`, `fridge`, `gap`): base units on adjustable legs
     with a recessed plinth, worktop with the sink/hob cut-outs (split at a module joint when too long), wall units
     with a hood gap, appliances drawn in place. One piece of furniture per continuous run. Stone/laminate
     worktops are made-to-order parts: listed as orders (with size and cut-outs), not packed on sheets.
   For anything else, compose with `panel()` / `tube()`, **opening a `step()` first**, adding `feature()`s for the
   screws/holes/hardware (tube-to-tube welds are added automatically) and a `detail: { at, r, dir }` per step.
   Openings through a horizontal panel (grommet, sink, hob): `panel({ …, cutouts: [{ x, z, w, d, label }] })`.
   Do the deductions in code (`W - 2 * t`). Set `loads` / per-panel `load` when it matters (books 100–150 kg/m²).
   Thick ABS edging → `edgeThickness`. Prices only if the user gives them (`prices()`); otherwise the Quote tab
   lets them type their own, remembered in their browser.

5. **Run and fix.** `node project.mjs`. ERRORS (collisions, loose parts, doesn't fit, part bigger than the sheet,
   zero-size parts) must be fixed. Warnings (sag, tipping, door, window, walkway) — fix or explain.

6. **Check.** `node scripts/screenshot.mjs ./output` (Playwright + Chrome) → look at the PNGs. If Python has
   `cadquery-ocp` and `ezdxf`, `python3 scripts/check_cad.py ./output` validates STEP solids and DXFs.

7. **Deliver** `output/index.html` (single ~1 MB file, offline). Also `cut-list.csv`, `model.step`, `parts.dxf`,
   `cutting-plan.dxf` when the user works with a shop, CAD or CNC — and for a panel shop or optimiser:
   `cut-panel-saw.csv` (generic `;` list with grain and edge columns: Cut Pro, Corte Certo, MaxCut, OptiCut…),
   `cut-optimizer.csv` (cutlistoptimizer.com) and `cut-evo.txt` (cutlistevo.com). A woodworker selling the job
   gets a **client proposal** from the Quote tab (pictures, sizes, materials, price, terms — no cut list). In the reply: overall sizes, material and why,
   the **assumptions**, the warnings that matter, weight and a shopping summary. Tell them they can change the
   dimensions in the page's Dimensions tab (when you used `defineProject`).

## Later changes

Edit `project.mjs` (never the HTML) and re-run. Changes the user can make alone are in the page's Dimensions tab.

## Ground rules

- Part sizes come from the kit; quote them from `output/project.json`.
- Every decision the user didn't make becomes an `assume()`.
- Consider the available tools before proposing welding, cam locks, dados etc.
- Tall or tippy furniture: the audit computes tipping (22.7 kg on an open drawer/front edge); say "anchor it".
- Furniture that carries people (bed, bench, loft): be conservative and say it's guidance, not structural design.
- Sheet sizes and thicknesses vary by supplier and country: tell the user to confirm.

## Files

- `kit/furniture.mjs` — `Project`, `defineProject`, `defineConcepts`, primitives and assemblies
- `kit/materials.mjs` — sheets (BR, 4×8 ft, EU), made-to-order worktops (laminate, granite, quartz) and tube
  profiles · `kit/i18n.mjs` — all texts in pt/en/es
- `kit/cutlist.mjs` — letters, cut sizes, cutting plans (multi-heuristic, offcuts), shopping, CSV
- `kit/audit.mjs` + `kit/mechanics.mjs` — collisions, loose parts, sag (E, creep), weight, tipping, room checks
- `kit/bundle.mjs` — builds the per-language data (also runs in the page) · `kit/output.mjs` — writes the files
- `kit/cad.mjs` — STEP (AP214 B-rep assembly) and DXF R12 (face/edge drilling, cut-outs, cutting plan), cut lists
  for optimiser software; no dependencies
- `kit/viewer.html` + `kit/vendor/three-kit.min.js` — the page (three.js r170 embedded)
- `scripts/screenshot.mjs`, `scripts/check_cad.py`, `scripts/test.mjs` (regression: builds every example and
  `scripts/fixtures/`)
- `references/` — dimensions, accessories, materials, joinery & hardware, assembly, kit API
- `examples/` — bedroom (pt), garage (en), office desk with editable dimensions, wardrobe, desk concepts,
  kitchen (pt/en/es, granite worktop, undermount slides, oven housing)
