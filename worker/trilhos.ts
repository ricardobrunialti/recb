// Situação das linhas de metrô e trem.
// Fonte principal: o mesmo serviço que alimenta o quadro "Situação das linhas" do site da CPTM
// (traz todas as linhas: Metrô, CPTM e concessionárias, incluindo 6, 8 e 9).
// Reserva: o quadro "Direto do Metrô" do site do Metrô (só linhas 1, 2, 3, 4, 5, 15 e 17).

import { categorizar, type RespostaTrilhos, type SituacaoLinha } from '../app/src/core/trilhos';

export const URL_CPTM = 'https://www.cptm.sp.gov.br/cms-subway-lines-api/api/v1/lines/status';
export const URL_METRO = 'https://www.metro.sp.gov.br/wp-content/themes/metrosp/direto-metro.php?embed=1';

const CABECALHOS = {
  'User-Agent': 'Mozilla/5.0 (compatible; recb-app-pessoal/0.1)',
  Accept: 'application/json, text/html;q=0.9',
};

type LinhaCptm = { id: number; name: string; status: string; description?: string; company?: string };
type RespostaCptm = Record<string, LinhaCptm[] | unknown>;

/** Converte a resposta da CPTM no formato do app. */
export function lerCptm(dado: RespostaCptm): SituacaoLinha[] {
  const linhas: SituacaoLinha[] = [];
  for (const grupo of ['metro', 'cptm', 'concedidas']) {
    const lista = dado[grupo];
    if (!Array.isArray(lista)) continue;
    for (const l of lista as LinhaCptm[]) {
      if (typeof l?.id !== 'number') continue;
      const situacao = String(l.status ?? '').trim();
      linhas.push({
        numero: l.id,
        nome: String(l.name ?? ''),
        operadora: nomeOperadora(String(l.company ?? '')),
        situacao,
        categoria: categorizar(situacao),
        descricao: String(l.description ?? '').replace(/\r\n/g, '\n').trim(),
      });
    }
  }
  if (!linhas.length) throw new Error('Resposta da CPTM sem linhas.');
  return linhas.sort((a, b) => a.numero - b.numero);
}

function nomeOperadora(c: string): string {
  if (/^metro$/i.test(c)) return 'Metrô';
  return c.replace(/^ViaMobilidade.*$/i, 'ViaMobilidade');
}

const decodificar = (t: string) =>
  t
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();

/** Lê o quadro "Direto do Metrô" (HTML). */
export function lerMetro(html: string): SituacaoLinha[] {
  const linhas: SituacaoLinha[] = [];
  const itens = html.split(/<li[^>]*class="[^"]*\blinha\b[^"]*"[^>]*>/).slice(1);
  for (const item of itens) {
    const numero = Number(/class="linha-numero"[^>]*>\s*(\d+)\s*</.exec(item)?.[1]);
    const nome = /class="linha-nome"[^>]*>([^<]*)</.exec(item)?.[1] ?? '';
    const situacao = /class="linha-situacao"[^>]*>([^<]*)</.exec(item)?.[1] ?? '';
    const operadora = /title="\[([^\]]+)\]/.exec(item)?.[1] ?? '';
    if (!Number.isFinite(numero)) continue;
    const s = decodificar(situacao);
    linhas.push({
      numero,
      nome: decodificar(nome),
      operadora: decodificar(operadora),
      situacao: s,
      categoria: categorizar(s),
      descricao: '',
    });
  }
  if (!linhas.length) throw new Error('Quadro do Metrô sem linhas.');
  return linhas;
}

/** Consulta as fontes, da principal para a reserva. */
export async function consultarTrilhos(buscar: typeof fetch = fetch, agora = () => new Date()): Promise<RespostaTrilhos> {
  const erros: string[] = [];
  try {
    const r = await buscar(URL_CPTM, { headers: CABECALHOS });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const linhas = lerCptm((await r.json()) as RespostaCptm);
    return { linhas, consultadoEm: agora().toISOString(), fonte: 'CPTM (situação das linhas)' };
  } catch (e) {
    erros.push(`CPTM: ${(e as Error).message}`);
  }
  try {
    const r = await buscar(URL_METRO, { headers: CABECALHOS });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const linhas = lerMetro(await r.text());
    return { linhas, consultadoEm: agora().toISOString(), fonte: 'Metrô (Direto do Metrô) — sem as linhas 6, 8 e 9' };
  } catch (e) {
    erros.push(`Metrô: ${(e as Error).message}`);
  }
  throw new Error(`Nenhuma fonte de situação disponível. ${erros.join(' | ')}`);
}
