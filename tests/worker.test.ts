import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tratar, _reiniciar, type Env } from '../worker/index';
import { ClienteOlhoVivo, extrairCookies } from '../worker/olhovivo';
import { lerCptm, lerMetro, consultarTrilhos, URL_CPTM, URL_METRO } from '../worker/trilhos';

const fixture = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8');

/** Simula a API Olho Vivo: aceita o token "certo" e exige o cookie nas consultas. */
function sptransFalsa(opcoes: { expirarPrimeira?: boolean } = {}) {
  let logins = 0;
  let expirou = false;
  const chamadas: string[] = [];
  const buscar = vi.fn(async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    chamadas.push(`${init?.method ?? 'GET'} ${url}`);
    if (url.includes('/Login/Autenticar')) {
      logins++;
      const ok = url.endsWith('token=certo');
      const h = new Headers();
      if (ok) h.append('Set-Cookie', `apiCredentials=sessao${logins}; path=/; HttpOnly`);
      return new Response(ok ? 'true' : 'false', { status: 200, headers: h });
    }
    const cookie = new Headers(init?.headers).get('Cookie') ?? '';
    if (!cookie.startsWith('apiCredentials=')) return new Response('{"Message":"Authorization has been denied"}', { status: 401 });
    if (opcoes.expirarPrimeira && !expirou) {
      expirou = true;
      return new Response('', { status: 401 });
    }
    return new Response(JSON.stringify({ url, cookie }), { status: 200 });
  });
  return { buscar: buscar as unknown as typeof fetch, chamadas, logins: () => logins };
}

const env = (token?: string): Env => ({
  OLHOVIVO_TOKEN: token,
  ASSETS: { fetch: async () => new Response('arquivo do app') } as unknown as Fetcher,
});

beforeEach(() => _reiniciar());

describe('Olho Vivo', () => {
  it('faz login com POST e corpo vazio, e reaproveita a sessão', async () => {
    const s = sptransFalsa();
    const c = new ClienteOlhoVivo('certo', s.buscar);
    const r1 = (await c.consultar('Linha/Buscar', new URLSearchParams({ termosBusca: '8000' }))) as { url: string; cookie: string };
    await c.consultar('Previsao/Parada', new URLSearchParams({ codigoParada: '123' }));
    expect(s.logins()).toBe(1);
    expect(s.chamadas[0]).toMatch(/^POST .*\/v2\.1\/Login\/Autenticar\?token=certo$/);
    expect(r1.url).toBe('https://api.olhovivo.sptrans.com.br/v2.1/Linha/Buscar?termosBusca=8000');
    expect(r1.cookie).toBe('apiCredentials=sessao1');
  });

  it('refaz o login uma vez quando a sessão expira', async () => {
    const s = sptransFalsa({ expirarPrimeira: true });
    const c = new ClienteOlhoVivo('certo', s.buscar);
    const r = (await c.consultar('Posicao/Linha', new URLSearchParams({ codigoLinha: '33' }))) as { cookie: string };
    expect(s.logins()).toBe(2);
    expect(r.cookie).toBe('apiCredentials=sessao2');
  });

  it('descarta parâmetros que não são da API', async () => {
    const s = sptransFalsa();
    const c = new ClienteOlhoVivo('certo', s.buscar);
    const r = (await c.consultar('Linha/Buscar', new URLSearchParams({ termosBusca: 'lapa', token: 'x', abc: '1' }))) as { url: string };
    expect(r.url).toBe('https://api.olhovivo.sptrans.com.br/v2.1/Linha/Buscar?termosBusca=lapa');
  });

  it('bloqueia consultas fora da lista', async () => {
    const r = await tratar(new Request('https://app.exemplo/api/olhovivo/Login/Autenticar?token=x'), env('certo'), sptransFalsa().buscar);
    expect(r.status).toBe(404);
  });

  it('avisa quando o token não está configurado', async () => {
    const r = await tratar(new Request('https://app.exemplo/api/olhovivo/Linha/Buscar?termosBusca=1'), env(undefined), sptransFalsa().buscar);
    expect(r.status).toBe(503);
    expect(((await r.json()) as { erro: string }).erro).toMatch(/Token/);
  });

  it('avisa quando o token é recusado', async () => {
    const r = await tratar(new Request('https://app.exemplo/api/olhovivo/Linha/Buscar?termosBusca=1'), env('errado'), sptransFalsa().buscar);
    expect(r.status).toBe(502);
  });

  it('repassa a consulta pelo servidor', async () => {
    const r = await tratar(new Request('https://app.exemplo/api/olhovivo/Previsao/Parada?codigoParada=42'), env('certo'), sptransFalsa().buscar);
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(((await r.json()) as { url: string }).url).toContain('/Previsao/Parada?codigoParada=42');
  });

  it('junta vários Set-Cookie', () => {
    const h = new Headers();
    h.append('Set-Cookie', 'a=1; path=/');
    h.append('Set-Cookie', 'b=2; HttpOnly');
    expect(extrairCookies(h)).toBe('a=1; b=2');
  });
});

