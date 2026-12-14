# Requisitos — App pessoal de ônibus e trilhos (São Paulo)

> **Nome provisório.** Documento vivo: registra o que foi combinado antes de começar o desenvolvimento.
> Última atualização: 14/12/2026 (revisão 2).

---

## 1. Objetivo

Um aplicativo **de uso pessoal** para **escolher rápido a melhor forma de chegar a um destino** usando ônibus da SPTrans e, quando fizer sentido, metrô e trem.

O app tem dois modos de uso:

- **Trajetos favoritos (Casa e Trabalho):** mapeamento preciso, com planos montados pelo próprio usuário. É o uso principal do dia a dia.
- **Viagem livre:** qualquer destino ("quero ir na casa do amigo tal"). O app não fica preso aos favoritos.

Ele parte do que os apps do tipo Bus Finder já fazem bem (ver os ônibus de uma linha em tempo real pelo GPS) e resolve as dificuldades que eles têm:

- **Encontrar linhas rapidamente.**
- **Cruzar caminhos** (combinar linhas, ver onde trocar de ônibus ou passar para o trem).
- **Ter um plano B** quando o sistema está desarranjado.

**Princípio:** o app organiza e compara as opções; **quem decide é o usuário**. Há fatores que nenhum dado mostra, como o tamanho da fila no ponto.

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
| Permissões | Localização e microfone, autorizadas pelo usuário no próprio celular |
| Idioma | Português do Brasil, inclusive nos comandos de voz |
| Cidade | São Paulo |

---

## 3. Conceito central

### 3.1 Trajetos favoritos

```
Destino favorito (Casa, Trabalho, …)
 └── Ponto de decisão (ex.: Lapa)
      ├── Plano principal     → trechos (ônibus / trilho / caminhada)
      └── Plano de emergência → trechos (ônibus / trilho / caminhada)
```

- **Destino favorito:** endereço salvo (Casa, Trabalho, outros).
- **Ponto de decisão:** lugar por onde o usuário costuma passar e onde precisa escolher como seguir.
- **Plano:** uma sequência de trechos, **montada pelo próprio usuário**.
- **Trecho:** pode ser de ônibus (avaliado com dados em tempo real), de metrô ou trem (avaliado pela situação da linha mais um tempo médio) ou de caminhada.

### 3.2 Viagem livre

```
Origem (onde estou, ou um ponto/terminal escolhido)
 └──▶ Destino qualquer (endereço, ponto no mapa ou lugar salvo)
       └── O app encontra: linhas diretas → combinações com uma baldeação (ônibus ou trilho)
```

- Lugares usados com frequência (ex.: "Casa do amigo X") podem ser salvos e virar favoritos.
- A mesma busca serve para montar planos. Exemplo: escolher o **Terminal Barra Funda** como origem e Casa como destino para descobrir quais linhas do terminal servem.

### 3.3 Trajetos do usuário hoje

> Leitura a partir da conversa. **A confirmar** (ver pendências).

**Casa → Trabalho**

| Plano | Trechos |
|---|---|
| Principal | Ônibus até a Lapa (linhas a confirmar) → **Linha 8-Diamante** até **Presidente Altino** → **Linha 9-Esmeralda** até o trabalho |

**Trabalho → Casa**

| Plano | Trechos |
|---|---|
| Só ônibus | Ponto de ônibus perto do trabalho, com **2 linhas** possíveis até a região da Lapa (números a confirmar) → na Lapa, **118Y**, **211L** ou **148L** até a residência |
| Trilhos + ônibus | **Linha 9-Esmeralda** → **Linha 8-Diamante** até a Lapa → na Lapa, **118Y**, **211L** ou **148L** |
| Emergência (a partir da Lapa) | **Linha 8-Diamante** da Lapa até a **Barra Funda** → ônibus do **Terminal Barra Funda**: **978L**, a linha para **Vila Santa Maria** (número a identificar) e outras a levantar no banco de dados da SPTrans |

**Observações**

- Trecho de interesse da Linha 8: **Lapa ↔ Presidente Altino** (onde se faz a baldeação com a Linha 9).
- O usuário chega na Lapa **de trem ou de ônibus** (normalmente de ônibus). O painel de decisão não pode depender do meio de chegada.

---

## 4. Requisitos funcionais

Cada requisito indica a **etapa** em que entra (ver seção 9).

### 4.1 Endereços favoritos

| ID | Requisito | Etapa |
|---|---|---|
| RF-01 | Ter **Casa** e **Trabalho** fixos no topo do app. | 1 |
| RF-02 | Permitir **editar** esses endereços a qualquer momento. | 1 |
| RF-03 | Permitir salvar **outros lugares** (ex.: casa de amigos), inclusive a partir de uma viagem livre. | 1 |

### 4.2 Trajetos e pontos de decisão

