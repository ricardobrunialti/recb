# Requisitos — App pessoal de ônibus e trilhos (São Paulo)

> **Nome provisório.** Documento vivo: registra o que foi combinado antes de começar o desenvolvimento.
> Última atualização: 14/12/2026.

---

## 1. Objetivo

Um aplicativo **de uso pessoal** para decidir rápido **como chegar em casa ou no trabalho** usando ônibus da SPTrans e, quando fizer sentido, metrô e trem.

Ele parte do que os apps do tipo Bus Finder já fazem bem (ver os ônibus de uma linha em tempo real pelo GPS) e resolve as dificuldades que eles têm:

- **Encontrar linhas rapidamente.**
- **Cruzar caminhos** (combinar linhas, ver onde trocar de ônibus).
- **Ter um plano B** quando o sistema está desarranjado.

### Referência

- O usuário testou dois apps desse tipo. O que melhor atendeu foi o **Bus Finder** (Android).
- O que mais agrada nele:
  - no **ponto final**, ver os ônibus que vêm no sentido contrário e estão chegando ao terminal;
  - **no meio do trajeto**, ver os ônibus que vêm na sua direção;
  - perceber quando o ônibus está muito longe, para montar um plano B.

---

## 2. Usuário e aparelho

| Item | Definição |
|---|---|
| Usuário | Uma pessoa (uso pessoal, não é app público) |
| Aparelho | Samsung Galaxy A50 (Android), modelo de alguns anos, sensível a bateria e desempenho |
| Idioma | Português do Brasil, inclusive nos comandos de voz |
| Cidade | São Paulo |

---

## 3. Conceito central

O app **começa pelos destinos do usuário**, não por "buscar linha":

```
Destino favorito (Casa, Trabalho, …)
 └── Ponto de decisão (ex.: Lapa)
      ├── Plano principal   → trechos (ônibus / trilho / caminhada)
      └── Plano de emergência → trechos (ônibus / trilho / caminhada)
```

- **Destino favorito:** endereço salvo (Casa, Trabalho, outros).
- **Ponto de decisão:** lugar por onde o usuário costuma passar e onde precisa escolher como seguir.
- **Plano:** uma sequência de trechos, **montada pelo próprio usuário**. O app não tenta calcular rotas pela cidade inteira; ele avalia ao vivo os planos que o usuário já conhece.
- **Trecho:** pode ser de ônibus (avaliado com dados em tempo real), de metrô ou trem (avaliado pela situação da linha mais um tempo médio) ou de caminhada.

### Exemplo real: Lapa → Casa

| Plano | Trechos |
|---|---|
| Principal | Ônibus **118Y**, **211L** ou **148L**, da Lapa até a residência |
| Emergência | Trem da Lapa até a **Barra Funda** → ônibus que saem do **Terminal Barra Funda** (linhas a definir) |

---

## 4. Requisitos funcionais

Cada requisito indica a **etapa** em que entra (ver seção 8).

### 4.1 Endereços favoritos

| ID | Requisito | Etapa |
|---|---|---|
| RF-01 | Ter **Casa** e **Trabalho** fixos no topo do app. | 1 |
| RF-02 | Permitir **editar** esses endereços a qualquer momento. | 1 |
| RF-03 | Permitir cadastrar **outros endereços** opcionais. | 1 |

### 4.2 Trajetos e pontos de decisão

| ID | Requisito | Etapa |
|---|---|---|
| RF-04 | Para cada destino, cadastrar um ou mais **pontos de decisão** (ex.: Lapa). | 1 |
| RF-05 | Em cada ponto de decisão, cadastrar um **plano principal** com várias linhas candidatas (ex.: 118Y, 211L, 148L). | 1 |
| RF-06 | Cadastrar um ou mais **planos de emergência**, que podem combinar trilho e ônibus (ex.: trem até a Barra Funda + ônibus do terminal). | 2 |
| RF-07 | Planos e trechos são **editáveis** pelo usuário. | 1 |

### 4.3 Painel de decisão

| ID | Requisito | Etapa |
|---|---|---|
| RF-08 | Ao abrir o ponto de decisão (ou dizer "indo pra casa"), mostrar **as linhas candidatas lado a lado** com o tempo até cada ônibus chegar. | 1 |
| RF-09 | Ordenar pela **chegada estimada no destino**, não só pela chegada no ponto (espera + tempo de viagem). | 1 |
| RF-10 | Se as linhas saem de **pontos diferentes** no mesmo local, descontar o **tempo de caminhada** até cada ponto. | 1 |
| RF-11 | Abrir automaticamente o painel do ponto de decisão quando o usuário estiver perto dele (com o app aberto). | 2 |

### 4.4 Ônibus em tempo real

