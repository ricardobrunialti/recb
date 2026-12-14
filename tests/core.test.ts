import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error módulo JS sem tipos
import { converter } from '../scripts/gtfs-para-rede.mjs';
import { Rede, resumoValidade, type RedeBruta } from '../app/src/core/rede';
import { linhasNoRaio, estacoesPerto } from '../app/src/core/raio';
import { sugerirPontosDeDecisao, nomeDoLugar } from '../app/src/core/decisao';
import { avaliarPlano } from '../app/src/core/avaliacao';
import { buscarLinhas, normalizar, quaseIgual } from '../app/src/core/busca';
import { minutosAte, somarMinutos, codigoDaLinha, partesDoNumero } from '../app/src/core/olhovivo';
import { categorizar, statusVencido } from '../app/src/core/trilhos';
import { normalizarConfiguracao, limitarRaio } from '../app/src/core/favoritos';
import { minutosAPe } from '../app/src/core/geo';
import type { RespostaPrevisaoParada } from '../app/src/core/olhovivo';

const PASTA = join(__dirname, 'fixtures', 'gtfs-exemplo');
const ler = (nome: string) => (existsSync(join(PASTA, nome)) ? readFileSync(join(PASTA, nome), 'utf8') : null);
const bruta: RedeBruta = converter(ler, { geradoEm: '2026-12-14T00:00:00Z' }).rede;
const rede = new Rede(bruta);

// Pontos do exemplo fictício (ver tests/fixtures/gerar-gtfs-exemplo.py)
const CASA = { lat: -23.5, lon: -46.73 };
const TRABALHO = { lat: -23.54, lon: -46.77 };
const HUB = { lat: -23.52, lon: -46.7 };

describe('linhas no raio', () => {
  it('encontra as linhas que passam perto de casa, da mais perto para a mais longe', () => {
    const r = linhasNoRaio(rede, CASA, 500);
    const ids = r.map((l) => l.linha);
    expect(ids).toEqual(expect.arrayContaining(['9001-10', '9002-10', '9003-10', '9010-10']));
    expect(ids).not.toContain('9030-10');
    expect(ids).not.toContain('L08-EX'); // trilhos aparecem à parte
    for (let i = 1; i < r.length; i++) expect(r[i].distancia).toBeGreaterThanOrEqual(r[i - 1].distancia);
    const l1 = r.find((l) => l.linha === '9001-10')!;
    expect(l1.sentidos.map((s) => s.dir)).toEqual([0, 1]);
    expect(l1.minutosAPe).toBe(minutosAPe(l1.distancia));
  });

  it('raio menor traz menos linhas', () => {
    expect(linhasNoRaio(rede, CASA, 100).length).toBeLessThan(linhasNoRaio(rede, CASA, 500).length);
  });

  it('lista as estações próximas do trabalho', () => {
    const e = estacoesPerto(rede, TRABALHO, 500);
    expect(e[0].nome).toBe('Estação Trabalho');
    expect(e[0].linhas.map((l) => l.numero)).toEqual(['9']);
  });
});

describe('pontos de decisão', () => {
  it('sugere o terminal onde as três linhas de casa se encontram', () => {
    const s = sugerirPontosDeDecisao(rede, { ponto: CASA, raio: 500 }, ['9001-10', '9002-10', '9003-10', '9010-10']);
    expect(s.length).toBeGreaterThan(0);
    const primeiro = s[0];
    expect(primeiro.nome).toBe('Terminal Exemplo');
    expect(primeiro.opcoes.map((o) => o.linha)).toEqual(['9001-10', '9002-10', '9003-10']);
    // todas no sentido que vai para casa (direção 0 do exemplo)
    expect(primeiro.opcoes.every((o) => o.sentido === 0)).toBe(true);
    expect(primeiro.temTrilho).toBe(true);
    // desembarque sempre dentro do raio de casa
    for (const o of primeiro.opcoes) {
      const i = rede.indiceParada(o.desembarque)!;
      expect(rede.paradasPerto(CASA, 500).some((p) => p.idx === i)).toBe(true);
    }
  });

  it('não repete o mesmo grupo de linhas ao longo do corredor', () => {
    const s = sugerirPontosDeDecisao(rede, { ponto: CASA, raio: 500 }, ['9001-10', '9002-10', '9003-10']);
    expect(s.map((x) => x.nome)).toEqual(['Terminal Exemplo']);
  });

  it('mantém um segundo ponto com outras linhas (ex.: alternativa por outro terminal)', () => {
    const s = sugerirPontosDeDecisao(rede, { ponto: CASA, raio: 500 }, ['9001-10', '9010-10']);
    expect(s.map((x) => x.nome)).toEqual(expect.arrayContaining(['Terminal Exemplo', 'Estação Hub2']));
  });

  it('não sugere pontos dentro do raio do destino', () => {
    const s = sugerirPontosDeDecisao(rede, { ponto: CASA, raio: 500 }, ['9001-10', '9002-10', '9003-10']);
    for (const x of s) {
      const d = Math.hypot((x.centro.lat - CASA.lat) * 110540, (x.centro.lon - CASA.lon) * 102000);
      expect(d).toBeGreaterThan(500);
    }
  });

  it('sem linhas escolhidas não há sugestão', () => {
    expect(sugerirPontosDeDecisao(rede, { ponto: CASA, raio: 500 }, [])).toEqual([]);
  });

  it('nome do lugar tira o sufixo de plataforma', () => {
    expect(nomeDoLugar(rede, rede.indiceParada('1001')!)).toBe('Terminal Exemplo');
  });
});

