import { useMemo, useState } from 'preact/hooks';
import {
  FAVORITOS_FIXOS,
  RAIO_MAXIMO,
  RAIO_MINIMO,
  RAIO_PADRAO,
  limitarRaio,
  type Favorito,
  type PontoDecisao,
} from '../core/favoritos';
import { decodificarPolilinha, formatarDistancia, type Ponto } from '../core/geo';
import { estacoesPerto, linhasNoRaio } from '../core/raio';
import { sugerirPontosDeDecisao, type SugestaoDecisao } from '../core/decisao';
import type { Rede } from '../core/rede';
import {
  atualizarConfiguracao,
  buscarEndereco,
  carregarTrajetos,
  localizarUmaVez,
  navegar,
  useConfiguracao,
  useRede,
  type Endereco,
} from '../servicos';
import { Aviso, Botao, Cabecalho, Carregando, Selo, SemRede } from './comum';
import { COR_SENTIDO, Mapa } from './Mapa';

type Passo = 'endereco' | 'linhas' | 'decisao';

export function ConfigurarFavorito({ id }: { id: string }) {
  const estado = useRede();
  const config = useConfiguracao();
  const fixo = FAVORITOS_FIXOS.find((f) => f.id === id);
  const existente = config.favoritos.find((f) => f.id === id);
  const nome = existente?.nome ?? fixo?.nome ?? id;

  if (estado.tipo !== 'ok') {
    return (
      <main>
        <Cabecalho titulo={`Configurar ${nome}`} />
        <SemRede estado={estado} />
      </main>
    );
  }
  return <Assistente rede={estado.rede} id={id} nome={nome} existente={existente} />;
}

function Assistente({ rede, id, nome, existente }: { rede: Rede; id: string; nome: string; existente?: Favorito }) {
  const [passo, setPasso] = useState<Passo>('endereco');
  const [ponto, setPonto] = useState<Ponto | null>(existente?.ponto ?? null);
  const [endereco, setEndereco] = useState(existente?.endereco ?? '');
  const [raio, setRaio] = useState(existente?.raio ?? RAIO_PADRAO);
  const [linhas, setLinhas] = useState<string[]>(existente?.linhas ?? []);
  const [pontosDecisao, setPontosDecisao] = useState<PontoDecisao[]>(existente?.pontosDecisao ?? []);
  const [salvo, setSalvo] = useState<string | null>(null);

  const salvar = () => {
    if (!ponto) return;
    const fav: Favorito = { id, nome, endereco, ponto, raio: limitarRaio(raio), linhas, pontosDecisao };
    const ok = atualizarConfiguracao((c) => ({ ...c, favoritos: [...c.favoritos.filter((f) => f.id !== id), fav] }));
    setSalvo(ok ? 'Salvo neste celular.' : 'Não foi possível salvar (armazenamento do navegador bloqueado).');
    if (ok) navegar('/');
  };

  return (
    <main>
      <Cabecalho titulo={`Configurar ${nome}`} />
      <ol class="passos" aria-label="Etapas">
        {(['endereco', 'linhas', 'decisao'] as Passo[]).map((p, i) => (
          <li key={p} class={p === passo ? 'atual' : ''}>
            <button class="passo" onClick={() => (p === 'endereco' || ponto) && setPasso(p)} disabled={p !== 'endereco' && !ponto}>
              {i + 1}. {p === 'endereco' ? 'Endereço' : p === 'linhas' ? 'Linhas' : 'Pontos de decisão'}
            </button>
          </li>
        ))}
      </ol>
      {passo === 'endereco' && (
        <PassoEndereco
          ponto={ponto}
          endereco={endereco}
          raio={raio}
          aoMudar={(p, txt) => {
            setPonto(p);
            setEndereco(txt);
          }}
          aoAvancar={() => setPasso('linhas')}
        />
      )}
      {passo === 'linhas' && ponto && (
        <PassoLinhas
          rede={rede}
          ponto={ponto}
          raio={raio}
          setRaio={setRaio}
          escolhidas={linhas}
          setEscolhidas={setLinhas}
          aoAvancar={() => setPasso('decisao')}
        />
      )}
      {passo === 'decisao' && ponto && (
        <PassoDecisao
          rede={rede}
          nome={nome}
          destino={{ ponto, raio }}
          linhas={linhas}
          salvos={pontosDecisao}
          setSalvos={setPontosDecisao}
          aoSalvar={salvar}
        />
      )}
      {salvo && <Aviso>{salvo}</Aviso>}
    </main>
  );
}