| ID | Requisito | Etapa |
|---|---|---|
| RF-12 | Mapa com os ônibus de uma linha em tempo real, **nos dois sentidos** ao mesmo tempo. | 1 |
| RF-13 | **Modo ponto final:** destacar os ônibus no sentido contrário que se aproximam do terminal. | 1 |
| RF-14 | Previsão de chegada em um ponto escolhido. | 1 |
| RF-15 | Mostrar há quanto tempo o GPS de cada ônibus foi atualizado. | 1 |

### 4.5 Busca de linhas

| ID | Requisito | Etapa |
|---|---|---|
| RF-16 | Busca rápida e tolerante a erros: por número ("875"), parte do nome ("Lapa", "aeroporto") ou destino. | 1 |
| RF-17 | Linhas favoritas acessíveis com um toque. | 1 |

### 4.6 Situação do metrô e do trem

| ID | Requisito | Etapa |
|---|---|---|
| RF-18 | Painel com a situação das linhas **1-Azul, 2-Verde, 3-Vermelha, 6-Laranja, 8-Diamante e 9-Esmeralda** (operação normal / velocidade reduzida / paralisada). | 1 |
| RF-19 | Se a fonte de dados falhar, mostrar **"status indisponível"**, nunca uma informação desatualizada como se fosse atual. | 1 |
| RF-20 | Permitir escolher quais linhas aparecem no painel. | 2 |

### 4.7 Planos integrados (ônibus + trilhos)

| ID | Requisito | Etapa |
|---|---|---|
| RF-21 | Avaliar cada trecho do plano: ônibus com tempo real; trilho com situação da linha + tempo médio de viagem cadastrado. | 2 |
| RF-22 | Se a linha de trilho do plano estiver com **velocidade reduzida**, mostrar um **aviso** no plano. | 2 |
| RF-23 | Se a linha de trilho estiver **paralisada**, marcar o plano como indisponível e não sugeri-lo. | 2 |

### 4.8 Comandos de voz

| ID | Requisito | Etapa |
|---|---|---|
| RF-24 | Reconhecer comandos em português, por exemplo: "indo pra casa", "indo pro trabalho", "quando chega o 875A?", "mostra o 6414 sentido centro", "que ônibus passam aqui perto?", "como está a linha 3?". | 2 |
| RF-25 | Responder também por voz (opcional, pode ser desligado). | 2 |

### 4.9 Plano B automático

| ID | Requisito | Etapa |
|---|---|---|
| RF-26 | Se todas as linhas do plano principal estiverem acima de um **limite de espera** definido pelo usuário (ex.: 20 min), destacar o plano de emergência. | 3 |
| RF-27 | Sugerir outras linhas que passam a uma distância a pé e seguem na mesma direção. | 3 |

### 4.10 Cruzamento de linhas

| ID | Requisito | Etapa |
|---|---|---|
| RF-28 | Escolher duas linhas e mostrar no mapa **onde elas se encontram** (pontos em comum ou a poucos metros), ou seja, onde dá para trocar de ônibus. | 3 |

### 4.11 Detecção de problemas

| ID | Requisito | Etapa |
|---|---|---|
| RF-29 | Mostrar o **intervalo entre ônibus consecutivos** de uma linha e destacar buracos grandes. | 3 |
| RF-30 | Sinalizar ônibus com **GPS parado** há muito tempo (podem não estar rodando). | 3 |

### 4.12 Avisos de chegada

| ID | Requisito | Etapa |
|---|---|---|
| RF-31 | Vibrar/avisar quando o ônibus escolhido estiver a X minutos do ponto (com o app aberto). | 3 |
| RF-32 | Avisos com o app fechado. | Futuro |

---

## 5. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | **Privacidade:** endereços e planos ficam guardados **só no celular**. Não vão para servidor nem para o repositório de código. |
| RNF-02 | **Segurança do token:** o código de acesso da SPTrans fica só no servidor intermediário, nunca dentro do app nem no código. |
| RNF-03 | **Bateria e internet:** atualizar dados só com a tela ligada e o app visível, em intervalos de 15 a 30 segundos. |
| RNF-04 | **Desempenho:** abrir e mostrar o painel de Casa/Trabalho em poucos segundos no Galaxy A50. |
| RNF-05 | **Confiabilidade:** quando uma fonte de dados falhar, dizer claramente que está indisponível. |
| RNF-06 | **Instalação:** app web instalável (PWA), com ícone na tela inicial, sem passar pela Play Store. |

---

## 6. Fontes de dados

