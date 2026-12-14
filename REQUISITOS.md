# Requisitos — App pessoal de ônibus e trilhos (São Paulo)

> **Nome provisório.** Documento vivo: registra o que foi combinado antes de começar o desenvolvimento.
> Última atualização: 14/12/2026 (revisão 5: etapa 1 implementada).

---

## 1. Objetivo

Um aplicativo **de uso pessoal** para **escolher rápido a melhor forma de chegar a um destino** usando ônibus da SPTrans e, quando fizer sentido, metrô e trem.

O app tem dois modos de uso:

- **Trajetos favoritos (Casa e Trabalho):** mapeamento preciso. Cobre cerca de 90% do uso do dia a dia.
- **Viagem livre:** qualquer destino ("quero ir na casa do amigo tal"). O app não fica preso aos favoritos.

Ele parte do que os apps do tipo Bus Finder já fazem bem (ver os ônibus de uma linha em tempo real pelo GPS) e resolve as dificuldades que eles têm:

- **Encontrar linhas rapidamente.**
- **Cruzar caminhos** (combinar linhas, ver onde trocar de ônibus ou passar para o trem).
- **Ter um plano B** quando o sistema está desarranjado.

**Princípios:**

- **O app parte dos dados, não de uma lista digitada.** As linhas vêm do banco de dados da SPTrans. Se uma linha mudar ou a rotina do usuário mudar, basta refazer a seleção a partir dos dados atualizados.
- **O app organiza e compara; quem decide é o usuário.** Há fatores que nenhum dado mostra, como o tamanho da fila no ponto.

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

### 3.1 Montagem dos favoritos a partir dos dados (primeira configuração)

1. **Endereços e raios.** O usuário informa Casa e Trabalho e define um **raio de ação** em volta de cada um (padrão de 500 m, ajustável até 1 km).
2. **Linhas disponíveis.** O app puxa do banco de dados da SPTrans **todas as linhas** com ponto dentro de cada raio, e as estações de metrô/trem próximas.
3. **Seleção manual.** O usuário marca as linhas que interessam (ele já conhece as dele) e pode ver o trajeto de cada uma no mapa antes de escolher.
4. **Conexões.** O app calcula como as linhas escolhidas de Casa e de Trabalho se conectam, por ônibus e por trilhos, e **sugere os pontos de decisão** (lugares onde as opções se encontram, como a Lapa).
5. **Fixar.** O usuário revisa e fixa os planos. Eles viram os **favoritos Casa e Trabalho**.
6. **Editar depois.** Qualquer ajuste é feito a partir do que o banco de dados informa naquele momento. O app também avisa quando algo muda nas linhas escolhidas (ver 4.4).

### 3.2 Estrutura resultante

```
Destino favorito (Casa, Trabalho, …)  + raio de ação
 └── Ponto de decisão (sugerido pelo app, ex.: Lapa)
      ├── Plano principal     → trechos (ônibus / trilho / caminhada)
      └── Plano alternativo   → trechos (ônibus / trilho / caminhada)
```

- **Ponto de decisão:** lugar onde o usuário precisa escolher como seguir.
- **Plano:** uma sequência de trechos, proposta pelo app a partir das linhas escolhidas e **confirmada pelo usuário**.
- **Trecho:** de ônibus (avaliado com dados em tempo real), de metrô ou trem (situação da linha + tempo médio) ou de caminhada.

### 3.3 Tipos de conexão considerados

| Padrão | Exemplo |
|---|---|
| Ônibus direto | Uma linha que passa nos dois raios |
| Ônibus + ônibus | Ônibus do trabalho até a Lapa → 118Y até casa |
| Ônibus + trilhos | Ônibus até a Lapa → Linha 8 → Linha 9 até o trabalho |
| Trilhos + ônibus | Linha 9 → Linha 8 até a Lapa → ônibus até casa |
| Ônibus + trilhos + ônibus | Ônibus até a Lapa → Linha 8 até a Barra Funda → ônibus do terminal até casa |

