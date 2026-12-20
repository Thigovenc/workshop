# Field test — building something real with workshop

The kit's numbers are checked by code (collisions, deductions, CAD volumes), but only a real build shows whether
the **steps, hardware and shopping list** match a workshop. This is a short protocol to test it and report back.

[🇧🇷 Versão em português](teste-de-campo.md)

## 1. Pick a first project

Small, useful and cheap to get wrong: a desk, a shelf unit, a bedside cabinet with one drawer. Avoid anything
people sit or sleep on for the first test.

## 2. Before buying anything

- [ ] Read every step once, start to end, in the page. Note anything unclear **before** you cut.
- [ ] Check the sheet size and thickness at your supplier (they vary) — change the material if needed and re-run.
- [ ] Send `cut-list.csv` (or `cut-panel-saw.csv`) to the panel shop. Did they accept it as it is? Did they change
      the plan? How many sheets did *they* quote vs. the page?
- [ ] Price the shopping list. Is any hardware hard to find, or named differently where you live?

## 3. While building — keep a log

For every step, one line: ✅ as written · ⚠️ worked with a change (what?) · ❌ didn't work (why?).
Also note:

- [ ] Any part that didn't fit: its **letter**, the size in the page and the size it should have been.
- [ ] Screws/hinges/slides: too many, too few, wrong length.
- [ ] Tools the step forgot.
- [ ] Time per step (roughly) — it calibrates the labour estimate in the Quote tab.

## 4. After

- [ ] Photos: overall, one joint close-up, anything that went wrong.
- [ ] Did it wobble, sag or tip? Under what load?
- [ ] If you sold it: did the client proposal help? What did the client ask that it didn't answer?

## 5. Report

Open a **Field report** issue (template in the repository) and paste the log. Attach `project.json` and the
photos. Every report becomes a fix, a better default or a new rule in `references/`.
