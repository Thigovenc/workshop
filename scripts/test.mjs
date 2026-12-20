// Regression test: builds every example (and any extra project.mjs given as arguments), fails on audit errors,
// checks that the HTML embeds the data, and validates STEP/DXF when Python has cadquery-ocp/ezdxf.
// Usage: node scripts/test.mjs [extra/project.mjs ...]
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const projects = [
  ...readdirSync(join(root, 'examples')).map((d) => join(root, 'examples', d, 'project.mjs')).filter(existsSync),
  ...readdirSync(join(root, 'scripts', 'fixtures')).filter((f) => f.endsWith('.mjs')).map((f) => join(root, 'scripts', 'fixtures', f)),
  ...process.argv.slice(2).map((p) => resolve(p)),
];
const py = spawnSync('python3', ['-c', 'import OCP, ezdxf'], { encoding: 'utf8' }).status === 0;
let failed = 0;
for (const p of projects) {
  const name = p.replace(root + '/', '');
  const run = spawnSync(process.execPath, [p], { encoding: 'utf8' });
  const out = (run.stdout || '') + (run.stderr || '');
  const outDir = (out.match(/→ (.+)\/index\.html/) || [])[1];
  const problems = [];
  if (run.status !== 0) problems.push('exit ' + run.status + (out.includes('ERROR') ? ' (audit errors)' : ''));
  if (outDir) {
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    if (html.includes('/*__DATA__*/') || html.includes('/*__THREE__*/') || html.includes('/*__CAD__*/')) problems.push('placeholders left in index.html');
    for (const f of ['project.json', 'cut-list.csv', 'model.step', 'parts.dxf', 'cutting-plan.dxf']) if (!existsSync(join(outDir, f))) problems.push('missing ' + f);
    if (py && !problems.length) {
      try { execFileSync('python3', [join(root, 'scripts', 'check_cad.py'), outDir], { encoding: 'utf8' }); }
      catch (e) { problems.push('CAD check: ' + (e.stdout || e.message).trim().split('\n').filter((l) => /PROBLEM|FAIL/.test(l)).join(' | ')); }
    }
  } else problems.push('no output reported');
  console.log(`${problems.length ? '✖' : '✔'} ${name}${problems.length ? '\n    ' + problems.join('\n    ') + '\n' + out.split('\n').filter((l) => /ERROR|^\s+- /.test(l)).slice(0, 6).map((l) => '    ' + l).join('\n') : ''}`);
  if (problems.length) failed++;
}
console.log(`\n${projects.length - failed}/${projects.length} passed${py ? '' : ' (CAD validation skipped: pip install cadquery-ocp ezdxf)'}`);
process.exit(failed ? 1 : 0);
