# Teste de campo — montando algo de verdade com o workshop

As medidas do kit são conferidas por código (colisões, descontos, volumes no CAD), mas só uma montagem real mostra
se o **passo a passo, as ferragens e a lista de compras** batem com a oficina. Este é um roteiro curto para testar e
contar o resultado.

[🇬🇧 English version](field-test.md)

## 1. Escolha o primeiro projeto

Pequeno, útil e barato se der errado: uma mesa, uma estante, um criado-mudo com uma gaveta. Evite, no primeiro
teste, qualquer coisa em que alguém senta ou deita.

## 2. Antes de comprar

- [ ] Leia todos os passos uma vez, do começo ao fim, na página. Anote o que ficou confuso **antes** de cortar.
- [ ] Confira a medida e a espessura da chapa no seu fornecedor (variam) — troque o material se precisar e gere de novo.
- [ ] Mande o `cut-list.csv` (ou `cut-panel-saw.csv`) para a loja de corte. Aceitaram do jeito que está? Mudaram
      o plano? Quantas chapas *eles* orçaram × quantas a página indicou?
- [ ] Faça o orçamento da lista de compras. Alguma ferragem difícil de achar ou com outro nome na sua região?

## 3. Durante a montagem — anote

Para cada passo, uma linha: ✅ como estava escrito · ⚠️ funcionou com uma mudança (qual?) · ❌ não funcionou (por quê?).
Anote também:

- [ ] Peça que não encaixou: a **letra**, a medida da página e a medida que deveria ter.
- [ ] Parafusos/dobradiças/corrediças: sobrou, faltou, comprimento errado.
- [ ] Ferramenta que o passo esqueceu.
- [ ] Tempo de cada passo (aproximado) — calibra a estimativa de mão de obra da aba Orçamento.

## 4. Depois

- [ ] Fotos: geral, um encaixe de perto, o que deu errado.
- [ ] Balançou, envergou ou tombou? Com que peso?
- [ ] Se vendeu: a proposta para o cliente ajudou? O que o cliente perguntou que ela não respondia?

## 5. Conte pra gente

Abra uma issue **Relato de oficina** (modelo no repositório) e cole as anotações. Anexe o `project.json` e as
fotos. Cada relato vira uma correção, um padrão melhor ou uma regra nova em `references/`.
