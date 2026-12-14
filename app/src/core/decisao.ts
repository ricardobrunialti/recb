import { distancia, type Ponto } from './geo';
import type { OpcaoPlano } from './favoritos';
import { ehTrilho, type Rede } from './rede';

/** Distância máxima entre paradas de um mesmo ponto de decisão (ex.: plataformas de um terminal). */
export const RAIO_AGRUPAMENTO = 300;
/** Distância mínima entre dois pontos de decisão sugeridos. */
const AFASTAMENTO_SUGESTOES = 800;
/** Pontos de embarque precisam estar além do raio do destino mais esta folga... */
const FOLGA_DESTINO = 300;
/** ...e longe o bastante para que ir a pé não seja uma alternativa óbvia (~20 min a pé). */
const DISTANCIA_MINIMA_DESTINO = 1200;

export type SugestaoDecisao = {
  nome: string;
  centro: Ponto;
  /** Paradas do agrupamento (ids). */
  paradas: string[];
  opcoes: OpcaoPlano[];
  /** Quantas linhas da rede inteira passam ali: terminais e estações têm número alto. */
  tamanho: number;
  /** Há estação de metrô/trem a poucos passos. */
  temTrilho: boolean;
};

type Candidata = {
  parada: number;
  linha: number;
  sentido: number;
  pos: number;
  posDesembarque: number;
};

/**
 * Sugere pontos de decisão para chegar a um destino usando as linhas escolhidas:
 * lugares (fora do raio do destino) onde várias dessas linhas passam juntas, no sentido do destino.
 */
export function sugerirPontosDeDecisao(
  rede: Rede,
  destino: { ponto: Ponto; raio: number },
  linhasEscolhidas: string[],
  maximo = 5,
): SugestaoDecisao[] {
  const candidatas: Candidata[] = [];
  for (const id of linhasEscolhidas) {
    const li = rede.indiceLinha(id);
    if (li == null) continue;
    rede.linhas[li].sentidos.forEach((s, si) => {
      // parada de desembarque: a mais próxima do destino, dentro do raio
      let h = -1;
      let melhor = Infinity;
      s.paradas.forEach((p, pos) => {
        const d = distancia(destino.ponto, rede.ponto(p));
        if (d <= destino.raio && d < melhor) {
          melhor = d;
          h = pos;
        }
      });
      if (h <= 0) return;
      for (let pos = 0; pos < h; pos++) {
        const p = s.paradas[pos];
        const longe = Math.max(destino.raio + FOLGA_DESTINO, DISTANCIA_MINIMA_DESTINO);
        if (distancia(destino.ponto, rede.ponto(p)) < longe) continue;
        if (s.min[h] - s.min[pos] < 1) continue;
        candidatas.push({ parada: p, linha: li, sentido: si, pos, posDesembarque: h });
      }
    });
  }
  if (!candidatas.length) return [];

  const centros = [...new Set(candidatas.map((c) => c.parada))];
  const avaliar = (centro: number) => {
    const pc = rede.ponto(centro);
    // para cada linha, a candidata mais próxima do centro (dentro do agrupamento)
    const porLinha = new Map<number, { c: Candidata; d: number }>();
    for (const c of candidatas) {
      const d = distancia(pc, rede.ponto(c.parada));
      if (d > RAIO_AGRUPAMENTO) continue;
      const atual = porLinha.get(c.linha);
      const viagem = (x: Candidata) => {
        const s = rede.linhas[x.linha].sentidos[x.sentido];
        return s.min[x.posDesembarque] - s.min[x.pos];
      };
      if (!atual || d < atual.d - 1 || (Math.abs(d - atual.d) <= 1 && viagem(c) < viagem(atual.c))) {
        porLinha.set(c.linha, { c, d });
      }
    }
    return porLinha;
  };

  type Pontuada = { centro: number; porLinha: Map<number, { c: Candidata; d: number }>; tamanho: number; temTrilho: boolean; nota: number };
  const pontuadas: Pontuada[] = centros.map((centro) => {
    const porLinha = avaliar(centro);
    const pc = rede.ponto(centro);
    const tamanho = rede.linhasDistintasPerto(pc, RAIO_AGRUPAMENTO);
    const temTrilho = rede.paradasPerto(pc, 400).some(({ idx }) => rede.parada(idx).trilho);
    const somaDist = [...porLinha.values()].reduce((s, x) => s + x.d, 0);
    // prioridade: nº de linhas escolhidas; depois o tamanho do lugar (terminal/estação); depois o quão compacto é
    const nota = porLinha.size * 1e6 + (tamanho + (temTrilho ? 50 : 0)) * 1e3 - somaDist / 10;
    return { centro, porLinha, tamanho, temTrilho, nota };
  });
  pontuadas.sort((a, b) => b.nota - a.nota);

  const minimoLinhas = pontuadas.some((p) => p.porLinha.size >= 2) ? 2 : 1;
  const escolhidas: Pontuada[] = [];
  for (const p of pontuadas) {
    if (escolhidas.length >= maximo) break;
    if (p.porLinha.size < minimoLinhas) break;
    const pc = rede.ponto(p.centro);
    if (escolhidas.some((e) => distancia(pc, rede.ponto(e.centro)) < AFASTAMENTO_SUGESTOES)) continue;
    // Corredor: as mesmas linhas de um ponto já sugerido, num lugar menor e sem trilho -> não acrescenta nada.
    const redundante = escolhidas.some(
      (e) => [...p.porLinha.keys()].every((l) => e.porLinha.has(l)) && !p.temTrilho && p.tamanho <= e.tamanho,
    );
    if (redundante) continue;
    escolhidas.push(p);
  }

  return escolhidas.map((p) => {
    const opcoes: OpcaoPlano[] = [...p.porLinha.values()]
      .map(({ c }) => {
        const l = rede.linhas[c.linha];
        const s = l.sentidos[c.sentido];
        return {
          linha: l.id,
          sentido: s.dir,
          embarque: rede.parada(c.parada).id,
          desembarque: rede.parada(s.paradas[c.posDesembarque]).id,
        };
      })
      .sort((a, b) => a.linha.localeCompare(b.linha, 'pt-BR', { numeric: true }));
    const paradas = [...new Set([...p.porLinha.values()].map(({ c }) => rede.parada(c.parada).id))];
    return {
      nome: nomeDoLugar(rede, p.centro),
      centro: rede.ponto(p.centro),
      paradas,
      opcoes,
      tamanho: p.tamanho,
      temTrilho: p.temTrilho,
    };
  });
}

/** Nome amigável: tira sufixos de plataforma/ponto ("Terminal Lapa - Plataforma B" -> "Terminal Lapa"). */
export function nomeDoLugar(rede: Rede, parada: number): string {
  const nome = rede.parada(parada).nome.trim();
  const curto = nome.replace(/\s*[-–]\s*(plataforma|plat\.?|ponto|box|baia|parada)\b.*$/i, '').trim();
  return curto || nome;
}

/** Linhas de trilho que passam perto de um ponto (para mostrar no painel). */
export function trilhosPerto(rede: Rede, ponto: Ponto, raio = 400): string[] {
  const nums = new Set<string>();
  for (const { idx } of rede.paradasPerto(ponto, raio)) {
    for (const p of rede.passagens[idx]) {
      const l = rede.linhas[p.linha];
      if (ehTrilho(l)) nums.add(l.numero);
    }
  }
  return [...nums];
}
