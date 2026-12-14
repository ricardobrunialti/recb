import { useEffect, useMemo, useState } from 'preact/hooks';
import { decodificarPolilinha, distancia, type Ponto } from '../core/geo';
import { idadeGpsMin, minutosAte, type RespostaPrevisaoParada, type VeiculoPosicao } from '../core/olhovivo';
import type { LinhaBruta, Rede } from '../core/rede';
import {
  atualizarConfiguracao,
  carregarTrajetos,
  codigosDaLinha,
  posicaoLinha,
  previsaoParada,
  useAtualizacao,
  useConfiguracao,
  useRede,
} from '../servicos';
import { Aviso, Cabecalho, Carregando, Selo, SemRede } from './comum';
import { COR_SENTIDO, Mapa } from './Mapa';

const INTERVALO_MS = 20000;
const GPS_VELHO = 5;

type Veiculo = VeiculoPosicao & { dir: 0 | 1 };

export function LinhaMapa({ id }: { id: string }) {
  const estado = useRede();
  if (estado.tipo !== 'ok') {
    return (
      <main>
        <Cabecalho titulo={`Linha ${id}`} />
        <SemRede estado={estado} />
      </main>
    );
  }
  const linha = estado.rede.linha(id);
  if (!linha) {
    return (
      <main>
        <Cabecalho titulo={`Linha ${id}`} />
        <Aviso tipo="erro">Linha não encontrada no banco de linhas.</Aviso>
      </main>
    );
  }
  return <LinhaAoVivo rede={estado.rede} linha={linha} />;
}

/** Para cada veículo de um sentido, minutos estimados até o fim do sentido (pela tabela da SPTrans). */
function minutosAteFim(rede: Rede, linha: LinhaBruta, dir: 0 | 1, p: Ponto): number | null {
  const s = linha.sentidos.find((x) => x.dir === dir);
  if (!s) return null;
  let melhor = -1;
  let dMelhor = Infinity;
  s.paradas.forEach((idx, pos) => {
    const d = distancia(p, rede.ponto(idx));
    if (d < dMelhor) {
      dMelhor = d;
      melhor = pos;
    }
  });
  if (melhor < 0 || dMelhor > 500) return null;
  return s.min[s.min.length - 1] - s.min[melhor];
}

