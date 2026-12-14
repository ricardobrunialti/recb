import { distancia, type Ponto } from './geo';

/** Formato do arquivo data/rede.json (gerado por scripts/gtfs-para-rede.mjs). */
export type RedeBruta = {
  versao: number;
  geradoEm: string;
  fonte: string;
  validade: { inicio: string | null; fim: string | null } | null;
  paradas: { id: string[]; nome: string[]; lat: number[]; lon: number[]; trilho: number[] };
  linhas: LinhaBruta[];
};

export type SentidoBruto = {
  dir: 0 | 1;
  destino: string;
  /** Índices em `paradas`, na ordem da viagem. */
  paradas: number[];
  /** Minutos acumulados desde a primeira parada. */
  min: number[];
};

export type LinhaBruta = {
  id: string;
  numero: string;
  nome: string;
  tipo: number;
  cor: string | null;
  sentidos: SentidoBruto[];
};

export type Parada = { idx: number; id: string; nome: string; lat: number; lon: number; trilho: boolean };

/** Passagem de uma linha por uma parada: linha, sentido e posição na sequência. */
export type Passagem = { linha: number; sentido: number; pos: number };

const TIPOS_TRILHO = new Set([0, 1, 2, 12]);
export const ehTrilho = (l: LinhaBruta) => TIPOS_TRILHO.has(l.tipo);

const TAM_CELULA = 0.005; // graus (~550 m)

/** Rede com índices para consultas rápidas no celular. */
export class Rede {
  readonly bruta: RedeBruta;
  readonly linhas: LinhaBruta[];
  private readonly porId = new Map<string, number>();
  private readonly paradaPorId = new Map<string, number>();
  private readonly grade = new Map<string, number[]>();
  /** Para cada parada, as linhas/sentidos que passam por ela. */
  readonly passagens: Passagem[][];

  constructor(bruta: RedeBruta) {
    this.bruta = bruta;
    this.linhas = bruta.linhas;
    bruta.linhas.forEach((l, i) => this.porId.set(l.id, i));
    const n = bruta.paradas.id.length;
    this.passagens = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) {
      this.paradaPorId.set(bruta.paradas.id[i], i);
      const chave = this.celula(bruta.paradas.lat[i] / 1e5, bruta.paradas.lon[i] / 1e5);
      let lista = this.grade.get(chave);
      if (!lista) this.grade.set(chave, (lista = []));
      lista.push(i);
    }
    bruta.linhas.forEach((l, li) =>
      l.sentidos.forEach((s, si) => s.paradas.forEach((p, pos) => this.passagens[p].push({ linha: li, sentido: si, pos }))),
    );
  }

  private celula(lat: number, lon: number) {
    return `${Math.floor(lat / TAM_CELULA)}:${Math.floor(lon / TAM_CELULA)}`;
  }

  parada(idx: number): Parada {
    const p = this.bruta.paradas;
    return { idx, id: p.id[idx], nome: p.nome[idx], lat: p.lat[idx] / 1e5, lon: p.lon[idx] / 1e5, trilho: p.trilho[idx] === 1 };
  }

  indiceParada(id: string): number | undefined {
    return this.paradaPorId.get(String(id));
  }

  ponto(idx: number): Ponto {
    return { lat: this.bruta.paradas.lat[idx] / 1e5, lon: this.bruta.paradas.lon[idx] / 1e5 };
  }

  indiceLinha(id: string): number | undefined {
    return this.porId.get(id);
  }

  linha(id: string): LinhaBruta | undefined {
    const i = this.porId.get(id);
    return i == null ? undefined : this.linhas[i];
  }

  /** Paradas a até `raio` metros do ponto, com a distância, da mais perto para a mais longe. */
  paradasPerto(centro: Ponto, raio: number): { idx: number; distancia: number }[] {
    const dLat = raio / 110540;
    const dLon = raio / (111320 * Math.cos((centro.lat * Math.PI) / 180));
    const [l0, l1] = [Math.floor((centro.lat - dLat) / TAM_CELULA), Math.floor((centro.lat + dLat) / TAM_CELULA)];
    const [o0, o1] = [Math.floor((centro.lon - dLon) / TAM_CELULA), Math.floor((centro.lon + dLon) / TAM_CELULA)];
    const saida: { idx: number; distancia: number }[] = [];
    for (let a = l0; a <= l1; a++) {
      for (let b = o0; b <= o1; b++) {
        for (const idx of this.grade.get(`${a}:${b}`) ?? []) {
          const d = distancia(centro, this.ponto(idx));
          if (d <= raio) saida.push({ idx, distancia: d });
        }
      }
    }
    return saida.sort((x, y) => x.distancia - y.distancia);
  }

  /** Quantas linhas diferentes (todas da rede) passam a até `raio` metros: mede o "tamanho" de um ponto. */
  linhasDistintasPerto(centro: Ponto, raio: number): number {
    const ids = new Set<number>();
    for (const { idx } of this.paradasPerto(centro, raio)) this.passagens[idx].forEach((p) => ids.add(p.linha));
    return ids.size;
  }
}

/** Situação do banco de linhas: data de geração e validade. */
export function resumoValidade(r: RedeBruta, hoje = new Date()): { vencido: boolean; texto: string } {
  const fim = r.validade?.fim;
  if (!fim || fim.length !== 8) return { vencido: false, texto: 'validade não informada' };
  const data = new Date(Number(fim.slice(0, 4)), Number(fim.slice(4, 6)) - 1, Number(fim.slice(6, 8)), 23, 59);
  const txt = `${fim.slice(6, 8)}/${fim.slice(4, 6)}/${fim.slice(0, 4)}`;
  return data < hoje ? { vencido: true, texto: `vencido em ${txt}` } : { vencido: false, texto: `válido até ${txt}` };
}