describe('situação dos trilhos', () => {
  it('lê a resposta da CPTM (todas as linhas, inclusive 6, 8 e 9)', () => {
    const linhas = lerCptm(JSON.parse(fixture('cptm-status.json')));
    const n = (x: number) => linhas.find((l) => l.numero === x)!;
    expect(linhas.map((l) => l.numero)).toEqual(expect.arrayContaining([1, 2, 3, 6, 8, 9]));
    expect(n(1)).toMatchObject({ nome: 'Azul', operadora: 'Metrô', categoria: 'normal' });
    expect(n(6)).toMatchObject({ nome: 'Laranja', operadora: 'Linha Uni', categoria: 'encerrada' });
    expect(n(9)).toMatchObject({ nome: 'Esmeralda', operadora: 'ViaMobilidade', situacao: 'Maiores Intervalos', categoria: 'atencao' });
    expect(n(9).descricao).toContain('Paese');
  });

  it('lê o quadro do Metrô', () => {
    const linhas = lerMetro(fixture('metro-direto.html'));
    expect(linhas.map((l) => l.numero)).toEqual([1, 2, 3, 4, 5, 15, 17]);
    expect(linhas[0]).toMatchObject({ nome: 'Azul', situacao: 'Operação Normal', categoria: 'normal', operadora: 'Metrô' });
    expect(linhas[4].operadora).toBe('ViaMobilidade');
  });

  it('usa o Metrô como reserva se a CPTM falhar', async () => {
    const buscar = (async (u: RequestInfo | URL) =>
      String(u) === URL_CPTM ? new Response('bloqueado', { status: 403 }) : new Response(fixture('metro-direto.html'))) as typeof fetch;
    const r = await consultarTrilhos(buscar);
    expect(r.fonte).toMatch(/Metrô/);
    expect(r.linhas.some((l) => l.numero === 9)).toBe(false);
  });

  it('responde erro (e não dado velho) quando nenhuma fonte funciona', async () => {
    const buscar = (async () => new Response('fora do ar', { status: 500 })) as typeof fetch;
    const r = await tratar(new Request('https://app.exemplo/api/trilhos/status'), env('certo'), buscar);
    expect(r.status).toBe(502);
  });

  it('endpoint devolve as linhas com horário da consulta', async () => {
    const buscar = (async (u: RequestInfo | URL) =>
      String(u) === URL_CPTM ? new Response(fixture('cptm-status.json')) : new Response('', { status: 500 })) as typeof fetch;
    const r = await tratar(new Request('https://app.exemplo/api/trilhos/status'), env('certo'), buscar);
    const dado = (await r.json()) as { linhas: unknown[]; consultadoEm: string };
    expect(r.status).toBe(200);
    expect(dado.linhas.length).toBeGreaterThan(10);
    expect(Date.parse(dado.consultadoEm)).not.toBeNaN();
    expect(URL_METRO).toContain('direto-metro');
  });
});

describe('arquivos do app', () => {
  it('caminhos fora de /api vão para os arquivos estáticos', async () => {
    const r = await tratar(new Request('https://app.exemplo/'), env('certo'));
    expect(await r.text()).toBe('arquivo do app');
  });
});
