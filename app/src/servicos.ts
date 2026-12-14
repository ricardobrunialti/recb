// Acesso a dados: banco de linhas, servidor intermediário, busca de endereços e armazenamento local.

import { useEffect, useRef, useState } from 'preact/hooks';
import { Rede, type RedeBruta } from './core/rede';
import { normalizarConfiguracao, type Configuracao } from './core/favoritos';
import type { Ponto } from './core/geo';
import type { LinhaBusca, RespostaPosicaoLinha, RespostaPrevisaoParada } from './core/olhovivo';
import { codigoDaLinha, partesDoNumero } from './core/olhovivo';
import type { RespostaTrilhos } from './core/trilhos';

// ---------- Armazenamento local (só neste celular) ----------

const CHAVE_CONFIG = 'trajetos:config:v1';

export function lerConfiguracao(): Configuracao {
  try {
    const t = localStorage.getItem(CHAVE_CONFIG);
    return normalizarConfiguracao(t ? JSON.parse(t) : null);
  } catch {
    return normalizarConfiguracao(null);
  }
}

export function salvarConfiguracao(c: Configuracao): boolean {
  try {
    localStorage.setItem(CHAVE_CONFIG, JSON.stringify(c));
    return true;
  } catch {
    return false;
  }
}

type Ouvinte = (c: Configuracao) => void;
const ouvintes = new Set<Ouvinte>();
let configAtual: Configuracao | null = null;

export function obterConfiguracao(): Configuracao {
  if (!configAtual) configAtual = lerConfiguracao();
  return configAtual;
}

export function atualizarConfiguracao(f: (c: Configuracao) => Configuracao): boolean {
  configAtual = f(obterConfiguracao());
  const ok = salvarConfiguracao(configAtual);
  ouvintes.forEach((o) => o(configAtual!));
  return ok;
}

export function useConfiguracao(): Configuracao {
  const [c, setC] = useState(obterConfiguracao);
  useEffect(() => {
    ouvintes.add(setC);
    return () => void ouvintes.delete(setC);
  }, []);
  return c;
}

// ---------- Banco de linhas ----------

export type EstadoRede = { tipo: 'carregando' } | { tipo: 'ausente' } | { tipo: 'erro'; mensagem: string } | { tipo: 'ok'; rede: Rede };

let promessaRede: Promise<EstadoRede> | null = null;

async function baixarRede(recarregar = false): Promise<EstadoRede> {
  try {
    const r = await fetch('/data/rede.json', recarregar ? { cache: 'reload' } : undefined);
    if (r.status === 404) return { tipo: 'ausente' };
    if (!r.ok) return { tipo: 'erro', mensagem: `Erro ${r.status} ao baixar o banco de linhas.` };
    const tipo = r.headers.get('content-type') ?? '';
    if (!tipo.includes('json')) return { tipo: 'ausente' };
    const bruta = (await r.json()) as RedeBruta;
    return { tipo: 'ok', rede: new Rede(bruta) };
  } catch (e) {
    return { tipo: 'erro', mensagem: `Não foi possível carregar o banco de linhas (${(e as Error).message}).` };
  }
}

export function carregarRede(): Promise<EstadoRede> {
  if (!promessaRede) {
    promessaRede = baixarRede().then(async (estado) => {
      // confere se há banco mais novo no servidor (arquivo pequeno)
      if (estado.tipo === 'ok') {
        try {
          const v = await fetch('/data/versao.json', { cache: 'no-store' });
          if (v.ok) {
            const { geradoEm } = (await v.json()) as { geradoEm: string };
            if (geradoEm && geradoEm !== estado.rede.bruta.geradoEm) return baixarRede(true);
          }
        } catch {
          /* sem internet: segue com o banco guardado */
        }
      }
      return estado;
    });
  }
  return promessaRede;
}

export function useRede(): EstadoRede {
  const [estado, setEstado] = useState<EstadoRede>({ tipo: 'carregando' });
  useEffect(() => {
    let vivo = true;
    carregarRede().then((e) => vivo && setEstado(e));
    return () => {
      vivo = false;
    };
  }, []);
  return estado;
}

let promessaTrajetos: Promise<Record<string, string>> | null = null;
export function carregarTrajetos(): Promise<Record<string, string>> {
  if (!promessaTrajetos) {
    promessaTrajetos = fetch('/data/trajetos.json')
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  }
  return promessaTrajetos;
}

// ---------- Servidor intermediário ----------

