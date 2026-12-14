import { useState } from 'preact/hooks';
import { CORES_LINHAS, statusVencido, type RespostaTrilhos, type SituacaoLinha } from '../core/trilhos';
import { situacaoTrilhos, useAtualizacao, useConfiguracao } from '../servicos';
import { Aviso, Cabecalho, Carregando } from './comum';

type Estado = { tipo: 'carregando' } | { tipo: 'ok'; dado: RespostaTrilhos } | { tipo: 'erro'; mensagem: string };

const ROTULO: Record<SituacaoLinha['categoria'], string> = {
  normal: 'Normal',
  atencao: 'Atenção',
  paralisada: 'Paralisada',
  encerrada: 'Encerrada',
  desconhecida: '?',
};

function useSituacao() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  useAtualizacao(
    async () => {
      try {
        const dado = await situacaoTrilhos();
        setEstado(statusVencido(dado) ? { tipo: 'erro', mensagem: 'A informação recebida está desatualizada.' } : { tipo: 'ok', dado });
      } catch (e) {
        setEstado({ tipo: 'erro', mensagem: (e as Error).message });
      }
    },
    120000,
    [],
  );
  return estado;
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function Numero({ n }: { n: number }) {
  return (
    <span class="trilho-numero" style={{ background: CORES_LINHAS[n] ?? '#555' }}>
      {n}
    </span>
  );
}

/** Quadro resumido (tela inicial). */
export function QuadroTrilhos({ linhas: filtro }: { linhas?: number[] }) {
  const config = useConfiguracao();
  const quais = filtro ?? config.linhasTrilho;
  const estado = useSituacao();
  return (
    <section class="cartao" aria-labelledby="titulo-trilhos">
      <div class="cartao-topo">
        <h2 id="titulo-trilhos">Metrô e trem</h2>
        <a href="#/trilhos" class="link-discreto">
          detalhes
        </a>
      </div>
      {estado.tipo === 'carregando' && <Carregando />}
      {estado.tipo === 'erro' && <Aviso tipo="alerta">Status indisponível. {estado.mensagem}</Aviso>}
      {estado.tipo === 'ok' && (
        <ul class="trilhos-lista">
          {quais.map((n) => {
            const l = estado.dado.linhas.find((x) => x.numero === n);
            return (
              <li key={n} class={`trilho trilho-${l?.categoria ?? 'desconhecida'}`}>
                <Numero n={n} />
                <span class="trilho-nome">{l?.nome ?? `Linha ${n}`}</span>
                <span class="trilho-situacao">{l ? l.situacao : 'status indisponível'}</span>
              </li>
            );
          })}
        </ul>
      )}
      {estado.tipo === 'ok' && <p class="rodape-cartao">Atualizado às {hora(estado.dado.consultadoEm)}</p>}
    </section>
  );
}

/** Tela completa, com as descrições das ocorrências. */
export function TelaTrilhos() {
  const config = useConfiguracao();
  const estado = useSituacao();
  return (
    <main>
      <Cabecalho titulo="Metrô e trem" />
      {estado.tipo === 'carregando' && <Carregando />}
      {estado.tipo === 'erro' && <Aviso tipo="erro">Status indisponível. {estado.mensagem}</Aviso>}
      {estado.tipo === 'ok' && (
        <>
          <ul class="trilhos-detalhe">
            {estado.dado.linhas
              .slice()
              .sort((a, b) => Number(!config.linhasTrilho.includes(a.numero)) - Number(!config.linhasTrilho.includes(b.numero)) || a.numero - b.numero)
              .map((l) => (
                <li key={l.numero} class={`trilho trilho-${l.categoria} ${config.linhasTrilho.includes(l.numero) ? 'minha' : ''}`}>
                  <div class="trilho-linha">
                    <Numero n={l.numero} />
                    <span class="trilho-nome">
                      {l.nome} <small>{l.operadora}</small>
                    </span>
                    <span class="etiqueta">{ROTULO[l.categoria]}</span>
                  </div>
                  <p class="trilho-situacao">{l.situacao}</p>
                  {l.descricao && <p class="trilho-descricao">{l.descricao}</p>}
                </li>
              ))}
          </ul>
          <p class="rodape-cartao">
            Fonte: {estado.dado.fonte}. Consultado às {hora(estado.dado.consultadoEm)}; atualiza a cada 2 minutos com a tela aberta.
          </p>
        </>
      )}
    </main>
  );
}
