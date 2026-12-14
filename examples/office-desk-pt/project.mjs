// Mesa de escritório para braço de monitor — medidas editáveis no próprio HTML (aba "Medidas").
import { defineProject, Project } from '../../kit/furniture.mjs';

export default defineProject({
  meta: import.meta,
  params: {
    width:    { value: 1700, min: 900, max: 2400, step: 10, label: { pt: 'Comprimento', en: 'Length' } },
    depth:    { value: 600,  min: 450, max: 900,  step: 10, label: { pt: 'Profundidade', en: 'Depth' } },
    height:   { value: 750,  min: 650, max: 1100, step: 5,  label: { pt: 'Altura', en: 'Height' } },
    overhang: { value: 100,  min: 30,  max: 200,  step: 5,  label: { pt: 'Faixa livre sob a borda (grampo do braço)', en: 'Clear band under the edge (arm clamp)' } },
    profile:  { value: 'Tube 40x40', label: { pt: 'Metalon', en: 'Steel tube' }, options: [
      { value: 'Tube 30x30', label: '30×30' }, { value: 'Tube 40x40', label: '40×40' }, { value: 'Tube 50x30', label: '50×30' }, { value: 'Tube 50x50', label: '50×50' }] },
    top:      { value: 'MDF 25 wood', label: { pt: 'Tampo', en: 'Top' }, options: [
      { value: 'MDF 18 wood', label: 'MDF 18' }, { value: 'MDF 25 wood', label: 'MDF 25' }, { value: 'Plywood 18', label: { pt: 'Compensado 18', en: 'Plywood 18' } }] },
  },
  build: (P) => {
    const p = new Project({
      name: { pt: `Mesa de escritório ${(P.width / 1000).toFixed(2).replace('.', ',')} m para braço de monitor`, en: `${(P.width / 1000).toFixed(2)} m office desk for a monitor arm` },
      lang: 'pt',
      description: {
        pt: `Tampo inteiro sobre estrutura de metalon recuada ${P.overhang} mm de cada lado: o grampo do braço do monitor encaixa em qualquer ponto da borda.`,
        en: `One-piece top on a steel frame set back ${P.overhang} mm on every side: the monitor-arm clamp fits anywhere along the edge.`,
      },
    });
    p.assume({ pt: `Faixa livre de ${P.overhang} mm sob a borda: grampos de braço costumam ocupar 60–90 mm.`, en: `${P.overhang} mm clear band under the edge: arm clamps usually take 60–90 mm.` });
    p.assume({ pt: 'Sem travessa baixa na frente (espaço para as pernas); travessas baixas nas laterais e no fundo.', en: 'No low front rail (leg room); low rails at the sides and back.' });
    const desk = p.furniture({ name: { pt: 'Mesa', en: 'Desk' } });
    desk.table({ width: P.width, depth: P.depth, height: P.height, overhang: P.overhang, profile: P.profile, top: P.top });
    return p;
  },
});