| ID | Requisito | Etapa |
|---|---|---|
| RF-04 | Para cada destino, cadastrar um ou mais **pontos de decisão** (ex.: Lapa). | 1 |
| RF-05 | Em cada ponto de decisão, cadastrar um **plano principal** com várias linhas candidatas (ex.: 118Y, 211L, 148L). | 1 |
| RF-06 | Cadastrar um ou mais **planos alternativos/de emergência**, que podem combinar trilho e ônibus (ex.: Linha 8 até a Barra Funda + ônibus do terminal). | 2 |
| RF-07 | Planos e trechos são **editáveis** pelo usuário. | 1 |

### 4.3 Painel de decisão

| ID | Requisito | Etapa |
|---|---|---|
| RF-08 | Ao abrir o ponto de decisão (ou dizer "indo pra casa"), mostrar **as linhas candidatas lado a lado** com o tempo até cada ônibus chegar. | 1 |
| RF-09 | Ordenar pela **chegada estimada no destino**, não só pela chegada no ponto (espera + tempo de viagem). | 1 |
| RF-10 | Se as linhas saem de **pontos diferentes** no mesmo local, descontar o **tempo de caminhada** até cada ponto. | 1 |
| RF-11 | Permitir consultar o painel **ainda a caminho** do ponto de decisão (ex.: dentro do ônibus indo para a Lapa), para decidir antes de descer. | 1 |
| RF-12 | Abrir o painel automaticamente perto do ponto de decisão, chegando de ônibus ou de trem (com o app aberto). | 2 |

### 4.4 Viagem livre (qualquer destino)

| ID | Requisito | Etapa |
|---|---|---|
| RF-13 | Informar um destino qualquer: **endereço**, **ponto no mapa** ou **lugar salvo**. | 2 |
| RF-14 | Usar a localização atual como origem, ou escolher outra origem (ex.: Terminal Barra Funda). | 2 |
| RF-15 | Listar **linhas diretas**: ônibus que passam a uma distância a pé da origem e do destino, no sentido certo. | 2 |
| RF-16 | Listar **combinações com uma baldeação**: ônibus + ônibus, ônibus + metrô/trem. | 3 |
| RF-17 | Ordenar as opções pela **chegada estimada no destino**, com tempos de espera ao vivo. | 2 |
| RF-18 | Salvar a viagem como lugar favorito ou **adicionar uma linha encontrada a um plano**. | 2 |

### 4.5 Ônibus em tempo real

| ID | Requisito | Etapa |
|---|---|---|
| RF-19 | Mapa com os ônibus de uma linha em tempo real, **nos dois sentidos** ao mesmo tempo. | 1 |
| RF-20 | **Modo ponto final:** destacar os ônibus no sentido contrário que se aproximam do terminal. | 1 |
| RF-21 | Previsão de chegada em um ponto escolhido. | 1 |
| RF-22 | Mostrar há quanto tempo o GPS de cada ônibus foi atualizado. | 1 |

### 4.6 Busca de linhas

| ID | Requisito | Etapa |
|---|---|---|
| RF-23 | Busca rápida e tolerante a erros: por número ("875"), parte do nome ("Lapa", "Vila Santa Maria") ou destino. | 1 |
| RF-24 | Linhas favoritas acessíveis com um toque. | 1 |

### 4.7 Situação do metrô e do trem

| ID | Requisito | Etapa |
|---|---|---|
| RF-25 | Painel com a situação das linhas **1-Azul, 2-Verde, 3-Vermelha, 6-Laranja, 8-Diamante e 9-Esmeralda** (operação normal / velocidade reduzida / paralisada). | 1 |
| RF-26 | Se a fonte de dados falhar, mostrar **"status indisponível"**, nunca uma informação desatualizada como se fosse atual. | 1 |
| RF-27 | Permitir escolher quais linhas aparecem no painel. | 2 |

### 4.8 Planos integrados (ônibus + trilhos)

| ID | Requisito | Etapa |
|---|---|---|
| RF-28 | Avaliar cada trecho do plano: ônibus com tempo real; trilho com situação da linha + tempo médio de viagem cadastrado. | 2 |
| RF-29 | Se a linha de trilho do plano estiver com **velocidade reduzida**, mostrar um **aviso** no plano. | 2 |
| RF-30 | Se a linha de trilho estiver **paralisada**, marcar o plano como indisponível e não sugeri-lo. | 2 |

### 4.9 Comandos de voz

| ID | Requisito | Etapa |
|---|---|---|
| RF-31 | Reconhecer comandos em português, por exemplo: "indo pra casa", "indo pro trabalho", "quero ir na casa do amigo X", "quando chega o 978L?", "mostra o 118Y sentido Lapa", "que ônibus passam aqui perto?", "como está a linha 8?". | 2 |
| RF-32 | Responder também por voz (opcional, pode ser desligado). | 2 |

