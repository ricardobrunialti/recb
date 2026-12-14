// Repasse para a API Olho Vivo da SPTrans.
// O login é por cookie: POST /Login/Autenticar?token=... devolve `true` e um cookie de sessão.

export const BASE_OLHOVIVO = 'https://api.olhovivo.sptrans.com.br/v2.1';

/** Só estas consultas (de leitura) podem passar pelo servidor. */
export const CAMINHOS_PERMITIDOS = new Set([
  'Linha/Buscar',
  'Linha/BuscarLinhaSentido',
  'Parada/Buscar',
  'Parada/BuscarParadasPorLinha',
  'Posicao/Linha',
  'Previsao',
  'Previsao/Parada',
  'Previsao/Linha',
]);

const PARAMETROS_PERMITIDOS = new Set(['termosBusca', 'sentido', 'codigoLinha', 'codigoParada']);
/** O cookie da SPTrans dura horas; renovamos antes por segurança. */
const VALIDADE_SESSAO_MS = 60 * 60 * 1000;

type Sessao = { cookie: string; criadaEm: number };

export class ErroOlhoVivo extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export class ClienteOlhoVivo {
  private sessao: Sessao | null = null;
  private login: Promise<Sessao> | null = null;

  constructor(
    private readonly token: string | undefined,
    private readonly buscar: typeof fetch = fetch,
    private readonly agora: () => number = Date.now,
  ) {}

  private async autenticar(): Promise<Sessao> {
    if (!this.token) throw new ErroOlhoVivo('Token da SPTrans não configurado no servidor (OLHOVIVO_TOKEN).', 503);
    const r = await this.buscar(`${BASE_OLHOVIVO}/Login/Autenticar?token=${encodeURIComponent(this.token)}`, {
      method: 'POST',
      body: '',
      headers: { 'Content-Length': '0' },
    });
    const texto = (await r.text()).trim();
    if (!r.ok || texto !== 'true') throw new ErroOlhoVivo('A SPTrans recusou o token (login falhou).', 502);
    const cookie = extrairCookies(r.headers);
    if (!cookie) throw new ErroOlhoVivo('A SPTrans não devolveu o cookie de sessão.', 502);
    return { cookie, criadaEm: this.agora() };
  }

  private async obterSessao(forcar = false): Promise<Sessao> {
    if (!forcar && this.sessao && this.agora() - this.sessao.criadaEm < VALIDADE_SESSAO_MS) return this.sessao;
    if (!this.login) {
      this.login = this.autenticar().finally(() => {
        this.login = null;
      });
    }
    this.sessao = await this.login;
    return this.sessao;
  }

  /** Faz uma consulta GET; refaz o login uma vez se a sessão tiver expirado (401). */
  async consultar(caminho: string, parametros: URLSearchParams): Promise<unknown> {
    if (!CAMINHOS_PERMITIDOS.has(caminho)) throw new ErroOlhoVivo('Consulta não permitida.', 404);
    const qs = new URLSearchParams();
    for (const [k, v] of parametros) if (PARAMETROS_PERMITIDOS.has(k)) qs.set(k, v);
    const url = `${BASE_OLHOVIVO}/${caminho}${qs.size ? `?${qs}` : ''}`;
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      const sessao = await this.obterSessao(tentativa > 0);
      const r = await this.buscar(url, { headers: { Cookie: sessao.cookie, Accept: 'application/json' } });
      if (r.status === 401) {
        this.sessao = null;
        continue;
      }
      if (!r.ok) throw new ErroOlhoVivo(`A SPTrans respondeu ${r.status}.`, 502);
      return r.json();
    }
    throw new ErroOlhoVivo('A SPTrans recusou a sessão mesmo após novo login.', 502);
  }
}

/** Junta os cookies de Set-Cookie no formato do cabeçalho Cookie ("nome=valor; nome2=valor2"). */
export function extrairCookies(headers: Headers): string {
  const h = headers as Headers & { getSetCookie?: () => string[] };
  const lista = typeof h.getSetCookie === 'function' ? h.getSetCookie() : [headers.get('set-cookie') ?? ''];
  return lista
    .flatMap((c) => c.split(/,(?=\s*[A-Za-z0-9_.-]+=)/))
    .map((c) => c.split(';')[0].trim())
    .filter((c) => c.includes('='))
    .join('; ');
}
