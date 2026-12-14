// Example: 3.00 × 3.40 m bedroom with an industrial shelf, a desk and a chest of drawers.
// Opens in Portuguese; the viewer can switch to English (every custom text is given as { pt, en }).
// Run:  node examples/bedroom-office-pt/project.mjs
import { Project } from '../../kit/furniture.mjs';

const p = new Project({
  name: { pt: 'Quarto + home office', en: 'Bedroom + home office' },
  lang: 'pt',
  description: {
    pt: 'Estante industrial de metalon com prateleiras amadeiradas, escrivaninha de metalon embaixo da janela e cômoda de MDF branco com 3 gavetas.',
    en: 'Industrial steel-tube shelf with woodgrain shelves, a steel desk under the window and a white MDF chest with 3 drawers.',
  },
  room: {
    name: { pt: 'Quarto', en: 'Bedroom' }, width: 3000, depth: 3400, height: 2600,
    doors: [{ wall: 'front', offset: 300, width: 800, height: 2100, swing: 'in', hinge: 'left' }],
    windows: [{ wall: 'right', offset: 1000, width: 1200, height: 1200, sill: 1000 }],
  },
});

p.assume({ pt: 'Pé-direito de 2,60 m (padrão residencial) — não foi informado.', en: 'Ceiling height 2.60 m (typical) — not given.' });
p.assume({ pt: 'Estante com 350 mm de profundidade: cabe livro e caixa organizadora sem ocupar o quarto.', en: 'Shelf 350 mm deep: fits books and storage boxes without crowding the room.' });
p.assume({ pt: 'Escrivaninha com tampo a 750 mm do chão (altura ergonômica padrão) e 600 mm de profundidade, centralizada na janela.', en: 'Desk top at 750 mm (standard ergonomic height), 600 mm deep, centred on the window.' });
p.assume({ pt: 'Metalon 30×30 parede 1,2 mm (#18) na estante e 40×40 parede 1,5 mm na escrivaninha (mais rigidez sem travessa na frente).', en: '30×30 tube with 1.2 mm wall for the shelf and 40×40 with 1.5 mm wall for the desk (stiffer without a front rail).' });
p.assume({ pt: 'Cômoda com corrediças telescópicas e frentes sobrepostas; puxador a escolher.', en: 'Chest with ball-bearing slides and overlay fronts; handle of your choice.' });

// Illustrative prices (BRL, late 2026) — the user overwrites them in the Quote tab of the HTML.
p.prices({
  currency: 'BRL',
  sheets: { 'MDF 18 white': 389.9, 'MDF 18 wood': 489.9, 'MDF 25 wood': 649.9, 'MDF 15 white': 319.9, 'HDF 3 white': 119.9 },
  tubes: { 'Tube 30x30': 98.0, 'Tube 40x40': 159.0 },
  edgePerMeter: 1.2,
  hardware: [
    { match: 'parafuso|prego|screw|pin', price: 0.12 }, { match: 'corredi|slide', price: 28.9 }, { match: 'puxador|handle', price: 18.5 },
    { match: 'ponteira|sapata|cap', price: 1.5 }, { match: 'eletrodo|rod', price: 45.0 }, { match: 'fundo anti|primer', price: 39.9 },
    { match: 'tinta|paint', price: 44.9 }, { match: 'cola|glue', price: 14.9 },
  ],
  labor: { rate: 55 },
  margin: 0.3,
});

// 1. Industrial shelf
const shelf = p.furniture({ name: { pt: 'Estante industrial', en: 'Industrial shelf' }, wall: 'back', offset: 200 });
const fr = shelf.metalFrame({ width: 1200, height: 1800, depth: 350, profile: 'Tube 30x30', levels: [150, 600, 1050, 1500, 1800] });
shelf.shelvesOnFrame(fr, { material: 'MDF 18 wood' });
shelf.note({ pt: 'Fixe o topo da estante na parede com 2 cantoneiras e bucha 8.', en: 'Anchor the top of the shelf to the wall with 2 brackets and 8 mm plugs.' });

// 2. Desk (20 mm gap = top overhang)
const desk = p.furniture({ name: { pt: 'Escrivaninha', en: 'Desk' }, wall: 'right', offset: 1000, gap: 20 });
desk.metalFrame({
  width: 1200, height: 725, depth: 600, profile: 'Tube 40x40', levels: [725], sideRails: [150], centerRail: false,
  name: { pt: 'Estrutura da mesa', en: 'Desk frame' },
});
desk.step({
  title: { pt: 'Fixar o tampo', en: 'Fix the top' },
  text: {
    pt: 'Apoie o tampo (1240 × 640 mm, sobra de 20 mm em volta) sobre a estrutura, centralizado. Fure as travessas de cima com broca de 4 mm por baixo e prenda com 6 parafusos 4,0 × 30 mm.',
    en: 'Rest the top (1240 × 640 mm, 20 mm overhang all round) on the frame, centred. Drill the top rails from below with a 4 mm bit and fix with 6 screws 4.0 × 30 mm.',
  },
  hardware: [{ item: { pt: 'Parafuso chipboard 4,0×30 mm', en: 'Chipboard screw 4.0×30 mm' }, qty: 6, unit: 'pc' }],
  tools: { pt: ['Furadeira', 'Broca para metal 4 mm', 'Parafusadeira'], en: ['Drill', '4 mm metal drill bit', 'Driver'] },
});
desk.panel({ name: { pt: 'Tampo da mesa', en: 'Desk top' }, pos: [-20, 725, -20], dims: [1240, 25, 640], material: 'MDF 25 wood', edge: { l: 2, w: 2 } });

// 3. Chest of drawers
const chest = p.furniture({ name: { pt: 'Cômoda', en: 'Chest of drawers' }, wall: 'left', offset: 600 });
chest.cabinet({
  width: 800, height: 850, depth: 450, material: 'MDF 18 white', kick: 80, drawers: 3,
  name: { pt: 'Cômoda', en: 'Chest' }, handle: { pt: 'Puxador perfil 128 mm', en: 'Bar handle 128 mm' },
});

await p.save(new URL('./output', import.meta.url).pathname);
