// Builds the data the viewer shows: one fully localized data set per language.
// Pure (no Node APIs): it also runs inside the generated HTML when the user edits the dimensions.
import { computeCutList } from './cutlist.mjs';
import { audit } from './audit.mjs';
import { T, localize } from './i18n.mjs';

// One fully localized data set for a language.
export function buildData(project, lang) {
  const t = T(lang);
  const data = localize(project.toJSON(), lang, project.lang);
  data.lang = lang;
  const cut = computeCutList(data.items, lang, { edgeThickness: data.edgeThickness || 0 }); // also writes the letter on each part
  const checks = audit(data, lang);
  checks.errors.unshift(...cut.errors);
  let n = 1;
  for (const f of data.items) for (const s of f.steps) {
    s.number = n++;
    for (const h of s.hardware) h.unitLabel = t.unit[h.unit] || h.unit;
  }
  const full = { ...data, cut, audit: checks, generated: new Date().toISOString() };
  full.quote = buildQuote(full, lang);
  return full;
}

// Default unit prices and labour estimate for the Quote tab (the user edits them in the HTML).
export function buildQuote(data, lang) {
  const P = data.prices || {};
  const priceOf = (s) => {
    if (s.kind === 'sheet') return P.sheets?.[s.key] ?? null;
    if (s.kind === 'tube') return P.tubes?.[s.key] ?? null;
    if (s.kind === 'order') { const m2 = P.orders?.[s.material]; return m2 != null ? Math.round(m2 * s.area * 100) / 100 / s.qty : null; }
    if (s.kind === 'edge') return typeof P.edgePerMeter === 'number' ? P.edgePerMeter : (P.edgePerMeter?.[s.key] ?? null);
    const rule = (P.hardware || []).find((r) => new RegExp(r.match, 'i').test(s.item));
    return rule ? rule.price : null;
  };
  const parts = data.items.flatMap((f) => f.parts);
  const hw = (re) => data.cut.hardware.filter((h) => re.test(h.item)).reduce((n, h) => n + h.qty, 0);
  // rough workshop hours: handling/drilling/assembly per part, per step, per hinge and per drawer slide
  const est = 0.1 * parts.filter((p) => p.type === 'sheet').length + 0.25 * parts.filter((p) => p.type === 'tube').length
    + 0.3 * data.items.reduce((n, f) => n + f.steps.length, 0) + 0.15 * hw(/hinge|dobradi/i) + 0.3 * hw(/slide|corredi/i);
  return {
    currency: P.currency || (lang === 'pt' ? 'BRL' : 'USD'),
    prices: data.cut.shopping.map(priceOf),
    extras: (P.extras || []).map((x) => ({ item: x.item, price: x.price })),
    hours: P.labor?.hours ?? Math.max(1, Math.round(est * 2) / 2),
    hoursEstimated: P.labor?.hours == null,
    rate: P.labor?.rate ?? null,
    margin: P.margin ?? 0,
  };
}

export function buildBundle(project) {
  if (project.autoWeld !== false) project.items.forEach((f) => f.autoWeld());
  const langs = {};
  for (const l of project.langs) langs[l] = buildData(project, l);
  return { default: project.lang, langs };
}

