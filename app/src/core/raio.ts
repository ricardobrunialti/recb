import { minutosAPe, type Ponto } from './geo';
import { ehTrilho, type Rede } from './rede';

export type SentidoNoRaio = {
  sentido: number;
  dir: 0 | 1;
  destino: string;
  parada: number;
  distancia: number;
  minutosAPe: number;
};

export type LinhaNoRaio = {
  linha: string;
  numero: string;
  nome: string;
  /** Menor distância entre o centro e uma parada da linha. */
  distancia: number;
  minutosAPe: number;
  sentidos: SentidoNoRaio[];
};

/** Todas as linhas de ônibus com ponto dentro do raio, da mais perto para a mais longe. */
export function linhasNoRaio(rede: Rede, centro: Ponto, raio: number): LinhaNoRaio[] {
  const melhor = new Map<string, SentidoNoRaio>();
  for (const { idx, distancia } of rede.paradasPerto(centro, raio)) {
    for (const p of rede.passagens[idx]) {
      const l = rede.linhas[p.linha];
      if (ehTrilho(l)) continue;
      const chave = `${p.linha}:${p.sentido}`;
      if (melhor.has(chave)) continue; // paradas vêm ordenadas pela distância
      const s = l.sentidos[p.sentido];
      melhor.set(chave, {
        sentido: p.sentido,
        dir: s.dir,
        destino: s.destino,
        parada: idx,
        distancia,
        minutosAPe: minutosAPe(distancia),
      });
    }
  }
  const porLinha = new Map<number, SentidoNoRaio[]>();
  for (const [chave, s] of melhor) {
    const li = Number(chave.split(':')[0]);
    let lista = porLinha.get(li);
    if (!lista) porLinha.set(li, (lista = []));
    lista.push(s);
  }
  const saida: LinhaNoRaio[] = [];
  for (const [li, sentidos] of porLinha) {
    const l = rede.linhas[li];
    sentidos.sort((a, b) => a.dir - b.dir);
    const d = Math.min(...sentidos.map((s) => s.distancia));
    saida.push({ linha: l.id, numero: l.numero, nome: l.nome, distancia: d, minutosAPe: minutosAPe(d), sentidos });
  }
  return saida.sort((a, b) => a.distancia - b.distancia || a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }));
}

export type EstacaoPerto = {
  parada: number;
  nome: string;
  distancia: number;
  minutosAPe: number;
  linhas: { id: string; numero: string; nome: string }[];
};

/** Estações de metrô/trem dentro do raio ou um pouco além dele (até 1 km a mais, no máximo 2 km). */
export function estacoesPerto(rede: Rede, centro: Ponto, raio: number): EstacaoPerto[] {
  const alcance = Math.min(2000, raio + 1000);
  const porNome = new Map<string, EstacaoPerto>();
  for (const { idx, distancia } of rede.paradasPerto(centro, alcance)) {
    const p = rede.parada(idx);
    if (!p.trilho) continue;
    const linhas = new Map<string, { id: string; numero: string; nome: string }>();
    for (const pas of rede.passagens[idx]) {
      const l = rede.linhas[pas.linha];
      if (ehTrilho(l)) linhas.set(l.id, { id: l.id, numero: l.numero, nome: l.nome });
    }
    const existente = porNome.get(p.nome);
    if (existente) {
      linhas.forEach((v, k) => existente.linhas.some((x) => x.id === k) || existente.linhas.push(v));
      continue;
    }
    porNome.set(p.nome, { parada: idx, nome: p.nome, distancia, minutosAPe: minutosAPe(distancia), linhas: [...linhas.values()] });
  }
  return [...porNome.values()].sort((a, b) => a.distancia - b.distancia);
}