function PassoEndereco({
  ponto,
  endereco,
  raio,
  aoMudar,
  aoAvancar,
}: {
  ponto: Ponto | null;
  endereco: string;
  raio: number;
  aoMudar: (p: Ponto, texto: string) => void;
  aoAvancar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<Endereco[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const procurar = async () => {
    if (!texto.trim()) return;
    setOcupado(true);
    setErro(null);
    try {
      setResultados(await buscarEndereco(texto.trim()));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  const usarLocalizacao = async () => {
    setOcupado(true);
    setErro(null);
    try {
      aoMudar(await localizarUmaVez(), 'Minha localização');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section>
      <p class="explicacao">
        Procure o endereço, use sua localização ou toque no mapa. O endereço fica guardado só neste celular; a busca usa o
        serviço do OpenStreetMap.
      </p>
      <form
        class="busca-rapida"
        onSubmit={(e) => {
          e.preventDefault();
          procurar();
        }}
      >
        <input
          type="search"
          placeholder="Rua, número, bairro"
          aria-label="Endereço"
          value={texto}
          onInput={(e) => setTexto((e.target as HTMLInputElement).value)}
        />
        <button class="botao botao-principal" type="submit" disabled={ocupado}>
          Buscar
        </button>
      </form>
      <Botao aoClicar={usarLocalizacao} desativado={ocupado}>
        📍 Usar minha localização
      </Botao>
      {ocupado && <Carregando texto="Procurando…" />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {resultados && resultados.length === 0 && <Aviso>Nenhum endereço encontrado na Grande São Paulo.</Aviso>}
      {resultados && resultados.length > 0 && (
        <ul class="lista-simples resultados-endereco">
          {resultados.map((r) => (
            <li key={r.nome}>
              <button
                class="item-botao"
                onClick={() => {
                  aoMudar(r.ponto, r.nome.split(',').slice(0, 3).join(','));
                  setResultados(null);
                }}
              >
                {r.nome}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Mapa
        rotulo="Mapa para escolher o endereço"
        centro={ponto ?? undefined}
        zoom={15}
        aoTocar={(p) => aoMudar(p, 'Ponto marcado no mapa')}
        deps={[ponto?.lat, ponto?.lon, raio]}
        desenho={({ L, mapa, grupo }) => {
          if (!ponto) return;
          L.circle([ponto.lat, ponto.lon], { radius: raio, color: '#1f6feb', weight: 1, fillOpacity: 0.08 }).addTo(grupo);
          L.circleMarker([ponto.lat, ponto.lon], { radius: 8, color: '#fff', weight: 2, fillColor: '#1f6feb', fillOpacity: 1 }).addTo(grupo);
          mapa.setView([ponto.lat, ponto.lon], Math.max(mapa.getZoom(), 15));
        }}
      />
      {ponto && (
        <p class="explicacao">
          Escolhido: <strong>{endereco || 'ponto no mapa'}</strong>
        </p>
      )}
      <Botao tipo="principal" aoClicar={aoAvancar} desativado={!ponto}>
        Próximo: escolher linhas
      </Botao>
    </section>
  );
}

function PassoLinhas({
  rede,
  ponto,
  raio,
  setRaio,
  escolhidas,
  setEscolhidas,
  aoAvancar,
}: {
  rede: Rede;
  ponto: Ponto;
  raio: number;
  setRaio: (r: number) => void;
  escolhidas: string[];
  setEscolhidas: (l: string[]) => void;
  aoAvancar: () => void;
}) {
  const noRaio = useMemo(() => linhasNoRaio(rede, ponto, raio), [rede, ponto, raio]);
  const estacoes = useMemo(() => estacoesPerto(rede, ponto, raio), [rede, ponto, raio]);
  const [vendo, setVendo] = useState<string | null>(null);
  const [trajetos, setTrajetos] = useState<Record<string, string> | null>(null);
  const foraDoRaio = escolhidas.filter((id) => !noRaio.some((l) => l.linha === id));

  const alternar = (id: string) =>
    setEscolhidas(escolhidas.includes(id) ? escolhidas.filter((x) => x !== id) : [...escolhidas, id]);
  const ver = async (id: string) => {
    setVendo(vendo === id ? null : id);
    if (!trajetos) setTrajetos(await carregarTrajetos());
  };

  return (
    <section>
      <label class="rotulo-raio" for="raio">
        Raio de ação: <strong>{formatarDistancia(raio)}</strong>
      </label>
      <input
        id="raio"
        type="range"
        min={RAIO_MINIMO}
        max={RAIO_MAXIMO}
        step={50}
        value={raio}
        onInput={(e) => setRaio(limitarRaio(Number((e.target as HTMLInputElement).value)))}
      />
      <Mapa
        rotulo="Mapa do raio de ação"
        centro={ponto}
        zoom={15}
        altura="35vh"
        deps={[raio, vendo, trajetos]}
        desenho={({ L, mapa, grupo }) => {
          const c = L.circle([ponto.lat, ponto.lon], { radius: raio, color: '#1f6feb', weight: 1, fillOpacity: 0.08 }).addTo(grupo);
          L.circleMarker([ponto.lat, ponto.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#1f6feb', fillOpacity: 1 }).addTo(grupo);
          if (vendo && trajetos) {
            const limites: [number, number][] = [[ponto.lat, ponto.lon]];
            const l = rede.linha(vendo);
            l?.sentidos.forEach((s) => {
              const t = trajetos[`${vendo}:${s.dir}`];
              if (!t) return;
              const pts = decodificarPolilinha(t);
              limites.push(...pts);
              L.polyline(pts, { color: COR_SENTIDO[s.dir], weight: 4, opacity: 0.8 }).addTo(grupo);
            });
            const linhaNoRaio = noRaio.find((x) => x.linha === vendo);
            linhaNoRaio?.sentidos.forEach((s) => {
              const p = rede.parada(s.parada);
              L.circleMarker([p.lat, p.lon], { radius: 6, color: COR_SENTIDO[s.dir], fillOpacity: 1 })
                .bindTooltip(p.nome)
                .addTo(grupo);
            });
            mapa.fitBounds(limites, { padding: [20, 20], animate: false });
          } else {
            mapa.fitBounds(c.getBounds(), { padding: [10, 10], animate: false });
          }
        }}
      />
      <p class="explicacao">
        {noRaio.length} linha(s) de ônibus com ponto dentro do raio. Marque as que interessam; você pode mudar depois.
      </p>
      {foraDoRaio.length > 0 && (
        <Aviso tipo="alerta">
          {foraDoRaio.length} linha(s) escolhida(s) antes não passam mais dentro deste raio ({foraDoRaio.join(', ')}).
          <button class="link-botao" onClick={() => setEscolhidas(escolhidas.filter((x) => !foraDoRaio.includes(x)))}>
            Remover
          </button>
        </Aviso>
      )}
      <ul class="lista-linhas">
        {noRaio.map((l) => (
          <li key={l.linha} class={escolhidas.includes(l.linha) ? 'marcada' : ''}>
            <label class="linha-opcao">
              <input type="checkbox" checked={escolhidas.includes(l.linha)} onChange={() => alternar(l.linha)} />
              <Selo numero={l.numero} />
              <span class="linha-texto">
                <span class="linha-nome">{l.nome}</span>
                <span class="linha-detalhe">
                  {l.minutosAPe} min a pé ({formatarDistancia(l.distancia)}) · {l.sentidos.map((s) => s.destino).filter(Boolean).join(' / ')}
                </span>
              </span>
            </label>
            <button class="link-botao" onClick={() => ver(l.linha)} aria-pressed={vendo === l.linha}>
              {vendo === l.linha ? 'ocultar' : 'ver trajeto'}
            </button>
          </li>
        ))}
      </ul>
      <h3>Metrô e trem por perto</h3>
      {estacoes.length === 0 ? (
        <p class="explicacao">Nenhuma estação no banco de linhas até {formatarDistancia(Math.min(2000, raio + 1000))}.</p>
      ) : (
        <ul class="lista-simples">
          {estacoes.map((e) => (
            <li key={e.parada} class="estacao">
              <strong>{e.nome}</strong> · {e.minutosAPe} min a pé ({formatarDistancia(e.distancia)})
              {e.linhas.length > 0 && <> · linha(s) {e.linhas.map((l) => l.numero).join(', ')}</>}
            </li>
          ))}
        </ul>
      )}
      <Botao tipo="principal" aoClicar={aoAvancar} desativado={escolhidas.length === 0}>
        Próximo: pontos de decisão ({escolhidas.length} linha(s))
      </Botao>
    </section>
  );
}

function PassoDecisao({
  rede,
  nome,
  destino,
  linhas,
  salvos,
  setSalvos,
  aoSalvar,
}: {
  rede: Rede;
  nome: string;
  destino: { ponto: Ponto; raio: number };
  linhas: string[];
  salvos: PontoDecisao[];
  setSalvos: (p: PontoDecisao[]) => void;
  aoSalvar: () => void;
}) {
  const sugestoes = useMemo(() => sugerirPontosDeDecisao(rede, destino, linhas), [rede, destino.ponto, destino.raio, linhas]);
  const chave = (c: Ponto) => `${c.lat.toFixed(4)},${c.lon.toFixed(4)}`;
  const salvoPara = (s: SugestaoDecisao) => salvos.find((p) => chave(p.centro) === chave(s.centro));

  const alternarSugestao = (s: SugestaoDecisao) => {
    const ja = salvoPara(s);
    if (ja) setSalvos(salvos.filter((p) => p !== ja));
    else setSalvos([...salvos, { id: `pd${Date.now().toString(36)}`, nome: s.nome, centro: s.centro, opcoes: s.opcoes }]);
  };
  const alternarOpcao = (s: SugestaoDecisao, linha: string) => {
    const ja = salvoPara(s);
    if (!ja) return;
    const tem = ja.opcoes.some((o) => o.linha === linha);
    const opcoes = tem ? ja.opcoes.filter((o) => o.linha !== linha) : [...ja.opcoes, s.opcoes.find((o) => o.linha === linha)!];
    setSalvos(salvos.map((p) => (p === ja ? { ...ja, opcoes } : p)));
  };
  const renomear = (s: SugestaoDecisao, novo: string) => {
    const ja = salvoPara(s);
    if (ja) setSalvos(salvos.map((p) => (p === ja ? { ...ja, nome: novo } : p)));
  };
  const antigos = salvos.filter((p) => !sugestoes.some((s) => chave(s.centro) === chave(p.centro)));

  return (
    <section>
      <p class="explicacao">
        Lugares onde as linhas escolhidas passam juntas indo para {nome}. Marque os que você usa: cada um vira um painel que
        compara as linhas na hora.
      </p>
      {sugestoes.length === 0 && (
        <Aviso tipo="alerta">
          Nenhum ponto de decisão encontrado com essas linhas. Tente escolher mais linhas ou aumentar o raio.
        </Aviso>
      )}
      <ul class="lista-sugestoes">
        {sugestoes.map((s) => {
          const ja = salvoPara(s);
          return (
            <li key={chave(s.centro)} class={`sugestao ${ja ? 'marcada' : ''}`}>
              <label class="sugestao-topo">
                <input type="checkbox" checked={!!ja} onChange={() => alternarSugestao(s)} />
                <span>
                  <strong>{ja?.nome ?? s.nome}</strong>
                  <span class="linha-detalhe">
                    {s.opcoes.length} das suas linhas · {s.tamanho} linhas no total por ali{s.temTrilho ? ' · estação de trilho ao lado' : ''}
                  </span>
                </span>
              </label>
              {ja && (
                <>
                  <label class="rotulo-pequeno">
                    Nome
                    <input type="text" value={ja.nome} onInput={(e) => renomear(s, (e.target as HTMLInputElement).value)} />
                  </label>
                  <ul class="opcoes-sugestao">
                    {s.opcoes.map((o) => {
                      const l = rede.linha(o.linha);
                      const emb = rede.indiceParada(o.embarque);
                      return (
                        <li key={o.linha}>
                          <label>
                            <input type="checkbox" checked={ja.opcoes.some((x) => x.linha === o.linha)} onChange={() => alternarOpcao(s, o.linha)} />
                            <Selo numero={l?.numero ?? o.linha} />
                            <span class="embarque">embarque: {emb != null ? rede.parada(emb).nome : o.embarque}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              {!ja && (
                <span class="item-decisao-linhas">
                  {s.opcoes.map((o) => (
                    <Selo key={o.linha} numero={rede.linha(o.linha)?.numero ?? o.linha} />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {antigos.length > 0 && (
        <Aviso tipo="alerta">
          {antigos.length} ponto(s) salvo(s) antes não aparecem mais com estas linhas: {antigos.map((p) => p.nome).join(', ')}.{' '}
          <button class="link-botao" onClick={() => setSalvos(salvos.filter((p) => !antigos.includes(p)))}>
            Remover
          </button>
        </Aviso>
      )}
      <Botao tipo="principal" aoClicar={aoSalvar}>
        Salvar {nome} ({salvos.length} ponto(s) de decisão)
      </Botao>
    </section>
  );
}
