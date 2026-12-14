# Writing assembly steps

Goal: someone who **has never built furniture** can follow it, and a professional finds nothing wrong.
The ready-made assemblies write their own steps; these rules are for steps you write with `f.step()`.
Write them in the project's `lang`.

## Order
1. **Cut / sort** the parts (a step with no parts, pointing to the Cutting plan tab).
2. **Sub-assemblies on the floor** (frame sides, drawer boxes) — anything easier lying down.
3. **Main body** and **square check** (equal diagonals).
4. **Bracing** (back panel, rails, reinforcements).
5. **Moving parts** (doors, drawers) and **adjustment**.
6. **Finish** (paint the metal before joining it to the wood!) and **install** (wall anchoring, level).

Rule of thumb: whatever gets painted, sanded or welded comes **before** whatever those would damage (wood, hardware).

## Each step
- **Title**: short, imperative. "Assemble the carcass", "Fix the top".
- **Text**: what goes where, the **real sizes** (e.g. "the bottom is 764 mm because it sits between 18 mm
  sides"), where to drill, which bit, how many screws and how far from the edge.
- **Hardware** with quantities — they add up in the shopping list.
- **Tools** needed in that step.
- **Tip** (optional): the most common mistake in that step and how to avoid it.
- One step = one action you can do without stopping. If the text runs past ~5 lines, split it.

## Explaining joints
Say *why* a size is what it is: "The rails sit between the legs, so they are 1140 mm (1200 − 2 × 30)."
That teaches the user to adjust it on their own later.

## Safety (include when relevant)
- Welding: welding helmet, leather gloves, long sleeves, ventilation, nothing flammable nearby.
- Angle grinder / chop saw: goggles, ear protection, part clamped.
- Circular saw / jigsaw: part well supported, hands away from the cut line.
- Tall furniture: anchor to the wall before loading it.
