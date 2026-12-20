# Contributing / Como contribuir

🇬🇧 **Field reports are the most valuable contribution.** Built something? Follow [docs/field-test.md](docs/field-test.md)
and open a *Field report* issue.

🇧🇷 **Relatos de montagem são a contribuição mais valiosa.** Montou algo? Siga o [docs/teste-de-campo.md](docs/teste-de-campo.md)
e abra uma issue *Relato de oficina*.

## Code / Código

- Node 18+, no dependencies. Everything in millimetres; axes `x` width, `y` height, `z` depth (0 = wall).
- Claude decides *what*; the kit computes *sizes*. New furniture types go in `kit/furniture.mjs` as assemblies
  that deduct thicknesses, add `feature()`s for the hardware and open a `step()` for every stage.
- Every text the kit generates lives in `kit/i18n.mjs` in **all** languages (pt, en, es). A new language = a new
  block there + the `UI` block in `kit/viewer.html` + `MATERIAL_LABELS`.
- `kit/cad.mjs` must stay free of imports and Node/browser APIs (it also runs inside the page).
- Before a pull request: `node scripts/test.mjs` (builds every example and `scripts/fixtures/`, fails on audit
  errors, validates STEP/DXF when `pip install cadquery-ocp ezdxf` is available). CI runs the same.
- Changed the viewer? Check it: `node scripts/screenshot.mjs examples/<name>/output` (Playwright + Chrome).
- Rules of thumb (sizes, clearances, hardware) go in `references/` with the reason, not only the number.