**Regra:** trocas **dentro da rede de trilhos** (ex.: Linha 8 ↔ Linha 9 em Presidente Altino) não contam como baldeação extra. Sem essa regra, a rotina real do usuário (que tem duas trocas) ficaria de fora.

### 3.4 Viagem livre

```
Origem (onde estou, ou um ponto/terminal escolhido)
 └──▶ Destino qualquer (endereço, ponto no mapa ou lugar salvo)
       └── O app encontra as conexões dos tipos da seção 3.3
```

- Usa o mesmo motor de conexões dos favoritos.
- Lugares usados com frequência (ex.: "Casa do amigo X") podem ser salvos e ganhar raio e linhas próprios.

### 3.5 Rotina atual do usuário (referência para teste, não é cadastro fixo)

Estas linhas **não** serão digitadas no app nem fixadas no código. Servem para **conferir se a busca automática encontra o que o usuário já usa**.

**Casa → Trabalho**

| Plano | Trechos |
|---|---|
| Principal | Ônibus até a Lapa → **Linha 8-Diamante** até **Presidente Altino** → **Linha 9-Esmeralda** até o trabalho |

**Trabalho → Casa**

| Plano | Trechos |
|---|---|
| Só ônibus | Ponto perto do trabalho, com **2 linhas** possíveis até a região da Lapa → na Lapa, **118Y**, **211L** ou **148L** até a residência |
| Trilhos + ônibus | **Linha 9-Esmeralda** → **Linha 8-Diamante** até a Lapa → na Lapa, **118Y**, **211L** ou **148L** |
| Emergência (a partir da Lapa) | **Linha 8-Diamante** da Lapa até a **Barra Funda** → ônibus do **Terminal Barra Funda**, como a **978L** e a linha para **Vila Santa Maria** |

**Observações**

- Trecho de interesse da Linha 8: **Lapa ↔ Presidente Altino** (baldeação com a Linha 9).
- O usuário chega na Lapa **de trem ou de ônibus** (normalmente de ônibus). O painel de decisão não pode depender do meio de chegada.

---

## 4. Requisitos funcionais

Cada requisito indica a **etapa** em que entra (ver seção 10).

### 4.1 Endereços favoritos e raios de ação

| ID | Requisito | Etapa |
|---|---|---|
| RF-01 | Ter **Casa** e **Trabalho** fixos no topo do app. | 1 |
| RF-02 | Permitir **editar** esses endereços a qualquer momento. | 1 |
| RF-03 | Definir um **raio de ação** para cada endereço: padrão de **500 m**, ajustável até **1 km**, separadamente para cada endereço. | 1 |
| RF-04 | Permitir salvar **outros lugares** (ex.: casa de amigos), com raio próprio, inclusive a partir de uma viagem livre. | 2 |

### 4.2 Seleção de linhas pelo raio

| ID | Requisito | Etapa |
|---|---|---|
| RF-05 | Listar **todas as linhas de ônibus** com ponto dentro do raio, com número, nome/destino, sentido e tempo a pé até o ponto mais próximo. | 1 |
| RF-06 | Listar as **estações de metrô/trem** dentro ou perto do raio. | 1 |
| RF-07 | Mostrar o **trajeto de uma linha no mapa** antes de escolher. | 1 |
| RF-08 | **Marcar e desmarcar** as linhas de interesse. | 1 |
| RF-09 | Editar a seleção depois, **sempre a partir dos dados atualizados**. | 1 |

### 4.3 Conexões e pontos de decisão

| ID | Requisito | Etapa |
|---|---|---|
| RF-10 | **Sugerir pontos de decisão:** lugares onde várias linhas escolhidas passam juntas (ex.: a Lapa para as linhas de Casa). | 1 |
| RF-11 | Montar o **plano principal** de cada ponto de decisão com as linhas escolhidas; o usuário confirma e fixa. | 1 |
| RF-12 | Calcular **conexões entre as linhas de Casa e as de Trabalho** nos padrões da seção 3.3 (ônibus e trilhos). | 2 |
| RF-13 | Propor **planos alternativos** a partir dessas conexões (ex.: Linha 8 até a Barra Funda + ônibus do terminal); o usuário confirma e fixa. | 2 |
| RF-14 | **Cruzamento manual:** escolher duas linhas quaisquer e ver no mapa onde elas se encontram. | 2 |
| RF-15 | Planos e trechos são **editáveis** pelo usuário. | 1 |

