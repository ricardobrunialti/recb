import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error módulo JS sem tipos
import { lerCsv, converter, codificarPolilinha, simplificar, segundos } from '../scripts/gtfs-para-rede.mjs';
import { decodificarPolilinha } from '../app/src/core/geo';

const PASTA = join(__dirname, 'fixtures', 'gtfs-exemplo');
const ler = (nome: string) => (existsSync(join(PASTA, nome)) ? readFileSync(join(PASTA, nome), 'utf8') : null);

describe('lerCsv', () => {
  it('entende aspas, vírgulas dentro de aspas, CRLF e BOM', () => {
    const t = '\ufeffa,b,c\r\n1,"x, y",3\r\n2,"diz ""oi""",\r\n';
    expect(lerCsv(t)).toEqual([
      { a: '1', b: 'x, y', c: '3' },
      { a: '2', b: 'diz "oi"', c: '' },
    ]);
  });
});

describe('segundos', () => {
  it('aceita horas acima de 24', () => {
    expect(segundos('25:10:30')).toBe(25 * 3600 + 630);
    expect(segundos('')).toBeNull();
  });
});

describe('polilinha', () => {
  it('codifica e decodifica mantendo a precisão de 5 casas', () => {
    const pts: [number, number][] = [
      [-23.52, -46.7],
      [-23.5212, -46.70123],
      [-23.53001, -46.75],
    ];
    const volta = decodificarPolilinha(codificarPolilinha(pts));
    volta.forEach(([la, lo], i) => {
      expect(la).toBeCloseTo(pts[i][0], 5);
      expect(lo).toBeCloseTo(pts[i][1], 5);
    });
  });

  it('simplifica pontos alinhados', () => {
    const reta: [number, number][] = Array.from({ length: 50 }, (_, i) => [-23.5 - i * 0.0001, -46.7]);
    expect(simplificar(reta, 5)).toHaveLength(2);
  });
});

describe('converter', () => {
  const { rede, trajetos } = converter(ler, { geradoEm: '2026-12-14T00:00:00Z' });

  it('gera paradas, linhas e validade', () => {
    expect(rede.versao).toBe(1);
    expect(rede.paradas.id.length).toBe(rede.paradas.nome.length);
    expect(rede.paradas.id).toContain('1000');
    expect(rede.validade).toEqual({ inicio: '20260101', fim: '20271231' });
    // ordenadas pelo número, com ordenação numérica
    expect(rede.linhas.map((l: { numero: string }) => l.numero)).toEqual([
      '8',
      '9',
      '9001-10',
      '9002-10',
      '9003-10',
      '9010-10',
      '9020-10',
      '9030-10',
    ]);
  });

  it('cada linha tem os dois sentidos com tempos crescentes', () => {
    const l = rede.linhas.find((x: { id: string }) => x.id === '9001-10');
    expect(l.sentidos.map((s: { dir: number }) => s.dir)).toEqual([0, 1]);
    for (const s of l.sentidos) {
      expect(s.paradas.length).toBe(s.min.length);
      expect(s.min[0]).toBe(0);
      for (let i = 1; i < s.min.length; i++) expect(s.min[i]).toBeGreaterThanOrEqual(s.min[i - 1]);
    }
    expect(l.sentidos[0].destino).toBe('Jardim Exemplo');
    expect(trajetos['9001-10:0']).toBeTypeOf('string');
  });

  it('marca as estações de trilho', () => {
    const i = rede.paradas.id.indexOf('3002');
    expect(rede.paradas.trilho[i]).toBe(1);
    expect(rede.paradas.trilho[rede.paradas.id.indexOf('1000')]).toBe(0);
  });

  it('interpola horários ausentes pela distância', () => {
    const semHorario = (nome: string) => {
      const t = ler(nome);
      if (nome !== 'stop_times.txt' || t == null) return t;
      return t
        .split('\n')
        .map((linha, i) => {
          if (i === 0 || !linha.startsWith('9001-10-0,')) return linha;
          const c = linha.split(',');
          const seq = Number(c[4]);
          return seq >= 2 && seq <= 5 ? [c[0], '', '', c[3], c[4]].join(',') : linha;
        })
        .join('\n');
    };
    const r2 = converter(semHorario).rede;
    const original = rede.linhas.find((x: { id: string }) => x.id === '9001-10').sentidos[0].min;
    const interpolado = r2.linhas.find((x: { id: string }) => x.id === '9001-10').sentidos[0].min;
    expect(interpolado[0]).toBe(0);
    expect(Math.abs(interpolado[interpolado.length - 1] - original[original.length - 1])).toBeLessThanOrEqual(2);
  });
});
