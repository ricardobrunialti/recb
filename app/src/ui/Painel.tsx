import { useMemo, useState } from 'preact/hooks';
import { avaliarPlano, type OpcaoAvaliada, type ResultadoPainel } from '../core/avaliacao';
import { trilhosPerto } from '../core/decisao';
import type { RespostaPrevisaoParada } from '../core/olhovivo';
import type { Rede } from '../core/rede';
import { previsaoParada, useAtualizacao, useConfiguracao, usePosicao, useRede } from '../servicos';
import { Aviso, Cabecalho, Carregando, Selo, SemRede } from './comum';
import { QuadroTrilhos } from './Trilhos';

const INTERVALO_MS = 20000;

export function Painel({ favoritoId, pontoId }: { favoritoId: string; pontoId: string }) {
  const estado = useRede();
  const config = useConfiguracao();
  const fav = config.favoritos.find((f) => f.id === favoritoId);
  const pd = fav?.pontosDecisao.find((p) => p.id === pontoId);

  if (!fav || !pd) {
    return (
      <main>
        <Cabecalho titulo="Painel" />
        <Aviso tipo="erro">Este ponto de decisão não existe mais.</Aviso>
      </main>
    );
  }
  if (estado.tipo !== 'ok') {
    return (
      <main>
        <Cabecalho titulo={`${pd.nome} → ${fav.nome}`} />
        <SemRede estado={estado} />
      </main>
    );
  }
  return <PainelAoVivo rede={estado.rede} titulo={`${pd.nome} → ${fav.nome}`} destinoNome={fav.nome} favorito={fav} pontoId={pontoId} />;
}

function PainelAoVivo({
  rede,
  titulo,
  destinoNome,
  favorito,
  pontoId,
}: {
  rede: Rede;
  titulo: string;
  destinoNome: string;
  favorito: NonNullable<ReturnType<typeof useConfiguracao>['favoritos'][number]>;
  pontoId: string;
}) {
  const pd = favorito.pontosDecisao.find((p) => p.id === pontoId)!;
  const posicao = usePosicao(true);
  const [previsoes, setPrevisoes] = useState<Map<string, RespostaPrevisaoParada | null> | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizadoEm, setAtualizadoEm] = useState<number | null>(null);
  const paradas = useMemo(() => [...new Set(pd.opcoes.map((o) => o.embarque))], [pd]);
  const trilhos = useMemo(() => trilhosPerto(rede, pd.centro).map(Number).filter(Number.isFinite), [rede, pd]);

  useAtualizacao(
    async () => {
      const resultados = await Promise.allSettled(paradas.map((id) => previsaoParada(id)));
      const mapa = new Map<string, RespostaPrevisaoParada | null>();
      let falhas = 0;
      let ultimoErro = '';
      resultados.forEach((r, i) => {
        if (r.status === 'fulfilled') mapa.set(paradas[i], r.value);
        else {
          falhas++;
          ultimoErro = (r.reason as Error).message;
          mapa.set(paradas[i], null);
        }
      });
      setPrevisoes(mapa);
      setErro(falhas === paradas.length ? ultimoErro : falhas ? `Sem previsão para ${falhas} ponto(s).` : null);
      setAtualizadoEm(Date.now());
    },
    INTERVALO_MS,
    [paradas.join(',')],
  );

  const resultado: ResultadoPainel | null = useMemo(
    () =>
      previsoes &&
      avaliarPlano({ rede, opcoes: pd.opcoes, centro: pd.centro, destino: favorito.ponto, previsoes, usuario: posicao.ponto }),
    [previsoes, posicao.ponto?.lat, posicao.ponto?.lon, rede, pd, favorito],
  );

  return (
    <main>
      <Cabecalho titulo={titulo} />
      {!previsoes && <Carregando texto="Consultando a SPTrans…" />}
      {erro && <Aviso tipo={previsoes && erro.startsWith('Sem previsão') ? 'alerta' : 'erro'}>{erro}</Aviso>}
      {resultado && (
        <>
          <p class="painel-info">
            Agora: <strong>{resultado.hora}</strong>
            {atualizadoEm && <> · atualiza a cada {INTERVALO_MS / 1000} s</>}
          </p>
          {resultado.aCaminho && (
            <Aviso>
              Você ainda não está em {pd.nome}: os tempos a pé contam a partir de lá. Ônibus que chegam antes de você
              também aparecem, para você decidir.
            </Aviso>
          )}
          <ol class="opcoes-painel">
            {resultado.opcoes.map((o, i) => (
              <CartaoOpcao key={`${o.opcao.linha}:${o.opcao.sentido}`} o={o} primeiro={i === 0 && o.chegadaMin != null} destino={destinoNome} />
            ))}
          </ol>
          <p class="rodape-cartao">
            Chegada estimada = caminhada até o ponto + espera pelo ônibus (SPTrans, ao vivo) + viagem (tabela da SPTrans) +
            caminhada até {destinoNome}. Fila e lotação não entram na conta: a decisão é sua.
          </p>
        </>
      )}
      {trilhos.length > 0 && <QuadroTrilhos linhas={trilhos} />}
    </main>
  );
}

function CartaoOpcao({ o, primeiro, destino }: { o: OpcaoAvaliada; primeiro: boolean; destino: string }) {
  if (o.invalida) {
    return (
      <li class="opcao opcao-invalida">
        <Selo numero={o.numero} />
        <span>Esta linha ou parada não existe mais no banco de linhas atual. Revise a configuração.</span>
      </li>
    );
  }
  return (
    <li class={`opcao ${primeiro ? 'opcao-melhor' : ''} ${o.chegadaMin == null ? 'opcao-sem' : ''}`}>
      <div class="opcao-topo">
        <a href={`#/linha/${encodeURIComponent(o.opcao.linha)}`} aria-label={`Ver a linha ${o.numero} no mapa`}>
          <Selo numero={o.numero} />
        </a>
        <span class="opcao-destino">sentido {o.destinoLinha || o.nome}</span>
        <span class="opcao-chegada">
          {o.chegadaHora ? (
            <>
              <small>chega em {destino}</small>
              <strong>{o.chegadaHora}</strong>
            </>
          ) : (
            <small>sem previsão</small>
          )}
        </span>
      </div>
      <p class="opcao-linha">
        Embarque: {o.embarque.nome} · {o.minutosAteEmbarque} min a pé
      </p>
      {o.proximos.length > 0 ? (
        <p class="opcao-linha">
          Próximos:{' '}
          {o.proximos.map((v, i) => (
            <span key={v.veiculo} class={`onibus ${v === o.escolhido ? 'onibus-escolhido' : ''} ${v.gpsVelho ? 'onibus-velho' : ''}`}>
              {i > 0 && ', '}
              {v.minutos === 0 ? 'chegando' : `${v.minutos} min`}
              {v.gpsVelho && <abbr title={`GPS sem atualizar há ${v.idadeGps} min`}> ⚠</abbr>}
            </span>
          ))}
          {o.escolhido && o.esperaMin != null && <> · espera de {o.esperaMin} min no ponto</>}
        </p>
      ) : (
        <p class="opcao-linha">Nenhum ônibus com previsão para este ponto agora.</p>
      )}
      <p class="opcao-linha discreto">
        Viagem ~{o.viagemMin} min + {o.minutosAteDestino} min a pé até {destino}
      </p>
    </li>
  );
}