### 4.4 Mudanças nas linhas

| ID | Requisito | Etapa |
|---|---|---|
| RF-16 | Quando o banco de dados da SPTrans for atualizado, **avisar** se uma linha escolhida foi extinta, mudou de número ou de trajeto, ou deixou de passar dentro do raio. | 2 |
| RF-17 | Avisar quando uma **linha nova** passar a atender o raio de Casa ou de Trabalho. | 2 |
| RF-18 | **Nada é trocado sozinho:** o usuário decide se aceita cada mudança. | 2 |

### 4.5 Painel de decisão

| ID | Requisito | Etapa |
|---|---|---|
| RF-19 | Ao abrir o ponto de decisão (ou dizer "indo pra casa"), mostrar **as linhas candidatas lado a lado** com o tempo até cada ônibus chegar. | 1 |
| RF-20 | Ordenar pela **chegada estimada no destino**, não só pela chegada no ponto (espera + tempo de viagem). | 1 |
| RF-21 | Se as linhas saem de **pontos diferentes** no mesmo local, descontar o **tempo de caminhada** até cada ponto. | 1 |
| RF-22 | Permitir consultar o painel **ainda a caminho** do ponto de decisão (ex.: dentro do ônibus indo para a Lapa), para decidir antes de descer. | 1 |
| RF-23 | Abrir o painel automaticamente perto do ponto de decisão, chegando de ônibus ou de trem (com o app aberto). | 2 |

### 4.6 Viagem livre (qualquer destino)

| ID | Requisito | Etapa |
|---|---|---|
| RF-24 | Informar um destino qualquer: **endereço**, **ponto no mapa** ou **lugar salvo**. | 2 |
| RF-25 | Usar a localização atual como origem, ou escolher outra origem (ex.: Terminal Barra Funda). | 2 |
| RF-26 | Listar **linhas diretas**: ônibus que passam a uma distância a pé da origem e do destino, no sentido certo. | 2 |
| RF-27 | Listar **conexões com baldeação** nos padrões da seção 3.3. | 3 |
| RF-28 | Ordenar as opções pela **chegada estimada no destino**, com tempos de espera ao vivo. | 2 |
| RF-29 | Salvar a viagem como lugar favorito ou **adicionar uma linha encontrada a um plano**. | 2 |

### 4.7 Ônibus em tempo real

| ID | Requisito | Etapa |
|---|---|---|
| RF-30 | Mapa com os ônibus de uma linha em tempo real, **nos dois sentidos** ao mesmo tempo. | 1 |
| RF-31 | **Modo ponto final:** destacar os ônibus no sentido contrário que se aproximam do terminal. | 1 |
| RF-32 | Previsão de chegada em um ponto escolhido. | 1 |
| RF-33 | Mostrar há quanto tempo o GPS de cada ônibus foi atualizado. | 1 |

### 4.8 Busca de linhas

| ID | Requisito | Etapa |
|---|---|---|
| RF-34 | Busca rápida e tolerante a erros: por número ("875"), parte do nome ("Lapa", "Vila Santa Maria") ou destino. | 1 |
| RF-35 | Linhas favoritas acessíveis com um toque. | 1 |

### 4.9 Situação do metrô e do trem

| ID | Requisito | Etapa |
|---|---|---|
| RF-36 | Painel com a situação das linhas **1-Azul, 2-Verde, 3-Vermelha, 6-Laranja, 8-Diamante e 9-Esmeralda** (operação normal / velocidade reduzida / paralisada). | 1 |
| RF-37 | Se a fonte de dados falhar, mostrar **"status indisponível"**, nunca uma informação desatualizada como se fosse atual. | 1 |
| RF-38 | Permitir escolher quais linhas aparecem no painel. | 2 |

### 4.10 Planos com trilhos

