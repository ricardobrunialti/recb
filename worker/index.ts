// Servidor intermediário do app (Cloudflare Workers).
//   /api/olhovivo/<consulta>  -> API Olho Vivo da SPTrans (com o token guardado aqui)
//   /api/trilhos/status       -> situação das linhas de metrô e trem
//   qualquer outro caminho    -> arquivos do app (pasta dist)

import { ClienteOlhoVivo, ErroOlhoVivo } from './olhovivo';
import { consultarTrilhos } from './trilhos';
import type { RespostaTrilhos } from '../app/src/core/trilhos';

export interface Env {
  ASSETS: Fetcher;
  /** Token da API Olho Vivo (segredo cadastrado no painel da Cloudflare). */
  OLHOVIVO_TOKEN?: string;
}

let cliente: ClienteOlhoVivo | null = null;
let tokenDoCliente: string | undefined;
let cacheTrilhos: { dado: RespostaTrilhos; em: number } | null = null;
const CACHE_TRILHOS_MS = 60 * 1000;

const json = (dado: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(dado), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

export async function tratar(request: Request, env: Env, buscar: typeof fetch = fetch): Promise<Response> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (request.method !== 'GET') return json({ erro: 'Método não permitido.' }, 405);

  if (url.pathname.startsWith('/api/olhovivo/')) {
    if (!cliente || tokenDoCliente !== env.OLHOVIVO_TOKEN) {
      cliente = new ClienteOlhoVivo(env.OLHOVIVO_TOKEN, buscar);
      tokenDoCliente = env.OLHOVIVO_TOKEN;
    }
    const caminho = decodeURIComponent(url.pathname.slice('/api/olhovivo/'.length));
    try {
      return json(await cliente.consultar(caminho, url.searchParams));
    } catch (e) {
      const status = e instanceof ErroOlhoVivo ? e.status : 502;
      return json({ erro: (e as Error).message }, status);
    }
  }

  if (url.pathname === '/api/trilhos/status') {
    if (cacheTrilhos && Date.now() - cacheTrilhos.em < CACHE_TRILHOS_MS) return json(cacheTrilhos.dado);
    try {
      const dado = await consultarTrilhos(buscar);
      cacheTrilhos = { dado, em: Date.now() };
      return json(dado);
    } catch (e) {
      return json({ erro: (e as Error).message }, 502);
    }
  }

  if (url.pathname === '/api/saude') {
    return json({ ok: true, tokenConfigurado: !!env.OLHOVIVO_TOKEN });
  }

  return json({ erro: 'Caminho desconhecido.' }, 404);
}

export default {
  fetch: (request: Request, env: Env) => tratar(request, env),
} satisfies ExportedHandler<Env>;

/** Só para testes: limpa o estado guardado entre requisições. */
export function _reiniciar() {
  cliente = null;
  tokenDoCliente = undefined;
  cacheTrilhos = null;
}