async function api<T>(caminho: string): Promise<T> {
  const r = await fetch(caminho, { cache: 'no-store' });
  let dado: unknown = null;
  try {
    dado = await r.json();
  } catch {
    /* resposta sem JSON */
  }
  if (!r.ok) {
    const erro = (dado as { erro?: string } | null)?.erro;
    throw new Error(erro || `O servidor respondeu ${r.status}.`);
  }
  return dado as T;
}

export const previsaoParada = (codigoParada: string) =>
  api<RespostaPrevisaoParada>(`/api/olhovivo/Previsao/Parada?codigoParada=${encodeURIComponent(codigoParada)}`);

export const posicaoLinha = (cl: number) => api<RespostaPosicaoLinha>(`/api/olhovivo/Posicao/Linha?codigoLinha=${cl}`);

export const situacaoTrilhos = () => api<RespostaTrilhos>('/api/trilhos/status');

const cacheCodigos = new Map<string, Promise<LinhaBusca[]>>();
/** Códigos internos (cl) dos dois sentidos de uma linha. */
export async function codigosDaLinha(numero: string): Promise<{ 0: number | null; 1: number | null }> {
  const { lt } = partesDoNumero(numero);
  if (!cacheCodigos.has(lt)) {
    const p = api<LinhaBusca[]>(`/api/olhovivo/Linha/Buscar?termosBusca=${encodeURIComponent(lt)}`);
    p.catch(() => cacheCodigos.delete(lt));
    cacheCodigos.set(lt, p);
  }
  const resultados = await cacheCodigos.get(lt)!;
  return { 0: codigoDaLinha(resultados, numero, 0), 1: codigoDaLinha(resultados, numero, 1) };
}

// ---------- Busca de endereços (OpenStreetMap) ----------

export type Endereco = { nome: string; ponto: Ponto };

/** Procura um endereço na Grande São Paulo. O texto digitado vai para o serviço do OpenStreetMap. */
export async function buscarEndereco(texto: string): Promise<Endereco[]> {
  const url =
    'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=br&bounded=1' +
    `&viewbox=-47.10,-23.25,-46.30,-24.05&q=${encodeURIComponent(texto)}`;
  const r = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
  if (!r.ok) throw new Error(`A busca de endereços respondeu ${r.status}.`);
  const lista = (await r.json()) as { display_name: string; lat: string; lon: string }[];
  return lista.map((x) => ({ nome: x.display_name, ponto: { lat: Number(x.lat), lon: Number(x.lon) } }));
}

// ---------- Utilidades de tela ----------

/** Executa `tarefa` agora e a cada `intervaloMs`, só enquanto a tela estiver visível (economiza bateria e dados). */
export function useAtualizacao(tarefa: () => Promise<void> | void, intervaloMs: number, deps: unknown[]) {
  const ref = useRef(tarefa);
  ref.current = tarefa;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ativo = true;
    const rodar = async () => {
      clearTimeout(timer);
      if (!ativo || document.visibilityState !== 'visible') return;
      try {
        await ref.current();
      } finally {
        if (ativo) timer = setTimeout(rodar, intervaloMs);
      }
    };
    const aoMudar = () => {
      if (document.visibilityState === 'visible') rodar();
      else clearTimeout(timer);
    };
    document.addEventListener('visibilitychange', aoMudar);
    rodar();
    return () => {
      ativo = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', aoMudar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export type EstadoPosicao = { ponto: Ponto | null; erro: string | null; precisao: number | null };

/** Localização do usuário (baixa precisão, para poupar bateria). */
export function usePosicao(ativo = true): EstadoPosicao {
  const [estado, setEstado] = useState<EstadoPosicao>({ ponto: null, erro: null, precisao: null });
  useEffect(() => {
    if (!ativo) return;
    if (!('geolocation' in navigator)) {
      setEstado({ ponto: null, erro: 'Este navegador não informa a localização.', precisao: null });
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => setEstado({ ponto: { lat: p.coords.latitude, lon: p.coords.longitude }, erro: null, precisao: p.coords.accuracy }),
      (e) =>
        setEstado((s) => ({
          ...s,
          erro: e.code === e.PERMISSION_DENIED ? 'Permissão de localização negada.' : 'Localização indisponível.',
        })),
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [ativo]);
  return estado;
}

/** Pede a localização uma vez. */
export function localizarUmaVez(): Promise<Ponto> {
  return new Promise((ok, falha) => {
    if (!('geolocation' in navigator)) return falha(new Error('Este navegador não informa a localização.'));
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => falha(new Error(e.code === e.PERMISSION_DENIED ? 'Permissão de localização negada.' : 'Localização indisponível.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  });
}

export function navegar(rota: string) {
  location.hash = rota;
}
