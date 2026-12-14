// Example: three ways to give a desk room for a monitor arm — compare before detailing one.
import { defineConcepts, Project } from '../../kit/furniture.mjs';

const desk = (name, description, opts) => () => {
  const p = new Project({ name, description, lang: 'pt' });
  p.furniture({ name: { pt: 'Mesa', en: 'Desk' } }).table({ width: 1700, depth: 600, height: 750, ...opts });
  return p;
};

export default defineConcepts({
  meta: import.meta,
  concepts: [
    { title: { pt: 'Estrutura recuada', en: 'Set-back frame' },
      description: { pt: 'Faixa livre de 100 mm em volta: grampo do braço em qualquer lado.', en: '100 mm clear band all round: arm clamp on any side.' },
      build: desk({ pt: 'Mesa — estrutura recuada', en: 'Desk — set-back frame' }, '', { overhang: 100 }) },
    { title: { pt: 'Recuo só no fundo', en: 'Back set-back only' },
      description: { pt: 'Estrutura rente na frente e laterais; 120 mm livres no fundo para o grampo.', en: 'Frame flush at front and sides; 120 mm free at the back for the clamp.' },
      build: desk({ pt: 'Mesa — recuo no fundo', en: 'Desk — back set-back' }, '', { overhang: { front: 20, back: 120, left: 20, right: 20 } }) },
    { title: { pt: 'Estrutura rente', en: 'Flush frame' },
      description: { pt: 'Mais firme e simples; o braço usa base de passagem (furo no tampo).', en: 'Stiffer and simpler; the arm uses a grommet base (hole in the top).' },
      build: desk({ pt: 'Mesa — estrutura rente', en: 'Desk — flush frame' }, '', { overhang: 15, profile: 'Tube 30x30' }) },
  ],
});
