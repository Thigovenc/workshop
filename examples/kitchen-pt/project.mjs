// Cozinha linear de 3,90 m na parede do fundo: geladeira, gaveteiro, pia, lava-louças, cooktop e forno.
// Medidas editáveis no próprio HTML (aba "Medidas").
import { defineProject, Project } from '../../kit/furniture.mjs';

export default defineProject({
  meta: import.meta,
  params: {
    height:      { value: 900,  min: 850, max: 950,  step: 5,  label: { pt: 'Altura do tampo', en: 'Worktop height', es: 'Altura de la encimera' } },
    upperBottom: { value: 1500, min: 1400, max: 1650, step: 10, label: { pt: 'Base dos aéreos (do chão)', en: 'Wall units underside (from floor)', es: 'Base de los altos (desde el suelo)' } },
    sink:        { value: 800,  min: 600, max: 1200, step: 50, label: { pt: 'Módulo da pia', en: 'Sink unit', es: 'Módulo del fregadero' } },
    worktop:     { value: 'Granite 20 black', label: { pt: 'Tampo', en: 'Worktop', es: 'Encimera' }, options: [
      { value: 'Granite 20 black', label: { pt: 'Granito preto', en: 'Black granite', es: 'Granito negro' } },
      { value: 'Quartz 20 white', label: { pt: 'Quartzo branco', en: 'White quartz', es: 'Cuarzo blanco' } },
      { value: 'Worktop 38 laminate', label: { pt: 'Postformado 38', en: 'Laminate 38', es: 'Postformado 38' } }] },
    fronts:      { value: 'MDF 18 wood', label: { pt: 'Frentes', en: 'Fronts', es: 'Frentes' }, options: [
      { value: 'MDF 18 wood', label: { pt: 'MDF amadeirado', en: 'Woodgrain MDF', es: 'MDF madera' } },
      { value: 'MDF 18 white', label: { pt: 'MDF branco', en: 'White MDF', es: 'MDF blanco' } },
      { value: 'MDF 18 grey', label: { pt: 'MDF cinza', en: 'Grey MDF', es: 'MDF gris' } }] },
  },
  build: (P) => {
    const p = new Project({
      name: { pt: 'Cozinha linear 3,90 m', en: '3.90 m straight kitchen', es: 'Cocina lineal 3,90 m' },
      lang: 'pt', langs: ['pt', 'en', 'es'],
      description: {
        pt: 'Cozinha planejada em linha: caixas em MDP branco, frentes em MDF, corrediças ocultas, rodapé recuado e aéreos com suspensão regulável.',
        en: 'Straight fitted kitchen: white chipboard carcasses, MDF fronts, undermount slides, recessed plinth and wall units on adjustable hangers.',
        es: 'Cocina lineal a medida: cajas en aglomerado blanco, frentes en MDF, correderas ocultas, zócalo retranqueado y altos con colgadores regulables.',
      },
      room: { name: { pt: 'Cozinha', en: 'Kitchen', es: 'Cocina' }, width: 4000, depth: 2800, height: 2600,
        doors: [{ wall: 'front', offset: 2900, width: 800 }], windows: [{ wall: 'left', offset: 900, width: 1000, sill: 1100 }] },
    });
    p.assume({ pt: 'Tampo a 900 mm, 600 mm de fundo; caixas com 560 mm + porta de 18 mm.', en: 'Worktop at 900 mm, 600 mm deep; 560 mm carcasses + 18 mm doors.', es: 'Encimera a 900 mm, 600 mm de fondo; cajas de 560 mm + puerta de 18 mm.' });
    p.assume({ pt: 'Aéreos de 700 mm de altura e 350 mm de fundo, a 600 mm acima do tampo.', en: 'Wall units 700 mm high and 350 mm deep, 600 mm above the worktop.', es: 'Altos de 700 mm de alto y 350 mm de fondo, a 600 mm sobre la encimera.' });
    p.assume({ pt: 'Geladeira de até 680 mm de largura e 1.850 mm de altura.', en: 'Fridge up to 680 mm wide and 1,850 mm high.', es: 'Frigorífico de hasta 680 mm de ancho y 1.850 mm de alto.' });
    p.kitchen({
      name: { pt: 'Cozinha', en: 'Kitchen', es: 'Cocina' }, wall: 'back', offset: 50,
      height: P.height, upperBottom: P.upperBottom, worktop: P.worktop, frontMaterial: P.fronts,
      base: [
        { type: 'fridge', width: 700 },
        { type: 'drawers', width: 450, drawers: 3 },
        { type: 'sink', width: P.sink },
        { type: 'dishwasher', width: 600 },
        { type: 'cooktop', width: 800 },
        { type: 'oven', width: 600 },
      ],
    });
    return p;
  },
});
