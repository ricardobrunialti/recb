// Tipos e utilitários da API Olho Vivo (SPTrans), v2.1.
// O app nunca fala direto com a SPTrans: tudo passa por /api/olhovivo no servidor intermediário.

export type VeiculoPrevisao = {
  /** prefixo do veículo */
  p: string | number;
  /** horário previsto de chegada, "HH:MM" */
  t: string;
  /** acessível a pessoas com deficiência */
  a: boolean;
  /** horário (UTC, ISO) da última posição do GPS */
  ta: string;
  py: number;
  px: number;
};

export type LinhaPrevisao = {
  /** letreiro completo, ex.: "8000-10" */
  c: string;
  /** código interno da linha num sentido */
  cl: number;
  /** sentido: 1 = ida (direção 0 do GTFS), 2 = volta (direção 1) */
  sl: 1 | 2;
  lt0: string;
  lt1: string;
  qv: number;
  vs: VeiculoPrevisao[];
};

export type RespostaPrevisaoParada = {
  hr: string;
  p: null | { cp: number; np: string; py: number; px: number; l: LinhaPrevisao[] };
};

export type LinhaBusca = {
  cl: number;
  lc: boolean;
  lt: string;
  sl: 1 | 2;
  tl: number;
  tp: string;
  ts: string;
};

export type VeiculoPosicao = { p: string | number; a: boolean; ta: string; py: number; px: number };
export type RespostaPosicaoLinha = { hr: string; vs: VeiculoPosicao[] };

/** Sentido Olho Vivo (1/2) a partir da direção do GTFS (0/1). A confirmar com os dados reais. */
export const slDaDirecao = (dir: 0 | 1): 1 | 2 => (dir === 0 ? 1 : 2);

/** "HH:MM" -> minutos desde a meia-noite. */
export function minutosDoDia(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm ?? '');
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Minutos entre o horário do servidor (`agora`) e o horário previsto (`previsto`),
 * tratando a virada da meia-noite. Negativo se já passou.
 */
export function minutosAte(agora: string, previsto: string): number | null {
  const a = minutosDoDia(agora);
  const b = minutosDoDia(previsto);
  if (a == null || b == null) return null;
  let d = b - a;
  if (d < -720) d += 1440;
  if (d > 720) d -= 1440;
  return d;
}

/** Soma minutos a "HH:MM". */
export function somarMinutos(hhmm: string, minutos: number): string {
  const base = minutosDoDia(hhmm) ?? 0;
  const t = (((base + Math.round(minutos)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** Idade da posição do GPS em minutos (a partir de "ta", em UTC). */
export function idadeGpsMin(ta: string, agoraMs = Date.now()): number | null {
  const t = Date.parse(ta);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.round((agoraMs - t) / 60000));
}

/** Separa o número da linha do GTFS ("8000-10") nas partes que a busca do Olho Vivo usa. */
export function partesDoNumero(numero: string): { lt: string; tl: number | null } {
  const m = /^(.+)-(\d+)$/.exec(numero.trim());
  return m ? { lt: m[1], tl: Number(m[2]) } : { lt: numero.trim(), tl: null };
}

/** Encontra o código interno (cl) da linha num sentido, a partir do resultado de /Linha/Buscar. */
export function codigoDaLinha(resultados: LinhaBusca[], numero: string, dir: 0 | 1): number | null {
  const { lt, tl } = partesDoNumero(numero);
  const sl = slDaDirecao(dir);
  const achado = resultados.find((r) => r.lt === lt && (tl == null || r.tl === tl) && r.sl === sl);
  return achado ? achado.cl : null;
}
