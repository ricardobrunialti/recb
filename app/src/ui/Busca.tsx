import { useMemo, useState } from 'preact/hooks';
import { buscarLinhas } from '../core/busca';
import { ehTrilho } from '../core/rede';
import { useConfiguracao, useRede } from '../servicos';
import { Cabecalho, Selo, SemRede } from './comum';

export function Busca({ inicial }: { inicial: string }) {
  const estado = useRede();
  const config = useConfiguracao();
  const [q, setQ] = useState(inicial);
  const resultados = useMemo(
    () => (estado.tipo === 'ok' ? buscarLinhas(estado.rede.linhas.filter((l) => !ehTrilho(l)), q) : []),
    [estado, q],
  );

  return (
    <main>
      <Cabecalho titulo="Buscar linha" />
      <div class="busca-rapida">
        <input
          type="search"
          autoFocus
          placeholder="Número ou nome (ex.: 8000, Lapa)"
          aria-label="Buscar linha"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
        />
      </div>
      {estado.tipo !== 'ok' && <SemRede estado={estado} />}
      {estado.tipo === 'ok' && q.trim() && resultados.length === 0 && <p class="explicacao">Nenhuma linha encontrada.</p>}
      <ul class="lista-simples">
        {resultados.map(({ linha }) => (
          <li key={linha.id}>
            <a class="item-linha" href={`#/linha/${encodeURIComponent(linha.id)}`}>
              <Selo numero={linha.numero} />
              <span class="linha-texto">
                <span class="linha-nome">
                  {linha.nome}
                  {config.linhasFavoritas.includes(linha.id) && ' ★'}
                </span>
                <span class="linha-detalhe">{linha.sentidos.map((s) => s.destino).filter(Boolean).join(' ⇄ ')}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
