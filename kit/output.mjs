// Writes the output files: index.html (viewer, works offline, PT | EN switch, editable dimensions when the
// project is made with defineProject), project.json, cut-list.csv, model.step, parts.dxf, cutting-plan.dxf,
// cut-optimizer.csv (cutlistoptimizer.com), cut-evo.txt (cutlistevo.com), cut-panel-saw.csv (generic, for shop software).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutListCSV } from './cutlist.mjs';
import { T, localize } from './i18n.mjs';
import { toSTEP, toDXFParts, toDXFCutPlan, toCutlistOptimizer, toCutlistEvo, toPanelSawCSV } from './cad.mjs';
import { buildBundle } from './bundle.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const script = (code) => code.replace(/<\/script/gi, '<\\/script');

// Concatenates the kit's pure modules into one script for the browser (tiny ESM → IIFE "bundler").
const BROWSER_MODULES = ['materials', 'i18n', 'mechanics', 'furniture', 'cutlist', 'audit', 'cad', 'bundle'];
export function browserKit() {
  let code = 'const __m = {};\n';
  for (const m of BROWSER_MODULES) {
    let src = readFileSync(join(here, `${m}.mjs`), 'utf8');
    const names = [];
    src = src.replace(/^import \{([^}]+)\} from '\.\/([\w-]+)\.mjs';$/gm, (_, n, f) => `const {${n}} = __m['${f}'];`);
    src = src.replace(/^export \{([^}]+)\};?$/gm, (_, n) => { names.push(...n.split(',').map((x) => x.trim()).filter(Boolean)); return ''; });
    src = src.replace(/^export (async function|function|const|let|class) (\w+)/gm, (_, kw, n) => { names.push(n); return `${kw} ${n}`; });
    code += `__m['${m}'] = (() => {\n${src}\nreturn { ${[...new Set(names)].join(', ')} };\n})();\n`;
  }
  return code;
}

function writeViewer(out, embed, data, mainLang, kitCode) {
  const tpl = readFileSync(join(here, 'viewer.html'), 'utf8');
  const three = script(readFileSync(join(here, 'vendor', 'three-kit.min.js'), 'utf8'));
  // the same CAD exporter runs inside the page (Download menu): inline cad.mjs without its `export` keywords
  const cad = script(`window.__CAD=(()=>{${readFileSync(join(here, 'cad.mjs'), 'utf8').replace(/^export /gm, '')}\nreturn{toSTEP,toDXFParts,toDXFCutPlan,partPrism,toCutlistOptimizer,toCutlistEvo,toPanelSawCSV};})();`);
  const safe = JSON.stringify(embed).replace(/</g, '\\u003c');
  // replacement functions so "$&", "$1" etc. inside the code are not interpreted
  const html = tpl
    .replace('/*__THREE__*/', () => three)
    .replace('/*__CAD__*/', () => cad)
    .replace('/*__KIT__*/', () => kitCode || '')
    .replace('/*__DATA__*/null', () => safe)
    .replace('__TITLE__', () => data.name.replace(/</g, ''))
    .replace('__LANG__', () => (mainLang === 'pt' ? 'pt-BR' : mainLang));
  writeFileSync(join(out, 'index.html'), html);
}

function writeFiles(out, bundle, lang) {
  const data = bundle.langs[lang];
  writeFileSync(join(out, 'project.json'), JSON.stringify(bundle, null, 2));
  writeFileSync(join(out, 'cut-list.csv'), '﻿' + cutListCSV(data.cut.groups, lang));
  writeFileSync(join(out, 'model.step'), toSTEP(data, 'model.step'));
  writeFileSync(join(out, 'parts.dxf'), toDXFParts(data, { faceB: T(lang).dxfFaceB }));
  writeFileSync(join(out, 'cutting-plan.dxf'), toDXFCutPlan(data));
  // the same cut list in the formats panel-saw / optimiser software imports
  writeFileSync(join(out, 'cut-optimizer.csv'), toCutlistOptimizer(data));
  writeFileSync(join(out, 'cut-evo.txt'), toCutlistEvo(data));
  writeFileSync(join(out, 'cut-panel-saw.csv'), toPanelSawCSV(data));
}

