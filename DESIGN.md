# Visual do Agenda SSA: Fitinhas do Bonfim

## Para quem é

Quem mora em Salvador ou está de passagem e quer decidir, quase sempre pelo celular, o que fazer hoje ou no fim de semana. O site precisa responder rápido: que dia, que horas, onde e quanto custa.

## A ideia

As fitinhas amarradas na grade da Igreja do Bonfim viram o calendário. A faixa azul-marinho é a grade, e cada fita pendurada nela é um dia.

- **A cor é o dia da semana.** A sexta é branca, como manda a tradição.
- **O comprimento é a quantidade de eventos.** Cresce até 6 eventos e para.
- **A fita escolhida** fica azul-marinho e desce um pouco mais.

A fita sempre quer dizer alguma coisa: um dia, um passo numerado ou uma letra da logo. Não use fita como enfeite.

## A logo

A palavra "Agenda" e as letras S, S e A em três fitas (amarela, branca e rosa) presas numa barra. As letras das fitas são sempre azul-marinho. A palavra e a barra seguem a cor do texto do lugar: escuras no topo claro, brancas no rodapé e no tema escuro. O ícone da aba é a versão curta, só com as três fitas.

## A ilustração

O topo é uma cena só, de cima para baixo: céu, cidade, grade, fitas e mar. Azul liso e vazio não entra.

- **A cidade** (Elevador Lacerda, casario, sol e Farol da Barra) fica em pé sobre a grade e usa as mesmas cores das fitas.
- **O fundo** (casas, igreja e coqueiros) tem um tom só, perto da cor do céu, para não brigar com o texto.
- **O mar** fecha o topo: no início, atrás das pontas das fitas; nas outras telas, como uma faixa de onda.
- No tema escuro anoitece: o sol vira lua e as janelas do Elevador acendem.

O desenho é SVG dentro do `index.html`, com as cores nas classes `.i-*` do `styles.css`.

## Cores

| Nome em `styles.css` | Uso | Claro | Escuro |
|---|---|---|---|
| `--sea` | topo do site | `#1fb8c6` | `#0a5f6b` |
| `--deep` | o mar | `#2450d8` | `#14307e` |
| `--gate` | a grade e o rodapé | `#12163f` | `#060818` |
| `--bg` | fundo da lista | `#ffffff` | `#0e1130` |
| `--ink` | texto | `#12163f` | `#eef0fb` |
| `--mute` | texto de apoio | `#565a7c` | `#aab0d6` |
| `--edge` | borda de campos e filtros | `#7d83a6` | `#7b82b8` |
| `--free` | "Grátis" | `#0b7443` | `#63d99d` |
| `--dom` a `--sab` | fitas, de domingo a sábado | iguais nos dois temas | |

Todo texto tem contraste de pelo menos 4,5:1. Cor nova entra como variável, nunca solta no meio do CSS.

## Letra

Archivo, uma família só. Títulos largos e pesados (largura 112 a 122%, peso 750 a 800); o resto em largura normal. Nada menor que 14px.

## Regras

- A lista é limpa: uma linha por evento, agrupada por dia. A cor forte fica no topo e nas fitas.
- Cantos de 6px. Sombra só na caixa de cadastro e nas fitas da lista.
- Tudo que se toca tem 44px ou mais de altura.
- A animação de abrir as fitas roda uma vez, na entrada, e respeita quem pede menos movimento.
- Mensagem de erro aparece perto do botão que a pessoa acabou de usar.
