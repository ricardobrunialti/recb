import { useState } from 'preact/hooks';
import { FAVORITOS_FIXOS } from '../core/favoritos';
import { resumoValidade } from '../core/rede';
import { navegar, useConfiguracao, useRede } from '../servicos';
import { Aviso, Selo, SemRede } from './comum';
import { QuadroTrilhos } from './Trilhos';

export function Inicio() {
  const config = useConfiguracao();
  const estado = useRede();
  const [busca, setBusca] = useState('');

  return (
    <main>
      <header class="cabecalho cabecalho-inicio">
        <h1>Trajetos</h1>
      </header>

      <form
        class="busca-rapida"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          navegar(`/busca/${encodeURIComponent(busca.trim())}`);
        }}
      >
        <input
          type="search"
          placeholder="Buscar linha: número ou nome"
          aria-label="Buscar linha"
          value={busca}
          onInput={(e) => setBusca((e.target as HTMLInputElement).value)}
        />
        <button class="botao botao-principal" type="submit">
          Buscar
        </button>
      </form>

      {estado.tipo !== 'ok' && <SemRede estado={estado} />}

      {FAVORITOS_FIXOS.map(({ id, nome }) => {
        const f = config.favoritos.find((x) => x.id === id);
        return (
          <section class="cartao" key={id} aria-labelledby={`fav-${id}`}>
            <div class="cartao-topo">
              <h2 id={`fav-${id}`}>{nome}</h2>
              <a href={`#/favorito/${id}`} class="link-discreto">
                {f ? 'editar' : ''}
              </a>
            </div>
            {!f && (
              <>
                <p class="explicacao">Defina o endereço e o raio, escolha as linhas e o app monta os pontos de decisão.</p>
                <a class="botao botao-principal largo" href={`#/favorito/${id}`}>
                  Configurar {nome}
                </a>
              </>
            )}
            {f && f.pontosDecisao.length === 0 && (
              <p class="explicacao">
                {f.linhas.length} linha(s) escolhida(s), mas nenhum ponto de decisão salvo.{' '}
                <a href={`#/favorito/${id}`}>Completar</a>
              </p>
            )}
            {f && f.pontosDecisao.length > 0 && (
              <ul class="lista-decisao">
                {f.pontosDecisao.map((pd) => (
                  <li key={pd.id}>
                    <a class="item-decisao" href={`#/painel/${f.id}/${pd.id}`}>
                      <span class="item-decisao-titulo">
                        {pd.nome} → {f.nome}
                      </span>
                      <span class="item-decisao-linhas">
                        {pd.opcoes.map((o) => (
                          <Selo key={o.linha} numero={o.linha} />
                        ))}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <QuadroTrilhos />

      {config.linhasFavoritas.length > 0 && (
        <section class="cartao" aria-labelledby="titulo-favoritas">
          <h2 id="titulo-favoritas">Linhas favoritas</h2>
          <ul class="lista-simples">
            {config.linhasFavoritas.map((id) => {
              const l = estado.tipo === 'ok' ? estado.rede.linha(id) : undefined;
              return (
                <li key={id}>
                  <a href={`#/linha/${encodeURIComponent(id)}`} class="item-linha">
                    <Selo numero={l?.numero ?? id} />
                    <span>{l?.nome ?? ''}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {estado.tipo === 'ok' && <RodapeRede validade={resumoValidade(estado.rede.bruta)} geradoEm={estado.rede.bruta.geradoEm} />}
    </main>
  );
}

function RodapeRede({ validade, geradoEm }: { validade: { vencido: boolean; texto: string }; geradoEm: string }) {
  const data = new Date(geradoEm).toLocaleDateString('pt-BR');
  return validade.vencido ? (
    <Aviso tipo="alerta">
      Banco de linhas {validade.texto}. Linhas podem ter mudado: gere um banco novo a partir do GTFS da SPTrans.
    </Aviso>
  ) : (
    <p class="rodape">
      Banco de linhas de {data}, {validade.texto}.
    </p>
  );
}