describe('painel de decisão', () => {
  const sugestao = sugerirPontosDeDecisao(rede, { ponto: CASA, raio: 500 }, ['9001-10', '9002-10', '9003-10'])[0];
  const prev = (linhas: { c: string; sl: 1 | 2; t: string[] }[]): RespostaPrevisaoParada => ({
    hr: '20:00',
    p: {
      cp: 1000,
      np: 'x',
      py: 0,
      px: 0,
      l: linhas.map((l) => ({
        c: l.c,
        cl: 1,
        sl: l.sl,
        lt0: '',
        lt1: '',
        qv: l.t.length,
        vs: l.t.map((t, k) => ({ p: `${l.c}-${k}`, t, a: true, ta: '2026-12-14T22:59:00Z', py: 0, px: 0 })),
      })),
    },
  });

  it('ordena pela chegada em casa, não pela chegada do ônibus', () => {
    const previsoes = new Map<string, RespostaPrevisaoParada | null>();
    // 9001 chega antes no ponto, mas 9002 pode levar menos tempo até casa: o painel compara a chegada final
    const p1000 = prev([
      { c: '9001-10', sl: 1, t: ['20:03', '20:20'] },
      { c: '9002-10', sl: 1, t: ['20:05'] },
      { c: '9001-10', sl: 2, t: ['20:01'] }, // sentido errado: ignorado
    ]);
    previsoes.set('1000', p1000);
    previsoes.set('1001', prev([{ c: '9003-10', sl: 1, t: ['20:30'] }]));
    const r = avaliarPlano({
      rede,
      opcoes: sugestao.opcoes,
      centro: sugestao.centro,
      destino: CASA,
      previsoes,
      usuario: HUB,
      agoraMs: Date.parse('2026-12-14T23:00:00Z'),
    });
    expect(r.hora).toBe('20:00');
    expect(r.aCaminho).toBe(false);
    const chegadas = r.opcoes.map((o) => o.chegadaMin);
    expect(chegadas.filter((c) => c != null)).toEqual([...chegadas.filter((c) => c != null)].sort((a, b) => a! - b!));
    const o1 = r.opcoes.find((o) => o.numero === '9001-10')!;
    expect(o1.escolhido?.horario).toBe('20:03');
    expect(o1.chegadaMin).toBe(3 + o1.viagemMin + o1.minutosAteDestino);
    expect(o1.chegadaHora).toBe(somarMinutos('20:00', o1.chegadaMin!));
    expect(o1.proximos.map((v) => v.horario)).toEqual(['20:03', '20:20']);
  });

  it('pula o ônibus que chega antes de dar tempo de andar até o ponto', () => {
    const previsoes = new Map<string, RespostaPrevisaoParada | null>();
    previsoes.set('1000', prev([{ c: '9001-10', sl: 1, t: ['20:00', '20:12'] }]));
    // usuário a ~250 m do ponto: precisa de alguns minutos a pé
    const usuario = { lat: HUB.lat + 0.0022, lon: HUB.lon };
    const r = avaliarPlano({
      rede,
      opcoes: sugestao.opcoes.filter((o) => o.linha === '9001-10'),
      centro: sugestao.centro,
      destino: CASA,
      previsoes,
      usuario,
    });
    const o = r.opcoes[0];
    expect(o.minutosAteEmbarque).toBeGreaterThan(0);
    expect(o.escolhido?.horario).toBe('20:12');
    expect(o.esperaMin).toBe(12 - o.minutosAteEmbarque);
  });

  it('usuário longe: tempos contam a partir do ponto de decisão', () => {
    const r = avaliarPlano({ rede, opcoes: sugestao.opcoes, centro: sugestao.centro, destino: CASA, previsoes: new Map(), usuario: CASA });
    expect(r.aCaminho).toBe(true);
    expect(r.opcoes.every((o) => o.chegadaMin == null && !o.invalida)).toBe(true);
  });

  it('marca opção que não existe mais no banco de linhas', () => {
    const r = avaliarPlano({
      rede,
      opcoes: [{ linha: 'XXXX-10', sentido: 0, embarque: '1000', desembarque: '2000' }],
      centro: HUB,
      destino: CASA,
      previsoes: new Map(),
    });
    expect(r.opcoes[0].invalida).toBe(true);
  });
});