| ID | Requisito | Etapa |
|---|---|---|
| RF-39 | Avaliar cada trecho do plano: ônibus com tempo real; trilho com situação da linha + tempo médio de viagem. | 2 |
| RF-40 | Se a linha de trilho do plano estiver com **velocidade reduzida**, mostrar um **aviso** no plano. | 2 |
| RF-41 | Se a linha de trilho estiver **paralisada**, marcar o plano como indisponível e não sugeri-lo. | 2 |

### 4.11 Comandos de voz

| ID | Requisito | Etapa |
|---|---|---|
| RF-42 | Reconhecer comandos em português, por exemplo: "indo pra casa", "indo pro trabalho", "quero ir na casa do amigo X", "quando chega o 978L?", "mostra o 118Y sentido Lapa", "que ônibus passam aqui perto?", "como está a linha 8?". | 2 |
| RF-43 | Responder também por voz (opcional, pode ser desligado). | 2 |

### 4.12 Quando sugerir o plano alternativo

| ID | Requisito | Etapa |
|---|---|---|
| RF-44 | **Alerta de espera longa:** no ponto final, se o próximo ônibus do plano principal demorar **mais de 25 min** para aparecer, avisar e calcular as alternativas. | 2 |
| RF-45 | **Sugerir o plano alternativo só quando ele fizer chegar pelo menos 20 min antes** do principal. Com ganho menor, manter o principal, mesmo que os dois estejam ruins. O alternativo continua visível como opção. | 2 |
| RF-46 | Os dois limites (25 min e 20 min) são **configuráveis**. | 2 |
| RF-47 | Sugerir outras linhas que passam a uma distância a pé e seguem na mesma direção. | 3 |

**Exemplos da regra (tempos até chegar ao destino):**

| Plano principal | Alternativo | Ganho | O app faz |
|---|---|---|---|
| 15 min | 30 min | nenhum | Mantém o principal |
| 25 min | 30 min | nenhum | Mantém o principal (os dois estão ruins; o alternativo não compensa) |
| 40 min | 30 min | 10 min | Mantém o principal; o alternativo aparece só como opção |
| 50 min | 30 min | 20 min | **Sugere o alternativo** |

### 4.13 Detecção de problemas

| ID | Requisito | Etapa |
|---|---|---|
| RF-48 | Mostrar o **intervalo entre ônibus consecutivos** de uma linha e destacar buracos grandes. | 3 |
| RF-49 | Sinalizar ônibus com **GPS parado** há muito tempo (podem não estar rodando). | 3 |

### 4.14 Avisos de chegada

| ID | Requisito | Etapa |
|---|---|---|
| RF-50 | Vibrar/avisar quando o ônibus escolhido estiver a X minutos do ponto (com o app aberto). | 3 |
| RF-51 | Avisos com o app fechado. | Futuro |

---

## 5. Critérios de validação (com a rotina atual)

Ao configurar o app pela primeira vez, a busca automática deve encontrar o que o usuário já usa:

- No raio de **Casa**: as linhas **118Y**, **211L**, **148L**, **978L** e a linha para **Vila Santa Maria**.
- No raio de **Trabalho**: as **2 linhas** que vão até a região da Lapa e a estação da **Linha 9**.
- Nas conexões Casa ↔ Trabalho: a **Lapa** como ponto de decisão, o plano **ônibus + Linha 8 + Linha 9** e o alternativo pela **Barra Funda**.

Se algo da rotina real não aparecer, é sinal de que o raio, os dados ou o motor de conexões precisam de ajuste.

---

## 6. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | **Privacidade:** endereços, raios, lugares e planos ficam guardados **só no celular**. Não vão para servidor nem para o repositório de código. Na viagem livre, o endereço digitado é enviado ao serviço de busca de endereços apenas para localizá-lo no mapa. |
| RNF-02 | **Segurança do token:** o código de acesso da SPTrans fica só no servidor intermediário, nunca dentro do app nem no código. |
| RNF-03 | **Bateria e internet:** atualizar dados ao vivo só com a tela ligada e o app visível, em intervalos de 15 a 30 segundos. |
| RNF-04 | **Desempenho:** abrir e mostrar o painel de Casa/Trabalho em poucos segundos no Galaxy A50. O banco de linhas chega ao celular já em formato compacto; o processamento pesado não roda no aparelho. |
| RNF-05 | **Confiabilidade:** quando uma fonte de dados falhar, dizer claramente que está indisponível. |
| RNF-06 | **Instalação:** app web instalável (PWA), com ícone na tela inicial, sem passar pela Play Store. |
| RNF-07 | **Nenhuma linha fixa no código:** todas as linhas, pontos e trajetos vêm dos dados da SPTrans. |

