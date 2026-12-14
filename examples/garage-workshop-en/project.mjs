// Example: 4.0 × 5.5 m garage with a welded workbench and a plywood tool cabinet.
// Opens in English; the viewer can switch to Portuguese (every custom text is given as { en, pt }).
// Run:  node examples/garage-workshop-en/project.mjs
import { Project } from '../../kit/furniture.mjs';

const BENCH = { width: 1500, depth: 700, height: 900 };   // finished worktop height
const TOP = 18;                                            // 3/4" plywood

const p = new Project({
  name: { en: 'Garage workshop', pt: 'Oficina na garagem' },
  lang: 'en',
  description: {
    en: 'Welded steel workbench with a plywood top and lower shelf, plus a tall plywood tool cabinet with doors.',
    pt: 'Bancada de metalon soldada com tampo e prateleira de compensado, e um armário alto de ferramentas em compensado com portas.',
  },
  room: {
    name: { en: 'Garage', pt: 'Garagem' }, width: 4000, depth: 5500, height: 2500,
    doors: [{ wall: 'front', offset: 800, width: 2400, height: 2100, swing: 'out', hinge: 'left' }],
    windows: [{ wall: 'left', offset: 1500, width: 1000, height: 600, sill: 1400 }],
  },
});
p.assume({ en: 'Worktop at 900 mm — a common standing height; set it to the height of your wrist with arms hanging.', pt: 'Tampo a 900 mm — altura comum de trabalho em pé; ajuste para a altura do seu punho com os braços soltos.' });
p.assume({ en: '40×40 mm tube with 1.5 mm wall: stiff enough for a vise and hammering without a front lower rail.', pt: 'Metalon 40×40 parede 1,5 mm: rígido o bastante para morsa e marteladas sem travessa baixa na frente.' });
p.assume({ en: 'Plywood from standard 4 × 8 ft sheets (2440 × 1220 mm, 18 mm actual).', pt: 'Compensado em chapas de 4 × 8 pés (2440 × 1220 mm, 18 mm reais).' });

// Illustrative prices (USD) — the user overwrites them in the Quote tab of the HTML.
p.prices({
  currency: 'USD',
  sheets: { 'Plywood 18 4x8': 72.0, 'Hardboard 3 4x8': 16.5 },
  tubes: { 'Tube 40x40': 64.0 },
  edgePerMeter: 0.6,
  hardware: [
    { match: 'screw|pin|nail', price: 0.08 }, { match: 'hinge', price: 6.5 }, { match: 'handle', price: 9.0 },
    { match: 'cap|foot', price: 0.9 }, { match: 'rod|wire', price: 18.0 }, { match: 'primer', price: 12.0 }, { match: 'paint', price: 14.0 }, { match: 'glue', price: 7.5 },
  ],
  labor: { rate: 45 },
  margin: 0.25,
});

const bench = p.furniture({ name: { en: 'Workbench', pt: 'Bancada' }, wall: 'back', offset: 300 });
const fr = bench.metalFrame({
  width: BENCH.width, height: BENCH.height - TOP, depth: BENCH.depth, profile: 'Tube 40x40',
  levels: [200, BENCH.height - TOP], name: { en: 'Bench frame', pt: 'Estrutura da bancada' },
});
bench.shelvesOnFrame(fr, { material: 'Plywood 18 4x8' });
bench.note({ en: 'Bolt a bench vise through the top at the front-left corner, over a leg.', pt: 'Parafuse a morsa atravessando o tampo no canto frontal esquerdo, sobre um pé.' });

const cab = p.furniture({ name: { en: 'Tool cabinet', pt: 'Armário de ferramentas' }, wall: 'back', offset: 2200 });
cab.cabinet({
  width: 900, height: 2000, depth: 450, material: 'Plywood 18 4x8', back: 'Hardboard 3 4x8', kick: 80, shelves: 4, doors: 2,
  name: { en: 'Cabinet', pt: 'Armário' }, handle: { en: 'Bar handle 160 mm', pt: 'Puxador alça 160 mm' },
});

await p.save(new URL('./output', import.meta.url).pathname);
