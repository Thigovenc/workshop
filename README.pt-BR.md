<div align="center">

# 🪚 workshop

**Uma skill do Claude que projeta móveis de madeira e metalon — e mostra exatamente como fazer.**

De *"quero uma mesa de 1,70 m com espaço pro braço do monitor"* a um projeto pronto pra construir: modelo 3D no seu
cômodo, vista explodida, montagem passo a passo com cada parafuso e dobradiça, lista de corte, plano de corte,
lista de compras, orçamento e arquivos CAD — numa única página HTML que funciona offline. Em português, inglês e espanhol.

[**🇺🇸 Read in English**](README.md) · [![test](https://github.com/Thigovenc/workshop/actions/workflows/test.yml/badge.svg)](https://github.com/Thigovenc/workshop/actions/workflows/test.yml)

![A mesa sendo montada passo a passo, cada peça entrando no lugar](docs/assembly.gif)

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
| 🤝 **Proposta para o cliente** | Uma página para imprimir e mandar ao cliente — imagens, medidas, materiais, preço, prazo e pagamento, sem detalhes de oficina |
| 🍳 **Cozinhas** | Uma cozinha inteira a partir de uma lista de módulos: gaveteiro, pia, lava-louças, cooktop, nicho de forno, geladeira; pés reguláveis e rodapé recuado, tampo com recortes (granito, quartzo ou postformado, pedido cortado), aéreos com vão da coifa |
| 🔬 **Verificações de engenharia** | Colisões, peças soltas, **flecha** de prateleira com carga e fluência, flexão de tubo, **peso**, **tombamento** com 22,7 kg na gaveta aberta |
| 📦 **Exportação CAD** | **STEP** (um sólido por peça, com cores, cantos reais de 45° e recortes — Fusion, SolidWorks, FreeCAD), **DXF** com furação de face *e de topo* por camada (CNC) e recortes, DXF do plano de corte, STL/OBJ |
| ✂️ **Para a loja de corte** | Lista de corte em CSV, mais arquivos que os softwares de corte importam: lista genérica com `;`, veio e fita por borda (Cut Pro, Corte Certo, MaxCut, OptiCut…), [CutList Optimizer](https://cutlistoptimizer.com) e [CutList Evo](https://cutlistevo.com) |
| 📷 **A partir de foto ou rabisco** | Mande a foto de um móvel que gostou ou um desenho à mão com medidas — o Claude lê, lista o que leu e o que assumiu |
| 🌍 **PT ⇄ EN ⇄ ES, mm ⇄ pol** | Um botão traduz tudo (em polegadas, converte até as medidas dentro dos passos); régua de medição; **vídeo** da montagem; impressão/PDF |
| ✈️ **Offline** | Um único HTML de ~1 MB com o three.js embutido — abre no celular, na oficina |

As páginas geradas dos exemplos ficam em `examples/*/output/index.html` — baixe uma e abra em qualquer navegador.

### Módulos prontos

`kitchen` (cozinha inteira a partir de uma lista de módulos) · `table` (tampo sobre estrutura de metalon recuada)
· `cabinet` (portas, gavetas com corrediça telescópica ou oculta, portas de correr, divisórias, cabideiro; união
por parafuso, cavilha ou minifix; furação da base da dobradiça) · `metalFrame` + `shelvesOnFrame` · `bed`
(estrutura, pés centrais, estrado, cabeceira) · `mitreFrame` (cantos reais de 45°) — e qualquer outra coisa com
`panel()` e `tube()`.

![Cozinha linear: geladeira, gaveteiro, pia, lava-louças, cooktop sobre gavetas e nicho de forno, com aéreos](examples/kitchen-pt/preview.png)

## Instalação

**Claude (app)** — compacte a pasta deste repositório (ou use *Code → Download ZIP*) e adicione como skill no Claude
(onde o seu plano permitir skills personalizadas).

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
node project.mjs        # → output/index.html, cut-list.csv, model.step, parts.dxf, cutting-plan.dxf, cut-*.csv
node scripts/test.mjs   # monta todos os exemplos, confere a auditoria e (opcional) valida os arquivos CAD
node scripts/gif.mjs examples/office-desk-pt/output   # grava a montagem em GIF (Playwright + ffmpeg)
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
mezanino). Medidas de chapa e ferragens variam por país e fornecedor — confirme antes de comprar. As folgas da corrediça oculta
mudam de marca para marca — confira a ficha do fabricante. Ainda não foi validado em montagens reais suficientes:
esse é o próximo passo (abaixo).

## Ajude a melhorar — monte alguma coisa

As medidas são conferidas por código; o **passo a passo, as ferragens e a lista de compras** precisam de oficina de
verdade. Se você montar (ou orçar) algo com ele, siga o [teste de campo](docs/teste-de-campo.md) e abra uma issue
*Relato de oficina* — cada relato vira uma correção ou um padrão melhor. Para código: [CONTRIBUTING.md](CONTRIBUTING.md).

## Próximos passos

Cozinha em L e em U e torres de forno/despensa · portas embutidas e sem puxador · mais formatos de software de
corte confirmados com lojas · um app próprio com biblioteca de móveis, conectado a uma IA.

## Licença

[MIT](LICENSE) © Thiago Venceslau. Inclui o [three.js](https://threejs.org) (MIT).
