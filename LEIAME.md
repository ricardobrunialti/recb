# Trajetos (nome provisório)

App pessoal para escolher rápido o ônibus, o metrô e o trem em São Paulo. Os requisitos completos estão em [REQUISITOS.md](REQUISITOS.md).

**Etapa 1 (pronta):**

- Casa e Trabalho com raio de ação (500 m, até 1 km).
- Seleção de linhas pelo raio a partir do banco de linhas da SPTrans.
- Sugestão de pontos de decisão e painel que compara as linhas pela chegada estimada no destino.
- Mapa da linha ao vivo nos dois sentidos, com modo ponto final.
- Busca de linhas tolerante a erros e linhas favoritas.
- Situação das linhas de metrô e trem 1, 2, 3, 6, 8 e 9.

---

## Como colocar no ar (uma vez)

O app e o servidor intermediário rodam juntos na **Cloudflare**, no plano gratuito. Dá para fazer tudo pelo navegador do celular.

1. **Token da SPTrans.** Crie uma conta na [área de desenvolvedores da SPTrans](https://www.sptrans.com.br/desenvolvedores/) e gere o token da API Olho Vivo. Guarde-o; não mande por chat.
2. **Conta na Cloudflare.** Crie uma conta gratuita em [dash.cloudflare.com](https://dash.cloudflare.com).
3. **Ligar o repositório.**
   1. No painel, vá em *Workers & Pages → Create → Import a repository*, conecte o GitHub e escolha `ricardobrunialti/recb`.
   2. Escolha o ramo onde o código está.
   3. Deixe o *Build command* vazio e use `npx wrangler deploy` como *Deploy command*. O arquivo `wrangler.toml` já manda compilar o app antes de publicar.
4. **Guardar o token.** No Worker `recb`, vá em *Settings → Variables and Secrets → Add*. Escolha o tipo **Secret**, com nome `OLHOVIVO_TOKEN` e o token como valor.
5. **Testar.** Abra `https://recb.<seu-subdominio>.workers.dev/api/saude`. Deve aparecer `"tokenConfigurado":true`.
6. **Instalar no celular.** Abra o endereço do app no Chrome do Galaxy A50, toque no menu ⋮ e escolha **Instalar app** (ou *Adicionar à tela inicial*). Quando o app pedir, permita a localização.

> O endereço `workers.dev` é público. Quem descobrir o link consegue usar o app, mas não vê o token nem os seus dados: endereços, raios e planos ficam guardados só no seu celular.

## Banco de linhas (GTFS da SPTrans)

O app precisa do banco de linhas para a seleção pelo raio e para os pontos de decisão. Ele vem do GTFS da SPTrans, que só baixa com login na área de desenvolvedores.

1. Entre na área de desenvolvedores da SPTrans e baixe o arquivo GTFS (`.zip`).
2. Converta o arquivo no banco compacto do app:

   ```bash
   npm install
   npm run rede -- caminho/para/gtfs.zip
   ```

   Isso gera `app/public/data/rede.json`, `trajetos.json` e `versao.json`.
3. Faça commit desses arquivos e envie para o GitHub. A Cloudflare publica de novo sozinha, e o app baixa o banco novo na próxima vez que abrir.

Também dá para me mandar o `.zip` numa sessão do Claude Code, que eu faço a conversão e o commit.

O GTFS tem validade. O rodapé da tela inicial mostra até quando o banco vale e avisa quando vencer.

## Desenvolvimento

```bash
npm install
npm test             # testes (lógica, conversor do GTFS e servidor intermediário)
npm run build        # compila o app em dist/
npm run rede -- tests/fixtures/gtfs-exemplo --saida dist/data   # dados FICTÍCIOS para testar a tela
```

| Pasta | O que tem |
|---|---|
| `app/src/core/` | Lógica sem tela: raio, pontos de decisão, painel, busca, Olho Vivo, situação dos trilhos |
| `app/src/ui/` | Telas (Preact) e mapa (Leaflet + OpenStreetMap) |
| `app/public/` | Manifesto do app instalável, service worker, ícones e `data/` (banco de linhas) |
| `worker/` | Servidor intermediário (Cloudflare Worker): `/api/olhovivo/*`, `/api/trilhos/status`, `/api/saude` |
| `scripts/` | Conversor do GTFS e gerador de ícones |
| `tests/` | Testes e dados de exemplo **fictícios** (`tests/fixtures/gtfs-exemplo`) |

## Fontes de dados

| Fonte | Uso | Observação |
|---|---|---|
| API Olho Vivo (SPTrans) | Previsões de chegada e posição dos ônibus | Passa pelo servidor intermediário, que guarda o token |
| GTFS da SPTrans | Linhas, pontos, trajetos e tempos de viagem | Exige login para baixar |
| Situação das linhas, site da CPTM (`/cms-subway-lines-api/api/v1/lines/status`) | Status de todas as linhas, incluindo 6, 8 e 9 | Não é API oficial e pode mudar |
| "Direto do Metrô", site do Metrô | Reserva para as linhas 1 a 5, 15 e 17 | Usado se a fonte da CPTM falhar |
| OpenStreetMap | Mapa e busca de endereços | O texto do endereço buscado vai para o OpenStreetMap |

## Ainda a confirmar com dados reais

- **Sentido das linhas.** O app supõe que o sentido 1 do Olho Vivo é a direção 0 do GTFS. Isso precisa ser conferido com o token e o GTFS reais (está em `app/src/core/olhovivo.ts`, função `slDaDirecao`).
- **Status das linhas a partir da Cloudflare.** O site da CPTM fica atrás de uma proteção anti-robô. Se ela bloquear o servidor da Cloudflare, o app usa o quadro do Metrô, que não tem as linhas 6, 8 e 9, e avisa a fonte usada.
- **Estações de metrô e trem.** Se o GTFS da SPTrans não trouxer as estações, a lista "Metrô e trem por perto" fica vazia até montarmos uma tabela própria.
