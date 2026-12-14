<div align="center">

# 🪚 workshop

**Uma skill do Claude que projeta móveis de madeira e metalon — e mostra exatamente como fazer.**

De *"quero uma mesa de 1,70 m com espaço pro braço do monitor"* a um projeto pronto pra construir: modelo 3D no seu
cômodo, vista explodida, montagem passo a passo com cada parafuso e dobradiça, lista de corte, plano de corte,
lista de compras, orçamento e arquivos CAD — numa única página HTML que funciona offline.

[**🇺🇸 Read in English**](README.md) · [**▶ Demonstrações**](https://thigovenc.github.io/workshop/) · [**⬇ Baixar a skill**](https://github.com/Thigovenc/workshop/releases/latest)

![Quarto com estante industrial, escrivaninha e cômoda](examples/bedroom-office-pt/preview.png)

</div>

---

## Por quê

A maioria das "IAs de móveis" para numa imagem bonita. Marceneiro e serralheiro precisam de **medida certa**: a
prateleira não tem 800 mm, tem 764 mm porque fica entre duas laterais de 18 mm; a travessa tem 1.420 mm porque vai
entre dois pés de 40 mm. O **workshop** divide o trabalho: o Claude decide *o que* construir (medidas, material,
encaixes) e um kit determinístico calcula *cada peça*, confere o projeto e desenha tudo.

Inspirado no [anatomy](https://github.com/wheresryan22/anatomy), que explica como os objetos funcionam — o
`workshop` explica como *fazê-los*.

## O que você recebe

| | |
|---|---|
| 🧊 **3D no seu cômodo** | Paredes, abertura da porta e janelas; a auditoria avisa se o móvel bate na porta, cobre a janela ou aperta a passagem |
| 🧩 **Vista explodida e passo a passo** | Cada passo anima as peças entrando no lugar, com as ferragens desenhadas (parafusos, caneco de dobradiça, pinos, corrediças, minifix, cavilhas, soldas), **raio-X** e **zoom em cada encaixe** |
| 📐 **Medidas editáveis** | Mude comprimento, altura, tubo ou chapa *na própria página* — peças, plano de corte, passos, orçamento e CAD são recalculados no navegador |
| 🅰🅱 **Opções de conceito** | Para pedidos abertos, 2–3 alternativas completas lado a lado antes de detalhar uma |
| 🪵 **Lista e plano de corte** | Letra por peça, medida de corte descontando fita de borda grossa, plano de corte em guilhotina (várias heurísticas) com sobras aproveitáveis, barras de metalon de 6 m e **etiquetas** para imprimir |
| 🛒 **Compras e orçamento** | Chapas, barras, fita, ferragens; preços editáveis que ficam salvos no seu navegador, mão de obra e margem |
| 🔬 **Verificações de engenharia** | Colisões, peças soltas, **flecha** de prateleira com carga e fluência, flexão de tubo, **peso**, **tombamento** com 22,7 kg na gaveta aberta |
| 📦 **Exportação CAD** | **STEP** (um sólido por peça, com cores — Fusion, SolidWorks, FreeCAD), **DXF** com furação de face *e de topo* por camada (CNC), DXF do plano de corte, STL/OBJ, CSV |
| 🌍 **PT ⇄ EN, mm ⇄ pol** | Um botão traduz tudo; régua de medição; **vídeo** da montagem; impressão/PDF |
| ✈️ **Offline** | Um único HTML de ~1 MB com o three.js embutido — abre no celular, na oficina |

### Módulos prontos

`table` (tampo sobre estrutura de metalon recuada) · `cabinet` (portas, gavetas, portas de correr, divisórias,
cabideiro; união por parafuso, cavilha ou minifix) · `metalFrame` + `shelvesOnFrame` · `bed` (estrutura, pés
centrais, estrado, cabeceira) · `mitreFrame` (moldura 45°) — e qualquer outra coisa com `panel()` e `tube()`.

## Demonstrações

| Demo | |
|---|---|
| [Mesa de escritório com medidas editáveis](https://thigovenc.github.io/workshop/examples/office-desk-pt/output/index.html) | Abra a aba **Medidas** |
| [Guarda-roupa — cabideiro, prateleiras, portas de correr, minifix](https://thigovenc.github.io/workshop/examples/wardrobe-en/output/index.html) | Veja o plano de corte e as etiquetas |
| [Três conceitos de mesa](https://thigovenc.github.io/workshop/examples/desk-concepts-pt/output/index.html) | Troque entre as opções A · B · C |
| [Quarto com três móveis](https://thigovenc.github.io/workshop/examples/bedroom-office-pt/output/index.html) | Cômodo, porta, janela |
| [Bancada de garagem + armário de ferramentas](https://thigovenc.github.io/workshop/examples/garage-workshop-en/output/index.html) | Estrutura soldada, orçamento em dólar |

## Instalação

**Claude (app)** — baixe o `workshop.skill` na [última versão](https://github.com/Thigovenc/workshop/releases/latest)
e adicione como skill no Claude (onde o seu plano permitir skills personalizadas).

**Claude Code** — copie a pasta para o diretório de skills:

```bash
git clone https://github.com/Thigovenc/workshop ~/.claude/skills/workshop
```

Depois é só pedir: *"quero um guarda-roupa de 1,60 m com portas de correr"* ou
*"mesa de 1,70 × 0,60 m de metalon com espaço para braço de monitor"*.

## Usando o kit direto (Node 18+, sem dependências)

```js
import { defineProject, Project } from './kit/furniture.mjs';

export default defineProject({
  meta: import.meta,
  params: { width: { value: 1700, min: 900, max: 2400, step: 10, label: { pt: 'Comprimento', en: 'Length' } } },
  build: (P) => {
    const p = new Project({ name: { pt: 'Mesa', en: 'Desk' }, lang: 'pt' });
    p.furniture({ name: { pt: 'Mesa', en: 'Desk' } })
     .table({ width: P.width, depth: 600, height: 750, overhang: 100, profile: 'Tube 40x40' });
    return p;
  },
});
```

```bash
node project.mjs        # → output/index.html, cut-list.csv, model.step, parts.dxf, cutting-plan.dxf
node scripts/test.mjs   # monta todos os exemplos, confere a auditoria e (opcional) valida os arquivos CAD
```

API completa: [`references/kit-api.md`](references/kit-api.md).

## Como funciona

```
seu pedido ─► Claude (SKILL.md + referências) ─► project.mjs
                                                     │
                    kit/  furniture → cutlist → audit/mechanics → bundle → cad
                                                     │
                    output/  index.html (visualizador + dados + kit)  ·  STEP  ·  DXF  ·  CSV
```

- **`SKILL.md`** — o fluxo que o Claude segue (entender → conceitos → materiais → script → conferir → entregar).
- **`references/`** — medidas padrão, folgas de acessórios, materiais, encaixes e ferragens, como escrever passos, API.
- **`kit/`** — módulos ES puros; o mesmo código roda no Node e, empacotado, dentro da página.
- **Validação** — os STEP são conferidos no OpenCascade (sólidos válidos, volumes e posições exatos) e os DXF
  com `ezdxf` (`scripts/check_cad.py`).

## Limites

Orientação geral para móveis, não cálculo estrutural: seja conservador com o que leva gente em cima (cama, banco,
mezanino). Medidas de chapa e ferragens variam por país e fornecedor — confirme antes de comprar. Tubos em 45°
aparecem como barras sobrepostas (o corte ainda não é modelado).

## Próximos passos

Armários de cozinha com nichos de eletrodomésticos · geometria real de 45° · corrediça oculta · furação de calço
de dobradiça no DXF · mais idiomas (basta um bloco em `kit/i18n.mjs`).

## Licença

[MIT](LICENSE) © Thiago Venceslau. Inclui o [three.js](https://threejs.org) (MIT).
