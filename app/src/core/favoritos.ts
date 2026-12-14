import type { Ponto } from './geo';

export const RAIO_PADRAO = 500;
export const RAIO_MINIMO = 100;
export const RAIO_MAXIMO = 1000;

/** Uma opção do plano: uma linha num sentido, embarcando e desembarcando em paradas definidas. */
export type OpcaoPlano = {
  linha: string;
  sentido: 0 | 1;
  /** id da parada de embarque (no ponto de decisão) */
  embarque: string;
  /** id da parada de desembarque (dentro do raio do destino) */
  desembarque: string;
};

export type PontoDecisao = {
  id: string;
  nome: string;
  centro: Ponto;
  /** Plano principal: as linhas candidatas, comparadas lado a lado no painel. */
  opcoes: OpcaoPlano[];
};

export type Favorito = {
  id: string;
  nome: string;
  /** Texto do endereço, só para exibição. Fica apenas no celular. */
  endereco: string;
  ponto: Ponto;
  raio: number;
  /** Linhas escolhidas na seleção pelo raio (ids do banco de linhas). */
  linhas: string[];
  pontosDecisao: PontoDecisao[];
};

export type Configuracao = {
  versao: 1;
  favoritos: Favorito[];
  linhasFavoritas: string[];
  /** Linhas de metrô/trem exibidas no painel de situação. */
  linhasTrilho: number[];
};

export const LINHAS_TRILHO_PADRAO = [1, 2, 3, 6, 8, 9];

export function configuracaoInicial(): Configuracao {
  return { versao: 1, favoritos: [], linhasFavoritas: [], linhasTrilho: LINHAS_TRILHO_PADRAO.slice() };
}

export const FAVORITOS_FIXOS = [
  { id: 'casa', nome: 'Casa' },
  { id: 'trabalho', nome: 'Trabalho' },
] as const;

export function limitarRaio(r: number): number {
  if (!Number.isFinite(r)) return RAIO_PADRAO;
  return Math.min(RAIO_MAXIMO, Math.max(RAIO_MINIMO, Math.round(r / 50) * 50));
}

/** Valida e completa uma configuração lida do armazenamento (pode estar incompleta ou corrompida). */
export function normalizarConfiguracao(dado: unknown): Configuracao {
  const base = configuracaoInicial();
  if (!dado || typeof dado !== 'object') return base;
  const d = dado as Partial<Configuracao>;
  const favoritos = Array.isArray(d.favoritos)
    ? d.favoritos
        .filter((f): f is Favorito => !!f && typeof f.id === 'string' && !!f.ponto && Number.isFinite(f.ponto.lat))
        .map((f) => ({
          ...f,
          nome: String(f.nome || f.id),
          endereco: String(f.endereco || ''),
          raio: limitarRaio(f.raio),
          linhas: Array.isArray(f.linhas) ? f.linhas.map(String) : [],
          pontosDecisao: Array.isArray(f.pontosDecisao) ? f.pontosDecisao : [],
        }))
    : [];
  return {
    versao: 1,
    favoritos,
    linhasFavoritas: Array.isArray(d.linhasFavoritas) ? d.linhasFavoritas.map(String) : [],
    linhasTrilho: Array.isArray(d.linhasTrilho) && d.linhasTrilho.length ? d.linhasTrilho.map(Number) : base.linhasTrilho,
  };
}