---

## 7. Fontes de dados

| Fonte | O que fornece | Observações |
|---|---|---|
| **API Olho Vivo (SPTrans)** | Posição GPS dos ônibus em tempo real, previsão de chegada nos pontos, busca de linhas e pontos | Gratuita. Exige cadastro no portal de desenvolvedores da SPTrans para gerar um token. |
| **GTFS da SPTrans** (o "banco de dados" das linhas) | Dados fixos: todas as linhas, pontos e trajetos | Base da seleção pelo raio, das conexões, da viagem livre e dos avisos de mudança. |
| **Serviço de situação das linhas do site da CPTM** | Situação de **todas** as linhas (Metrô, CPTM e concessionárias, incluindo 6, 8 e 9) num único arquivo JSON | **Não é API oficial** (é o que alimenta o quadro do site); pode mudar sem aviso. |
| **Quadro "Direto do Metrô"** (site do Metrô) | Reserva: linhas 1 a 5, 15 e 17 | Usado só se a fonte da CPTM falhar. Não tem as linhas 6, 8 e 9. |
| **Serviço de busca de endereços** (ex.: OpenStreetMap) | Transforma um endereço digitado em um ponto no mapa | Usado na configuração dos endereços e na viagem livre. Gratuito, com limite de uso suficiente para uma pessoa. |

**Limitações importantes:**

- Não existe fonte pública com a **posição dos trens** em tempo real. Para trilhos, o app usa a situação da linha mais um tempo médio de viagem.
- **Tamanho da fila e lotação** não são mensuráveis por nenhum dado disponível. Essa avaliação fica com o usuário, na hora.

---

## 8. Arquitetura

```
Celular (Galaxy A50): app web instalável (PWA)
  • telas, mapa, voz
  • endereços, raios, linhas escolhidas e planos (salvos só no celular)
  • banco de linhas compacto (baixado e guardado no aparelho)
        │
        │  HTTPS
        ▼
Servidor intermediário (gratuito, ex.: Cloudflare Workers)
  • guarda o token da SPTrans e repassa as consultas à API Olho Vivo
  • lê a situação das linhas de metrô/trem
  • não guarda dados pessoais

Preparação do banco de linhas (fora do celular, periódica)
  • converte o GTFS da SPTrans num arquivo compacto para o app
  • a cada atualização, o app compara com as linhas escolhidas e avisa mudanças
```

- **Formato definido:** app web instalável (PWA). Funciona no Chrome do Android, que já reconhece voz em português; atualiza na hora; não precisa da Play Store.
- **Por que um servidor intermediário:** a API da SPTrans usa login por cookie e não foi feita para ser chamada direto do navegador; além disso, o token não deve ficar no celular.
- **Por que preparar o banco de linhas fora do celular:** o GTFS completo de São Paulo é grande demais para processar no Galaxy A50.

---

## 9. Como o app escolhe (resumo)

1. Calcula, para cada opção, a **chegada estimada no destino** (caminhada + espera ao vivo + viagem; trilhos com tempo médio e situação da linha).
2. Mostra as opções lado a lado, da que chega antes para a que chega depois.
3. Só **sugere** trocar de plano quando o ganho é de pelo menos **20 min** (configurável).
4. Avisa quando a espera no ponto final passa de **25 min** (configurável).
5. A escolha final é sempre do usuário.

---

## 10. Etapas

