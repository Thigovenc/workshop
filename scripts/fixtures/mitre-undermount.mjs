// Regression fixture (not an example): true 45° mitred frames in both planes, a drawer cabinet on undermount
// slides with hinge-plate drilling, and a panel with a cut-out. Built by scripts/test.mjs and checked in OpenCascade.
import { defineProject, Project } from '../../kit/furniture.mjs';

export default defineProject({
  meta: import.meta,
  out: './output/mitre-undermount',
  params: {},
  build: () => {
    const p = new Project({ name: 'Fixture: mitres, undermount, cut-out', lang: 'en', langs: ['en', 'pt', 'es'] });
    const m = p.furniture({ name: 'Mirror frame' });
    m.mitreFrame({ width: 600, height: 900, profile: 'Tube 30x30', plane: 'xy' });
    const t = p.furniture({ name: 'Flat frame', x: 900 });
    t.mitreFrame({ width: 800, height: 500, profile: 'Tube 40x20', plane: 'xz' });
    const c = p.furniture({ name: 'Drawers', x: 2000 });
    c.cabinet({ width: 600, height: 720, depth: 560, drawers: 3, slides: 'undermount', kick: 100 });
    const d = p.furniture({ name: 'Doors', x: 2800 });
    d.cabinet({ width: 800, height: 720, depth: 560, doors: 2, shelves: 1 });
    const s = p.furniture({ name: 'Grommet top', x: 3800 });
    s.panel({ name: 'Top', pos: [0, 0, 0], dims: [1200, 25, 600], material: 'MDF 25 wood', cutouts: [{ x: 100, z: 450, w: 80, d: 80, label: 'GROMMET' }] });
    return p;
  },
});