| Fonte | O que fornece | Observações |
|---|---|---|
| **API Olho Vivo (SPTrans)** | Posição GPS dos ônibus em tempo real, previsão de chegada nos pontos, busca de linhas e pontos | Gratuita. Exige cadastro no portal de desenvolvedores da SPTrans para gerar um token. |
| **GTFS da SPTrans** | Dados fixos: todas as linhas, pontos e trajetos | Base para cruzar linhas, calcular caminhadas e tempos de viagem. |
| **Páginas de status do Metrô e da ViaMobilidade** | Situação das linhas 1, 2, 3 (Metrô) e 8, 9 (ViaMobilidade) | **Não há API oficial.** O app lê as páginas de status; pode quebrar se os sites mudarem. |
| Linha 6-Laranja | Situação da linha | Linha nova: confirmar em qual fonte de status ela aparece. |

**Limitação importante:** não existe fonte pública com a **posição dos trens** em tempo real. Para trilhos, o app usa a situação da linha mais um tempo médio de viagem.

---

## 7. Arquitetura proposta

```
 Celular (Galaxy A50)                     Servidor intermediário (gratuito, ex.: Cloudflare Workers)
┌──────────────────────────┐              ┌───────────────────────────────────────────┐
│ App web instalável (PWA) │  ── HTTPS ──▶│ • guarda o token da SPTrans                │
│ • telas, mapa, voz       │              │ • faz login na API Olho Vivo e repassa     │
│ • favoritos e planos     │◀──────────── │ • lê a situação das linhas de metrô/trem  │
│   (salvos só no celular) │              │ • não guarda dados pessoais               │
└──────────────────────────┘              └───────────────────────────────────────────┘
```

- **Por que um servidor intermediário:** a API da SPTrans usa login por cookie e não foi feita para ser chamada direto do navegador; além disso, o token não deve ficar no celular.
- **Por que PWA e não app Android tradicional:** menos trabalho, atualização imediata, sem Play Store. Funciona no Chrome do Android, que já reconhece voz em português.

---

## 8. Etapas

| Etapa | Entregas |
|---|---|
| **1** | Endereços favoritos (Casa/Trabalho), pontos de decisão com plano principal, painel de decisão dos ônibus, mapa em tempo real nos dois sentidos, busca rápida, **painel de situação do metrô/trem** |
| **2** | Planos integrados ônibus + trilhos (com avisos de velocidade reduzida/paralisação), comandos de voz, abertura automática do painel por localização |
| **3** | Plano B automático, cruzamento de linhas, detecção de buracos entre ônibus e GPS parado, avisos de chegada |
| Futuro | Avisos com o app fechado, outras melhorias que surgirem com o uso |

---

## 9. Fora do escopo (por enquanto)

- Calcular rotas automaticamente pela cidade inteira, como o Google Maps.
- Posição dos trens em tempo real (não há fonte pública).
- Publicação na Play Store.
- Uso por outras pessoas.

---

## 10. Pendências e perguntas em aberto

### Definições do usuário
- [ ] No trecho de trem **Lapa → Barra Funda**, a linha usada é a **7-Rubi** ou a **8-Diamante**?
- [ ] No sentido **casa → trabalho**, existe um ponto de decisão com várias linhas? Quais?
- [ ] Ao chegar na Lapa, o usuário vem **de trem ou de ônibus**? (Define onde o painel abre.)
- [ ] Quais linhas do **Terminal Barra Funda** entram no plano de emergência?
- [ ] Qual o **limite de espera** para acionar o plano de emergência? (Sugestão inicial: 20 min.)
- [ ] Confirmar o formato **app web instalável (PWA)**.
- [ ] Nome do app.

### Ações antes de começar
- [ ] Usuário cria conta no portal de desenvolvedores da SPTrans e gera o token (**não** colar o token no chat).
- [ ] Usuário aprova a liberação do acesso do ambiente de desenvolvimento à API Olho Vivo e aos sites de status.
- [ ] Confirmar em qual fonte de status a **Linha 6-Laranja** aparece.
- [ ] Levantar os **tempos médios de viagem** dos trechos de trilho usados nos planos.

### Observação
- Os endereços reais de Casa e Trabalho **não** serão registrados neste documento nem no código: o usuário os cadastra direto no app.

---

## 11. Histórico de decisões

| Data | Decisão |
|---|---|
| 14/12/2026 | App de uso pessoal inspirado no Bus Finder, com voz e cruzamento de linhas. |
| 14/12/2026 | O centro do app são os **destinos favoritos** (Casa e Trabalho, editáveis) e os **pontos de decisão** com planos montados pelo usuário. |
| 14/12/2026 | Incluir a **situação das linhas 1, 2, 3, 6, 8 e 9** do metrô/trem, e planos que combinam ônibus e trilhos. |
| 14/12/2026 | Para controlar a complexidade, o app **não** calcula rotas sozinho: avalia ao vivo os planos cadastrados. |