| Etapa | Entregas |
|---|---|
| **1** ✅ | Endereços e **raios de ação**, **seleção de linhas pelo raio**, sugestão de pontos de decisão, plano principal, painel de decisão (também consultável a caminho), mapa em tempo real nos dois sentidos, busca rápida, **painel de situação do metrô/trem** |
| **2** | **Conexões Casa ↔ Trabalho** por ônibus e trilhos, planos alternativos e regra de sugestão, cruzamento manual de linhas, **avisos de mudança nas linhas**, viagem livre com linhas diretas, outros lugares salvos, comandos de voz, abertura automática do painel por localização |
| **3** | Viagem livre com baldeação, sugestão de linhas a pé, detecção de buracos entre ônibus e GPS parado, avisos de chegada |
| Futuro | Avisos com o app fechado, outras melhorias que surgirem com o uso |

---

### O que a etapa 1 entrega

- Casa e Trabalho com endereço (busca, localização ou toque no mapa) e raio de 100 m a 1 km.
- Lista de todas as linhas no raio (com tempo a pé e trajeto no mapa) e das estações de metrô/trem por perto.
- Sugestão de pontos de decisão a partir das linhas escolhidas; o usuário marca, renomeia e escolhe as linhas de cada um.
- Painel de decisão: linhas lado a lado, ordenadas pela **chegada estimada no destino**, com caminhada até cada parada, próximos ônibus, aviso de GPS parado e situação dos trilhos próximos. Funciona também a caminho (tempos a partir do ponto de decisão).
- Mapa da linha com os ônibus dos dois sentidos, previsão ao tocar num ponto e **modo ponto final**.
- Busca de linhas tolerante a erro de digitação e linhas favoritas.
- Quadro de situação das linhas 1, 2, 3, 6, 8 e 9; "status indisponível" quando a fonte falha.
- Atualização só com a tela ligada (20 s no painel e no mapa, 2 min nos trilhos); app e banco de linhas guardados no celular.

---

## 11. Fora do escopo (por enquanto)

- Roteamento completo com várias baldeações por todos os meios de transporte, como o Google Maps. O app cobre os padrões da seção 3.3.
- Posição dos trens em tempo real (não há fonte pública).
- Medir tamanho de fila ou lotação (não há fonte de dados).
- Publicação na Play Store.
- Uso por outras pessoas.

---

## 12. Pendências e perguntas em aberto

### Respondidas

- [x] Trem da Lapa até a Barra Funda: **Linha 8-Diamante**. Trecho de interesse da Linha 8: Lapa ↔ Presidente Altino.
- [x] Chegada na Lapa: **de trem ou de ônibus** (normalmente de ônibus).
- [x] Quando sugerir o plano alternativo: ganho de **pelo menos 20 min**; alerta com espera de **mais de 25 min** no ponto final.
- [x] Formato: **app web instalável (PWA)**.
- [x] Números das linhas (as 2 do trabalho até a Lapa, a de Vila Santa Maria e outras): **não precisam ser informados**. Aparecem na seleção pelo raio.
- [x] Raio de ação: padrão de **500 m**, ajustável até **1 km**, separado por endereço.
- [x] Fonte de status da **Linha 6-Laranja**: o serviço de situação das linhas do site da CPTM traz a Linha 6 (operadora Linha Uni), além da 8 e da 9.
- [x] Download do GTFS: **exige login** na área de desenvolvedores da SPTrans; não dá para automatizar sem a conta do usuário.
- [x] Liberação de acesso do ambiente de desenvolvimento: aprovada (ambiente `recb`).

### Definições do usuário

- [ ] Confirmar a leitura da rotina na seção 3.5 (serve de referência para os testes).
- [ ] Nome do app (provisório: **Trajetos**).

### Para colocar a etapa 1 em uso (passo a passo no LEIAME.md)

- [ ] Usuário cria conta no portal de desenvolvedores da SPTrans e gera o token (**não** colar o token no chat).
- [ ] Usuário baixa o GTFS na mesma área e converte (ou envia o `.zip` numa sessão do Claude Code para a conversão).
- [ ] Usuário cria conta gratuita na Cloudflare, liga o repositório e cadastra o token como segredo `OLHOVIVO_TOKEN`.
- [ ] Instalar o app no Galaxy A50 pelo Chrome ("Instalar app").