describe('busca', () => {
  it('acha pelo número, parte do número e nome sem acento', () => {
    expect(buscarLinhas(rede.linhas, '9001')[0].linha.id).toBe('9001-10');
    expect(buscarLinhas(rede.linhas, '9001-10')[0].linha.id).toBe('9001-10');
    expect(buscarLinhas(rede.linhas, 'hub2').map((r) => r.linha.id)).toContain('9010-10');
    expect(buscarLinhas(rede.linhas, 'ficticio').map((r) => r.linha.id)).toContain('9020-10');
  });
  it('tolera um erro de digitação', () => {
    expect(buscarLinhas(rede.linhas, 'jradim').map((r) => r.linha.id)).toContain('9001-10');
  });
  it('compara palavras com no máximo um erro', () => {
    expect(quaseIgual('jardim', 'jradim')).toBe(true);
    expect(quaseIgual('jardim', 'jardin')).toBe(true);
    expect(quaseIgual('jardim', 'jadim')).toBe(true);
    expect(quaseIgual('jardim', 'jrdin')).toBe(false);
  });
  it('normaliza acentos e pontuação', () => {
    expect(normalizar('  Pça. São João ')).toBe('pca sao joao');
  });
});

describe('olho vivo', () => {
  it('calcula minutos com virada da meia-noite', () => {
    expect(minutosAte('23:55', '00:05')).toBe(10);
    expect(minutosAte('00:05', '23:55')).toBe(-10);
    expect(minutosAte('20:00', '20:15')).toBe(15);
    expect(somarMinutos('23:50', 25)).toBe('00:15');
  });
  it('encontra o código interno da linha pelo número e sentido', () => {
    const resultados = [
      { cl: 33, lc: false, lt: '8000', sl: 1 as const, tl: 10, tp: 'A', ts: 'B' },
      { cl: 34, lc: false, lt: '8000', sl: 2 as const, tl: 10, tp: 'A', ts: 'B' },
      { cl: 99, lc: false, lt: '8000', sl: 1 as const, tl: 21, tp: 'A', ts: 'C' },
    ];
    expect(codigoDaLinha(resultados, '8000-10', 0)).toBe(33);
    expect(codigoDaLinha(resultados, '8000-10', 1)).toBe(34);
    expect(codigoDaLinha(resultados, '8000-21', 0)).toBe(99);
    expect(codigoDaLinha(resultados, '8000-51', 0)).toBeNull();
    expect(partesDoNumero('118Y-10')).toEqual({ lt: '118Y', tl: 10 });
  });
});

describe('trilhos', () => {
  it('classifica as situações', () => {
    expect(categorizar('Operação Normal')).toBe('normal');
    expect(categorizar('Velocidade Reduzida')).toBe('atencao');
    expect(categorizar('Maiores Intervalos')).toBe('atencao');
    expect(categorizar('Operação Parcial')).toBe('atencao');
    expect(categorizar('Paralisada')).toBe('paralisada');
    expect(categorizar('Operação Encerrada')).toBe('encerrada');
    expect(categorizar('')).toBe('desconhecida');
  });
  it('resposta antiga é tratada como indisponível', () => {
    const agora = Date.parse('2026-12-14T23:30:00Z');
    expect(statusVencido({ linhas: [], fonte: '', consultadoEm: '2026-12-14T23:20:00Z' }, agora)).toBe(false);
    expect(statusVencido({ linhas: [], fonte: '', consultadoEm: '2026-12-14T23:00:00Z' }, agora)).toBe(true);
  });
});

describe('configuração', () => {
  it('limita o raio entre 100 m e 1 km', () => {
    expect(limitarRaio(5000)).toBe(1000);
    expect(limitarRaio(20)).toBe(100);
    expect(limitarRaio(530)).toBe(550);
    expect(limitarRaio(NaN)).toBe(500);
  });
  it('recupera configuração corrompida', () => {
    expect(normalizarConfiguracao('lixo').favoritos).toEqual([]);
    const c = normalizarConfiguracao({ favoritos: [{ id: 'casa', ponto: { lat: 1, lon: 2 }, raio: 9999 }, { id: 'x' }] });
    expect(c.favoritos).toHaveLength(1);
    expect(c.favoritos[0].raio).toBe(1000);
    expect(c.linhasTrilho).toEqual([1, 2, 3, 6, 8, 9]);
  });
  it('validade do banco de linhas', () => {
    expect(resumoValidade(bruta, new Date(2026, 11, 14)).vencido).toBe(false);
    expect(resumoValidade(bruta, new Date(2028, 0, 1)).vencido).toBe(true);
  });
});
