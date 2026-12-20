# Joinery, connections and hardware

Explain each joint in the assembly step: where to drill, which bit, how far from the edge, how many.

## Board to board (MDF / chipboard / plywood)

| Joint | When | How |
|---|---|---|
| **Direct screw** (chipboard 4.0 × 40/50) | Default for home builders | Drill the outer part with a 3 mm bit at **half the thickness** of the inner part (9 mm on 18 mm board), countersink, PVA glue on the joint, 3 screws per joint (50 mm from the ends + middle). Heads show on the side → cover caps, or a hidden side |
| **Dowel** 8 × 30/40 + glue | Invisible, fixed joint | 8 mm holes, half the dowel in each part; a dowel jig helps a lot |
| **Cam lock (minifix)** 15 mm + dowel | Knock-down furniture, fitted furniture | 15 mm cam bore in the face of the horizontal part 34 mm from the edge; bolt in the side. 2 per joint + 1 dowel |
| **Pocket screw** | Face frames, quick strong joints (with a pocket jig) | Mostly plywood/solid wood; weak in MDF edges |
| **Angle bracket** | Reinforcement, wall fixing, fixed shelves | 3.5 × 14/16 screws into the board |
| **Shelf pins** (5 mm) | Removable/adjustable shelf | 5 mm holes, 10 mm deep, 40 mm from front and back. Jig made from a drilled strip |
| **Dado / groove** (back in a groove) | With a router or table saw | 3–4 mm groove 10 mm from the back edge. If unsure, nailed-on back (kit default) |

**Always in this order:** assemble the carcass → check diagonals (equal) → fix the back (locks it square) →
shelves → doors/drawers → adjust.

## Metal to metal (steel tube)

| Joint | When | How |
|---|---|---|
| **Weld** (stick 6013 2.5 mm, MIG 0.8 mm wire, or TIG) | Default; stiffest and cleanest | Tack all 4 corners → check square and diagonals → weld. On 1.2 mm wall: low current, short alternating beads to avoid warping. Grind/sand what shows |
| **Screw + angle bracket** (self-drilling 4.2 × 13) | No welder | 3 mm bracket inside the joint, 2 screws into each tube |
| **Through bolt** M6 + nut | Knock-down parts (e.g. table legs) | 6.5 mm hole through both tubes; washers both sides; a spacer sleeve inside the tube stops crushing |
| **Plastic/cast connectors** | Light square-tube frames | Available for 20×20/25×25/30×30; limit the design |

**Joints:** the kit uses butt joints (rails between legs, legs full length). For mitred (45°) frames, deduct
the ends and use `cuts: ['45', '45']`.

## Metal to wood
- Chipboard screw 4.0 × 25–30 from below, through the tube (4 mm hole in the metal). In 18 mm board the screw
  must not go deeper than ~15 mm.
- Solid wood tops move: slotted holes in the metal so the wood can expand.
- Felt or rubber between metal and glass/stone.

## Common hardware (shopping list)
- **35 mm concealed hinge** (straight arm = full overlay; cranked = half overlay; deep crank = inset).
  Count by door height: up to 900 → 2; up to 1600 → 3; up to 2000 → 4; above → 5. Cup 3–5 mm from the edge, 12 mm deep.
  Mounting plate on the side: 2 pilot holes Ø5 × 10 mm, 37 mm from the front edge, 32 mm apart (system 32) — the
  kit puts them in `parts.dxf`. Heavy or tall doors: one more hinge than the table says.
- **Ball-bearing drawer slide** (`slides: 'ball'`): 45 mm tall, takes **12.5 mm per side** (drawer box = opening − 25).
  Lengths 250–550 in 50 mm steps (US: 10–22 in). Cheap, easy, visible on the drawer side.
- **Undermount (concealed) slide** (`slides: 'undermount'`): hidden under the drawer, soft-close, full extension —
  the standard in fitted kitchens. Box ~10 mm narrower than the opening (check the maker's sheet: Blum, Hettich,
  Hafele and local brands differ), box 10 mm shorter than the slide, bottom recessed 13 mm, two Ø6 hook holes in
  the back, locking clips under the front. Costs more; worth it for kitchens and wardrobes with heavy drawers.
- **Handles**: hole spacing 96 / 128 / 160 / 192 mm; or aluminium profile; or a routed finger pull (needs a router).
- **Feet**: levelling feet for uneven floors; plastic caps on tubes.
- **Wall anchoring**: bracket + plug (6 or 8 mm for masonry) or toggle anchors (drywall). Always on tall furniture.
- **Screws**: buy ~10% more than listed.
