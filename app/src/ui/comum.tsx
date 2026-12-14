import type { ComponentChildren } from 'preact';
import { navegar } from '../servicos';

export function Cabecalho({ titulo, voltar = '#/', acao }: { titulo: string; voltar?: string | null; acao?: ComponentChildren }) {
  return (
    <header class="cabecalho">
      {voltar != null && (
        <a class="voltar" href={voltar} aria-label="Voltar">
          ‹
        </a>
      )}
      <h1>{titulo}</h1>
      {acao && <div class="acao">{acao}</div>}
    </header>
  );
}

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'alerta' | 'erro'; children: ComponentChildren }) {
  return (
    <div class={`aviso aviso-${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <p class="carregando" role="status">
      <span class="giro" aria-hidden="true" /> {texto}
    </p>
  );
}

/** Selo com o número da linha. */
export function Selo({ numero, cor }: { numero: string; cor?: string | null }) {
  return (
    <span class="selo" style={cor ? { background: `#${cor}` } : undefined}>
      {numero}
    </span>
  );
}

export function Botao({
  children,
  aoClicar,
  tipo = 'normal',
  desativado,
  rotulo,
}: {
  children: ComponentChildren;
  aoClicar: () => void;
  tipo?: 'normal' | 'principal' | 'discreto';
  desativado?: boolean;
  rotulo?: string;
}) {
  return (
    <button class={`botao botao-${tipo}`} onClick={aoClicar} disabled={desativado} aria-label={rotulo}>
      {children}
    </button>
  );
}

export function Link({ para, children, classe = '' }: { para: string; children: ComponentChildren; classe?: string }) {
  return (
    <a
      href={para}
      class={classe}
      onClick={(e) => {
        e.preventDefault();
        navegar(para.replace(/^#/, ''));
      }}
    >
      {children}
    </a>
  );
}

export function SemRede({ estado }: { estado: { tipo: string; mensagem?: string } }) {
  if (estado.tipo === 'carregando') return <Carregando texto="Carregando o banco de linhas…" />;
  if (estado.tipo === 'erro') return <Aviso tipo="erro">{estado.mensagem}</Aviso>;
  return (
    <Aviso tipo="alerta">
      O banco de linhas da SPTrans ainda não foi carregado no app. Sem ele não dá para escolher linhas pelo raio nem montar
      os planos. Veja como gerar no arquivo LEIAME do projeto.
    </Aviso>
  );
}