### 4.10 Quando sugerir o plano B

| ID | Requisito | Etapa |
|---|---|---|
| RF-33 | **Alerta de espera longa:** no ponto final, se o próximo ônibus do plano principal demorar **mais de 25 min** para aparecer, avisar e calcular as alternativas. | 2 |
| RF-34 | **Sugerir o plano B só quando ele fizer chegar pelo menos 20 min antes** do plano principal. Com ganho menor, manter o plano principal, mesmo que os dois estejam ruins. O plano B continua visível como opção. | 2 |
| RF-35 | Os dois limites (25 min e 20 min) são **configuráveis**. | 2 |
| RF-36 | Sugerir outras linhas que passam a uma distância a pé e seguem na mesma direção. | 3 |

**Exemplos da regra (tempos até chegar ao destino):**

| Plano principal | Plano B | Ganho com o B | O app faz |
|---|---|---|---|
| 15 min | 30 min | nenhum | Mantém o principal |
| 25 min | 30 min | nenhum | Mantém o principal (os dois estão ruins; o B não compensa) |
| 40 min | 30 min | 10 min | Mantém o principal; o B aparece só como opção |
| 50 min | 30 min | 20 min | **Sugere o plano B** |

### 4.11 Cruzamento de linhas

| ID | Requisito | Etapa |
|---|---|---|
| RF-37 | Escolher duas linhas e mostrar no mapa **onde elas se encontram** (pontos em comum ou a poucos metros), ou seja, onde dá para trocar de ônibus. | 3 |

### 4.12 Detecção de problemas

| ID | Requisito | Etapa |
|---|---|---|
| RF-38 | Mostrar o **intervalo entre ônibus consecutivos** de uma linha e destacar buracos grandes. | 3 |
| RF-39 | Sinalizar ônibus com **GPS parado** há muito tempo (podem não estar rodando). | 3 |

### 4.13 Avisos de chegada

| ID | Requisito | Etapa |
|---|---|---|
| RF-40 | Vibrar/avisar quando o ônibus escolhido estiver a X minutos do ponto (com o app aberto). | 3 |
| RF-41 | Avisos com o app fechado. | Futuro |

---

## 5. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | **Privacidade:** endereços, lugares e planos ficam guardados **só no celular**. Não vão para servidor nem para o repositório de código. Na viagem livre, o endereço digitado é enviado ao serviço de busca de endereços apenas para localizá-lo no mapa. |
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
| **GTFS da SPTrans** (o "banco de dados" das linhas) | Dados fixos: todas as linhas, pontos e trajetos | Base para a viagem livre, para cruzar linhas, descobrir as linhas de um terminal e calcular caminhadas e tempos de viagem. |
| **Páginas de status do Metrô e da ViaMobilidade** | Situação das linhas 1, 2, 3 (Metrô) e 8, 9 (ViaMobilidade) | **Não há API oficial.** O app lê as páginas de status; pode quebrar se os sites mudarem. |
| Linha 6-Laranja | Situação da linha | Linha nova: confirmar em qual fonte de status ela aparece. |
| **Serviço de busca de endereços** (ex.: OpenStreetMap) | Transforma um endereço digitado em um ponto no mapa | Usado na viagem livre. Gratuito, com limite de uso suficiente para uma pessoa. |

**Limitações importantes:**

- Não existe fonte pública com a **posição dos trens** em tempo real. Para trilhos, o app usa a situação da linha mais um tempo médio de viagem.
- **Tamanho da fila e lotação** não são mensuráveis por nenhum dado disponível. Essa avaliação fica com o usuário, na hora.

---

## 7. Arquitetura

```
 Celular (Galaxy A50)                     Servidor intermediário (gratuito, ex.: Cloudflare Workers)
┌──────────────────────────┐              ┌───────────────────────────────────────────┐
│ App web instalável (PWA) │  ── HTTPS ──▶│ • guarda o token da SPTrans                │
│ • telas, mapa, voz       │              │ • faz login na API Olho Vivo e repassa     │
│ • favoritos e planos     │◀──────────── │ • lê a situação das linhas de metrô/trem  │
│   (salvos só no celular) │              │ • não guarda dados pessoais               │
└──────────────────────────┘              └───────────────────────────────────────────┘
```

- **Formato definido:** app web instalável (PWA). Funciona no Chrome do Android, que já reconhece voz em português; atualiza na hora; não precisa da Play Store.
- **Por que um servidor intermediário:** a API da SPTrans usa login por cookie e não foi feita para ser chamada direto do navegador; além disso, o token não deve ficar no celular.

---

## 8. Como o app escolhe (resumo)

