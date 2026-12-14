// Example: wardrobe with a hanging bay and a shelf bay, sliding doors, cam-lock assembly (knock-down).
// Opens in English; dimensions editable in the page.
import { defineProject, Project } from '../../kit/furniture.mjs';

export default defineProject({
  meta: import.meta,
  params: {
    width:  { value: 1600, min: 1000, max: 2400, step: 10, label: { pt: 'Largura', en: 'Width' } },
    height: { value: 2200, min: 1800, max: 2600, step: 10, label: { pt: 'Altura', en: 'Height' } },
    depth:  { value: 600,  min: 500,  max: 650,  step: 5,  label: { pt: 'Profundidade', en: 'Depth' } },
    shelves: { value: 5, min: 2, max: 8, step: 1, label: { pt: 'Prateleiras no vão direito', en: 'Shelves in the right bay' }, unit: { pt: 'un', en: 'pcs' } },
    joint:  { value: 'camlock', label: { pt: 'União', en: 'Joints' }, options: [
      { value: 'screw', label: { pt: 'Parafuso', en: 'Screws' } }, { value: 'dowel', label: { pt: 'Cavilha', en: 'Dowels' } }, { value: 'camlock', label: { pt: 'Minifix (desmontável)', en: 'Cam locks (knock-down)' } }] },
  },
  build: (P) => {
    const p = new Project({
      name: { pt: 'Guarda-roupa de correr', en: 'Sliding-door wardrobe' }, lang: 'en', edgeThickness: 1,
      loads: { shelf: 50 },
      description: { pt: 'Um vão com cabideiro e maleiro, outro com prateleiras, portas de correr.', en: 'One bay with a hanging rail and hat shelf, one with shelves, sliding doors.' },
    });
    p.assume({ pt: 'Carga de 50 kg/m² nas prateleiras (roupa dobrada).', en: 'Shelf load 50 kg/m² (folded clothes).' });
    p.assume({ pt: 'Fita de borda ABS de 1 mm: as medidas de corte já descontam.', en: '1 mm ABS edge banding: cut sizes already discount it.' });
    const w = p.furniture({ name: { pt: 'Guarda-roupa', en: 'Wardrobe' } });
    w.cabinet({
      width: P.width, height: P.height, depth: P.depth, kick: 80, dividers: 1, shelves: [1, P.shelves], rails: [true, false],
      sliding: 2, joint: P.joint, frontMaterial: 'MDF 18 wood', name: { pt: 'Guarda-roupa', en: 'Wardrobe' },
    });
    w.note({ pt: 'Fixe o topo na parede com 2 cantoneiras.', en: 'Anchor the top to the wall with 2 brackets.' });
    return p;
  },
});
