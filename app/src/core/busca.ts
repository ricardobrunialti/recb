import type { LinhaBruta } from './rede';

/** Minúsculas, sem acentos e sem pontuação. */
export function normalizar(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Diferem por no máximo um erro: letra trocada, sobrando, faltando ou duas letras invertidas. */
export function quaseIgual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  // Damerau-Levenshtein restrito, com corte em 1
  const n = a.length;
  const m = b.length;
  let anterior2: number[] = [];
  let anterior = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const atual = [i];
    let menor = i;
    for (let j = 1; j <= m; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, anterior2[j - 2] + 1);
      atual.push(v);
      menor = Math.min(menor, v);
    }
    if (menor > 1) return false;
    anterior2 = anterior;
    anterior = atual;
  }
  return anterior[m] <= 1;
}

export type ResultadoBusca = { linha: LinhaBruta; nota: number };

/**
 * Busca tolerante: por número ("875", "875a"), parte do nome ("lapa") ou destino.
 * Aceita um erro de digitação em palavras de 4 letras ou mais.
 */
export function buscarLinhas(linhas: LinhaBruta[], consulta: string, limite = 30): ResultadoBusca[] {
  const q = normalizar(consulta);
  if (!q) return [];
  const qCompacto = q.replace(/[\s-]/g, '');
  const termos = q.split(' ').filter(Boolean);
  const saida: ResultadoBusca[] = [];
  for (const linha of linhas) {
    const num = normalizar(linha.numero).replace(/[\s-]/g, '');
    const texto = normalizar([linha.nome, ...linha.sentidos.map((s) => s.destino)].join(' '));
    const palavras = texto.split(' ');
    let nota = 0;
    if (num === qCompacto) nota = 1000;
    else if (num.startsWith(qCompacto)) nota = 800 - (num.length - qCompacto.length);
    else if (num.includes(qCompacto)) nota = 500;
    const nomeOk = termos.every(
      (t) =>
        texto.includes(t) ||
        (t.length >= 4 && palavras.some((p) => quaseIgual(p, t) || quaseIgual(p.slice(0, t.length), t))),
    );
    if (nomeOk) {
      const exatos = termos.filter((t) => palavras.some((p) => p.startsWith(t))).length;
      nota = Math.max(nota, 300 + exatos * 20);
    }
    if (nota > 0) saida.push({ linha, nota });
  }
  return saida
    .sort((a, b) => b.nota - a.nota || a.linha.numero.localeCompare(b.linha.numero, 'pt-BR', { numeric: true }))
    .slice(0, limite);
}
