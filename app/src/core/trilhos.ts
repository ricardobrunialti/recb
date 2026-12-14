// Situação das linhas de metrô e trem, no formato que o servidor intermediário devolve em /api/trilhos/status.

export type CategoriaSituacao = 'normal' | 'atencao' | 'paralisada' | 'encerrada' | 'desconhecida';

export type SituacaoLinha = {
  numero: number;
  nome: string;
  operadora: string;
  /** texto original da fonte, ex.: "Velocidade Reduzida" */
  situacao: string;
  categoria: CategoriaSituacao;
  descricao: string;
};

export type RespostaTrilhos = {
  linhas: SituacaoLinha[];
  /** quando a fonte foi consultada (ISO) */
  consultadoEm: string;
  fonte: string;
};

/** Classifica o texto da situação em uma categoria. */
export function categorizar(situacao: string): CategoriaSituacao {
  const s = situacao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!s.trim()) return 'desconhecida';
  if (/paralisad|interrompid|suspens/.test(s)) return 'paralisada';
  if (/encerrad|fechad/.test(s)) return 'encerrada';
  if (/normal/.test(s)) return 'normal';
  if (/reduzid|intervalo|parcial|transitori|atras|lentid|diferenciad|especial|alterad/.test(s)) return 'atencao';
  return 'atencao';
}

export const CORES_LINHAS: Record<number, string> = {
  1: '#0455a1',
  2: '#007e5e',
  3: '#ee372f',
  4: '#fed304',
  5: '#9b3894',
  6: '#fe8b00',
  7: '#ca016b',
  8: '#97a098',
  9: '#01a9a7',
  10: '#049fc3',
  11: '#f04e23',
  12: '#083e89',
  13: '#00b352',
  15: '#868d91',
  17: '#d2a612',
};

/** Resposta velha demais é tratada como indisponível (nunca mostrar dado antigo como atual). */
export const VALIDADE_STATUS_MIN = 15;

export function statusVencido(r: RespostaTrilhos, agoraMs = Date.now()): boolean {
  const t = Date.parse(r.consultadoEm);
  return Number.isNaN(t) || agoraMs - t > VALIDADE_STATUS_MIN * 60000;
}