### A conferir com os dados reais

- [ ] Se o sentido 1 do Olho Vivo corresponde à direção 0 do GTFS (premissa do código).
- [ ] Se a fonte de status da CPTM aceita consultas vindas da Cloudflare (o site tem proteção anti-robô). Se não aceitar, o app usa o quadro do Metrô (sem 6, 8 e 9) e avisa.
- [ ] Se o GTFS da SPTrans traz as estações e as baldeações de metrô/trem. Se não trouxer, montar uma tabela própria (a rede de trilhos muda pouco).
- [ ] Rodar os critérios de validação da seção 5 com a rotina real.
- [ ] Levantar os **tempos médios de viagem** dos trechos de trilho: Lapa ↔ Barra Funda e Lapa ↔ Presidente Altino (Linha 8), e o trecho da Linha 9 até o trabalho.

### Observação

- Os endereços reais (Casa, Trabalho, amigos) e a estação do trabalho **não** serão registrados neste documento nem no código: o usuário os cadastra direto no app.

---

## 13. Histórico de decisões

| Data | Decisão |
|---|---|
| 14/12/2026 | App de uso pessoal inspirado no Bus Finder, com voz e cruzamento de linhas. |
| 14/12/2026 | O centro do app são os **destinos favoritos** (Casa e Trabalho, editáveis) e os **pontos de decisão** com planos. |
| 14/12/2026 | Incluir a **situação das linhas 1, 2, 3, 6, 8 e 9** do metrô/trem, e planos que combinam ônibus e trilhos. |
| 14/12/2026 | Para controlar a complexidade, o app **não** calcula rotas sozinho: avalia ao vivo os planos cadastrados. |
| 14/12/2026 | **Revisão:** além dos favoritos, o app aceita **viagem livre** para qualquer destino. Roteamento completo (estilo Google Maps) continua fora do escopo. |
| 14/12/2026 | Regra do plano alternativo: sugerir só com **ganho de pelo menos 20 min**; alerta quando a espera no ponto final passar de **25 min**. Ambos configuráveis. |
| 14/12/2026 | Tamanho de fila não é mensurável: o app organiza as opções e **o usuário decide**. |
| 14/12/2026 | Formato definido: **app web instalável (PWA)**. |
| 14/12/2026 | **Revisão:** as linhas **não são digitadas nem fixadas no código**. O usuário define um raio de ação em Casa e no Trabalho e escolhe as linhas a partir do banco de dados da SPTrans. O app calcula as conexões e sugere os pontos de decisão; depois de fixados, os planos viram os favoritos, editáveis a partir dos dados atualizados. |
| 14/12/2026 | O app **avisa quando as linhas escolhidas mudam** (extintas, novo trajeto, fora do raio) ou quando surge linha nova no raio. Nada é trocado sozinho. |
| 14/12/2026 | Padrões de conexão: ônibus, ônibus + ônibus, ônibus + trilhos, trilhos + ônibus e ônibus + trilhos + ônibus. Trocas dentro da rede de trilhos não contam como baldeação extra. |
| 14/12/2026 | A rotina atual (118Y, 211L, 148L, 978L, Linhas 8 e 9) passa a ser **referência de teste** da busca automática, não cadastro fixo. |
| 14/12/2026 | Raio de ação: padrão de **500 m**, ajustável até **1 km**, separado para cada endereço. |
| 14/12/2026 | **Etapa 1 implementada**: app instalável (Preact + Leaflet), servidor intermediário na Cloudflare (Workers, plano gratuito), conversor do GTFS e 46 testes automáticos. Nome provisório: **Trajetos**. |
| 14/12/2026 | Fonte de status dos trilhos: serviço de situação das linhas do site da CPTM (todas as linhas), com o quadro do Metrô como reserva. Status com mais de 15 min é tratado como indisponível. |
| 14/12/2026 | Pontos de decisão sugeridos ficam a pelo menos ~1,2 km do destino (para não sugerir um ponto onde ir a pé resolve) e pontos de corredor que repetem as mesmas linhas de um terminal maior não são sugeridos. |