function report(project, data, out, extra = '') {
  const { errors, warnings } = data.audit;
  const lines = [
    `✔ ${data.name} → ${join(out, 'index.html')}  [languages: ${project.langs.join(', ')}; opens in ${project.lang}${extra}]`,
    `  ${data.items.length} item(s), ${data.cut.groups.reduce((s, g) => s + g.qty, 0)} parts in ${data.cut.groups.length} groups, ${data.items.reduce((s, f) => s + f.steps.length, 0)} steps`,
    `  ${data.cut.sheets.length} sheet(s), ${data.cut.bars.length} tube bar(s), ${data.audit.masses.reduce((s, m) => s + m.mass, 0).toFixed(1)} kg`,
  ];
  if (errors.length) lines.push(`✖ ${errors.length} ERROR(S):`, ...errors.map((e) => '   - ' + e));
  if (warnings.length) lines.push(`! ${warnings.length} warning(s):`, ...warnings.map((w) => '   - ' + w));
  // custom texts written in only one language show up untranslated in the others
  const untranslated = [];
  const raw = project.toJSON();
  const scan = (v, path) => { if (typeof v === 'string' && v) untranslated.push(path); };
  if (project.langs.length > 1) {
    scan(raw.name, 'project name'); scan(raw.description, 'description');
    raw.assumptions.forEach((a, i) => scan(a, `assumption ${i + 1}`));
    for (const f of raw.items) {
      const fname = localize(f.name, project.lang);
      scan(f.name, `furniture "${fname}"`);
      f.notes.forEach((x, i) => scan(x, `${fname} note ${i + 1}`));
      f.steps.forEach((s) => scan(s.title, `${fname} step "${localize(s.title, project.lang)}"`));
      f.parts.forEach((p) => scan(p.name, `${fname} part "${localize(p.name, project.lang)}"`));
    }
  }
  if (untranslated.length) {
    lines.push(`ℹ ${untranslated.length} text(s) given in one language only (shown as-is in every language). Use { pt: '…', en: '…' } to translate:`,
      ...untranslated.slice(0, 12).map((u) => '   - ' + u), ...(untranslated.length > 12 ? [`   … and ${untranslated.length - 12} more`] : []));
  }
  console.log(lines.join('\n'));
  if (errors.length) process.exitCode = 1;
}

export function saveProject(project, dir) {
  const bundle = buildBundle(project);
  const data = bundle.langs[project.lang];
  const out = resolve(dir);
  mkdirSync(out, { recursive: true });
  let kit = '';
  const embed = { ...bundle };
  if (project.definition) {
    // editable dimensions: ship the kit + the project's build function so the page can rebuild everything
    embed.params = project.definition.params;
    embed.values = project.definition.values;
    kit = script(`window.__KIT=(()=>{${browserKit()}
const K = Object.assign({}, ...Object.values(__m));
const names = Object.keys(K);
const build = new Function(...names, 'return (' + ${JSON.stringify(project.definition.buildSrc)} + ');')(...names.map((n) => K[n]));
return { rebuild: (P) => K.buildBundle(build(P)) };
})();`);
  }
  writeViewer(out, embed, data, project.lang, kit);
  writeFiles(out, bundle, project.lang);
  report(project, data, out, project.definition ? '; dimensions editable in the page' : '');
  return bundle;
}

// Several design options side by side in one page (header pills "Option A / B / C").
export function saveConcepts(concepts, dir) {
  const out = resolve(dir);
  mkdirSync(out, { recursive: true });
  const variants = concepts.map((c) => ({ title: c.title, description: c.description || '', bundle: buildBundle(c.project) }));
  const first = concepts[0].project, data = variants[0].bundle.langs[first.lang];
  writeViewer(out, { variants }, data, first.lang, '');
  writeFiles(out, variants[0].bundle, first.lang);
  concepts.forEach((c, i) => report(c.project, variants[i].bundle.langs[c.project.lang], out, `; concept ${i + 1}/${concepts.length}`));
  return variants;
}