function LinhaAoVivo({ rede, linha }: { rede: Rede; linha: LinhaBruta }) {
  const config = useConfiguracao();
  const favorita = config.linhasFavoritas.includes(linha.id);
  const [trajetos, setTrajetos] = useState<Record<string, string> | null>(null);
  const [veiculos, setVeiculos] = useState<Veiculo[] | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [terminal, setTerminal] = useState<0 | 1 | null>(null);
  const [paradaAberta, setParadaAberta] = useState<{ id: string; nome: string; prev: RespostaPrevisaoParada | null; erro?: string } | null>(null);

  useEffect(() => {
    carregarTrajetos().then(setTrajetos);
  }, []);

  useAtualizacao(
    async () => {
      try {
        const cods = await codigosDaLinha(linha.numero);
        const lista: Veiculo[] = [];
        let h: string | null = null;
        for (const dir of [0, 1] as const) {
          const cl = cods[dir];
          if (cl == null) continue;
          const r = await posicaoLinha(cl);
          h = r.hr ?? h;
          (r.vs ?? []).forEach((v) => lista.push({ ...v, dir }));
        }
        if (cods[0] == null && cods[1] == null) throw new Error('A SPTrans não reconheceu esta linha.');
        setVeiculos(lista);
        setHora(h);
        setErro(null);
      } catch (e) {
        setErro((e as Error).message);
      }
    },
    INTERVALO_MS,
    [linha.id],
  );

  const abrirParada = async (idx: number) => {
    const p = rede.parada(idx);
    setParadaAberta({ id: p.id, nome: p.nome, prev: null });
    try {
      setParadaAberta({ id: p.id, nome: p.nome, prev: await previsaoParada(p.id) });
    } catch (e) {
      setParadaAberta({ id: p.id, nome: p.nome, prev: null, erro: (e as Error).message });
    }
  };

  // terminais: início do sentido 0 (= fim do sentido 1) e início do sentido 1 (= fim do sentido 0)
  const terminais = useMemo(
    () =>
      linha.sentidos.map((s) => ({
        dir: s.dir,
        nome: rede.parada(s.paradas[s.paradas.length - 1]).nome,
        ponto: rede.ponto(s.paradas[s.paradas.length - 1]),
      })),
    [linha],
  );

  const chegando = useMemo(() => {
    if (terminal == null || !veiculos) return [];
    return veiculos
      .filter((v) => v.dir === terminal)
      .map((v) => ({ v, min: minutosAteFim(rede, linha, terminal, { lat: v.py, lon: v.px }), idade: idadeGpsMin(v.ta) }))
      .sort((a, b) => (a.min ?? 999) - (b.min ?? 999));
  }, [terminal, veiculos]);

  return (
    <main>
      <Cabecalho
        titulo={`Linha ${linha.numero}`}
        voltar="javascript:history.back()"
        acao={
          <button
            class="estrela"
            aria-pressed={favorita}
            aria-label={favorita ? 'Remover das favoritas' : 'Adicionar às favoritas'}
            onClick={() =>
              atualizarConfiguracao((c) => ({
                ...c,
                linhasFavoritas: favorita ? c.linhasFavoritas.filter((x) => x !== linha.id) : [...c.linhasFavoritas, linha.id],
              }))
            }
          >
            {favorita ? '★' : '☆'}
          </button>
        }
      />
      <p class="explicacao">{linha.nome}</p>
      <ul class="legenda">
        {linha.sentidos.map((s) => (
          <li key={s.dir}>
            <span class="bolinha" style={{ background: COR_SENTIDO[s.dir] }} /> sentido {s.destino || (s.dir === 0 ? 'ida' : 'volta')}
            {veiculos && <> · {veiculos.filter((v) => v.dir === s.dir).length} ônibus</>}
          </li>
        ))}
      </ul>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!veiculos && !erro && <Carregando texto="Buscando os ônibus…" />}
      <Mapa
        rotulo={`Mapa da linha ${linha.numero}`}
        altura="50vh"
        deps={[trajetos, veiculos, terminal]}
        desenho={({ L, mapa, grupo }) => {
          const limites: [number, number][] = [];
          linha.sentidos.forEach((s) => {
            const t = trajetos?.[`${linha.id}:${s.dir}`];
            const pts = t ? decodificarPolilinha(t) : s.paradas.map((i) => [rede.ponto(i).lat, rede.ponto(i).lon] as [number, number]);
            L.polyline(pts, { color: COR_SENTIDO[s.dir], weight: 4, opacity: 0.55 }).addTo(grupo);
            limites.push(...pts);
            s.paradas.forEach((idx) => {
              const p = rede.parada(idx);
              L.circleMarker([p.lat, p.lon], { radius: 4, color: COR_SENTIDO[s.dir], weight: 1, fillColor: '#fff', fillOpacity: 1 })
                .on('click', () => abrirParada(idx))
                .bindTooltip(p.nome)
                .addTo(grupo);
            });
          });
          (veiculos ?? []).forEach((v) => {
            const idade = idadeGpsMin(v.ta);
            const destaque = terminal != null && v.dir === terminal;
            L.circleMarker([v.py, v.px], {
              radius: destaque ? 10 : 8,
              color: '#fff',
              weight: 2,
              fillColor: COR_SENTIDO[v.dir],
              fillOpacity: idade != null && idade > GPS_VELHO ? 0.4 : 1,
            })
              .bindPopup(`Ônibus ${v.p}<br>GPS atualizado há ${idade ?? '?'} min${v.a ? '<br>Acessível' : ''}`)
              .addTo(grupo);
          });
          if (terminal != null) {
            const t = terminais.find((x) => x.dir === terminal);
            if (t) L.circleMarker([t.ponto.lat, t.ponto.lon], { radius: 12, color: '#111', weight: 3, fillOpacity: 0 }).addTo(grupo);
          }
          if (!mapa.getBounds || limites.length === 0) return;
          if (!(mapa as unknown as { _ajustado?: boolean })._ajustado) {
            mapa.fitBounds(limites, { padding: [20, 20] });
            (mapa as unknown as { _ajustado?: boolean })._ajustado = true;
          }
        }}
      />
      {hora && <p class="painel-info">Posições da SPTrans às {hora} · atualiza a cada {INTERVALO_MS / 1000} s · toque num ponto para ver a previsão</p>}

      <section class="cartao" aria-labelledby="titulo-terminal">
        <h2 id="titulo-terminal">Modo ponto final</h2>
        <p class="explicacao">Escolha o terminal onde você está para ver os ônibus que estão voltando para ele.</p>
        <div class="grupo-botoes">
          {terminais.map((t) => (
            <button key={t.dir} class={`botao ${terminal === t.dir ? 'botao-principal' : ''}`} onClick={() => setTerminal(terminal === t.dir ? null : t.dir)}>
              {t.nome}
            </button>
          ))}
        </div>
        {terminal != null && veiculos && (
          <ul class="lista-simples">
            {chegando.length === 0 && <li>Nenhum ônibus voltando para este terminal agora.</li>}
            {chegando.map(({ v, min, idade }) => (
              <li key={String(v.p)}>
                Ônibus {v.p}: {min == null ? 'fora do trajeto' : min === 0 ? 'chegando' : `~${min} min`}
                {idade != null && idade > GPS_VELHO && <span class="discreto"> (GPS parado há {idade} min)</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {paradaAberta && (
        <section class="cartao" aria-live="polite">
          <div class="cartao-topo">
            <h2>{paradaAberta.nome}</h2>
            <button class="link-botao" onClick={() => setParadaAberta(null)}>
              fechar
            </button>
          </div>
          {paradaAberta.erro && <Aviso tipo="erro">{paradaAberta.erro}</Aviso>}
          {!paradaAberta.prev && !paradaAberta.erro && <Carregando />}
          {paradaAberta.prev && <ListaPrevisao prev={paradaAberta.prev} />}
        </section>
      )}
    </main>
  );
}

function ListaPrevisao({ prev }: { prev: RespostaPrevisaoParada }) {
  const linhas = prev.p?.l ?? [];
  if (!linhas.length) return <p>Nenhum ônibus com previsão para este ponto agora.</p>;
  return (
    <ul class="lista-simples">
      {linhas.map((l) => (
        <li key={`${l.c}:${l.sl}`}>
          <Selo numero={l.c} /> {l.lt0}:{' '}
          {l.vs
            .map((v) => minutosAte(prev.hr, v.t))
            .filter((m): m is number => m != null && m >= 0)
            .sort((a, b) => a - b)
            .slice(0, 3)
            .map((m) => (m === 0 ? 'chegando' : `${m} min`))
            .join(', ') || '—'}
        </li>
      ))}
    </ul>
  );
}