1. Calcula, para cada opção, a **chegada estimada no destino** (caminhada + espera ao vivo + viagem; trilhos com tempo médio e situação da linha).
2. Mostra as opções lado a lado, da que chega antes para a que chega depois.
3. Só **sugere** trocar de plano quando o ganho é de pelo menos **20 min** (configurável).
4. Avisa quando a espera no ponto final passa de **25 min** (configurável).
5. A escolha final é sempre do usuário.

---

## 9. Etapas

| Etapa | Entregas |
|---|---|
| **1** | Endereços favoritos (Casa/Trabalho e outros lugares), pontos de decisão com plano principal, painel de decisão (também consultável a caminho), mapa em tempo real nos dois sentidos, busca rápida, **painel de situação do metrô/trem** |
| **2** | Planos alternativos e integrados ônibus + trilhos, regra de sugestão do plano B e alerta de espera longa, **viagem livre com linhas diretas**, comandos de voz, abertura automática do painel por localização |
| **3** | **Viagem livre com uma baldeação**, cruzamento de linhas, sugestão de linhas a pé, detecção de buracos entre ônibus e GPS parado, avisos de chegada |
| Futuro | Avisos com o app fechado, outras melhorias que surgirem com o uso |

---

## 10. Fora do escopo (por enquanto)

- Roteamento completo com várias baldeações por todos os meios de transporte, como o Google Maps. A viagem livre cobre linhas diretas e uma baldeação.
- Posição dos trens em tempo real (não há fonte pública).
- Medir tamanho de fila ou lotação (não há fonte de dados).
- Publicação na Play Store.
- Uso por outras pessoas.

---

## 11. Pendências e perguntas em aberto

### Respondidas

- [x] Trem da Lapa até a Barra Funda: **Linha 8-Diamante**. Trecho de interesse da Linha 8: Lapa ↔ Presidente Altino.
- [x] Chegada na Lapa: **de trem ou de ônibus** (normalmente de ônibus).
- [x] Quando sugerir o plano B: ganho de **pelo menos 20 min**; alerta com espera de **mais de 25 min** no ponto final.
- [x] Formato: **app web instalável (PWA)**.
- [x] Linhas do Terminal Barra Funda: **978L** e a linha para **Vila Santa Maria**; as demais serão levantadas no banco de dados da SPTrans.

### Definições do usuário

- [ ] Confirmar a leitura dos trajetos de trabalho na seção 3.3.
- [ ] Números das **2 linhas de ônibus** do ponto perto do trabalho até a região da Lapa.
- [ ] Linhas de ônibus de **casa até a Lapa** (são as mesmas 118Y, 211L e 148L no sentido contrário?).
- [ ] Número da linha para **Vila Santa Maria** (será identificado no banco de dados da SPTrans).
- [ ] Nome do app.

### Ações antes de começar

- [ ] Usuário cria conta no portal de desenvolvedores da SPTrans e gera o token (**não** colar o token no chat).
- [ ] Usuário aprova a liberação do acesso do ambiente de desenvolvimento à API Olho Vivo, aos dados GTFS, aos sites de status e ao serviço de busca de endereços.
- [ ] Confirmar em qual fonte de status a **Linha 6-Laranja** aparece.
- [ ] Levantar os **tempos médios de viagem** dos trechos de trilho: Lapa ↔ Barra Funda e Lapa ↔ Presidente Altino (Linha 8), e o trecho da Linha 9 até o trabalho.

### Observação

- Os endereços reais (Casa, Trabalho, amigos) e a estação do trabalho **não** serão registrados neste documento nem no código: o usuário os cadastra direto no app.

---

## 12. Histórico de decisões

| Data | Decisão |
|---|---|
| 14/12/2026 | App de uso pessoal inspirado no Bus Finder, com voz e cruzamento de linhas. |
| 14/12/2026 | O centro do app são os **destinos favoritos** (Casa e Trabalho, editáveis) e os **pontos de decisão** com planos montados pelo usuário. |
| 14/12/2026 | Incluir a **situação das linhas 1, 2, 3, 6, 8 e 9** do metrô/trem, e planos que combinam ônibus e trilhos. |
| 14/12/2026 | Para controlar a complexidade, o app **não** calcula rotas sozinho: avalia ao vivo os planos cadastrados. |
| 14/12/2026 | **Revisão:** além dos favoritos, o app aceita **viagem livre** para qualquer destino, com linhas diretas e combinações de uma baldeação. Roteamento completo (estilo Google Maps) continua fora do escopo. |
| 14/12/2026 | Regra do plano B: sugerir só com **ganho de pelo menos 20 min**; alerta quando a espera no ponto final passar de **25 min**. Ambos configuráveis. |
| 14/12/2026 | Tamanho de fila não é mensurável: o app organiza as opções e **o usuário decide**. |
| 14/12/2026 | Formato definido: **app web instalável (PWA)**. |
