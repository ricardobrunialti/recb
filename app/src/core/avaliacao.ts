import { distancia, minutosAPe, type Ponto } from './geo';
import type { OpcaoPlano } from './favoritos';
import { idadeGpsMin, minutosAte, slDaDirecao, somarMinutos, type RespostaPrevisaoParada } from './olhovivo';
import type { Rede } from './rede';

/** Se o usuário estiver a mais que isso do ponto de decisão, os tempos a pé partem do centro do ponto. */
export const DISTANCIA_A_CAMINHO = 600;
/** Posição de GPS mais velha que isso é sinalizada. */
export const GPS_VELHO_MIN = 5;

export type OnibusPrevisto = {
  veiculo: string;
  /** minutos até chegar ao ponto de embarque */
  minutos: number;
  horario: string;
  acessivel: boolean;
  idadeGps: number | null;
  gpsVelho: boolean;
};

export type OpcaoAvaliada = {
  opcao: OpcaoPlano;
  numero: string;
  nome: string;
  destinoLinha: string;
  embarque: { id: string; nome: string; ponto: Ponto };
  minutosAteEmbarque: number;
  proximos: OnibusPrevisto[];
  /** o primeiro ônibus que dá tempo de pegar, já descontada a caminhada */
  escolhido: OnibusPrevisto | null;
  esperaMin: number | null;
  viagemMin: number;
  minutosAteDestino: number;
  /** minutos, a partir de agora, até chegar ao destino */
  chegadaMin: number | null;
  chegadaHora: string | null;
  /** a opção não existe mais no banco de linhas atual */
  invalida: boolean;
};

export type ResultadoPainel = {
  hora: string;
  /** os tempos a pé partem do centro do ponto de decisão (usuário ainda a caminho) */
  aCaminho: boolean;
  opcoes: OpcaoAvaliada[];
};

/**
 * Compara as opções do plano pela chegada estimada no destino:
 * caminhada até o ponto + espera pelo ônibus (ao vivo) + viagem + caminhada final.
 */
export function avaliarPlano(params: {
  rede: Rede;
  opcoes: OpcaoPlano[];
  centro: Ponto;
  destino: Ponto;
  /** previsões por id de parada de embarque */
  previsoes: Map<string, RespostaPrevisaoParada | null>;
  usuario?: Ponto | null;
  agoraMs?: number;
  horaServidor?: string;
}): ResultadoPainel {
  const { rede, opcoes, centro, destino, previsoes, usuario } = params;
  const agoraMs = params.agoraMs ?? Date.now();
  const hora =
    params.horaServidor ??
    [...previsoes.values()].find((p) => p?.hr)?.hr ??
    new Date(agoraMs).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  const aCaminho = !usuario || distancia(usuario, centro) > DISTANCIA_A_CAMINHO;
  const origem = aCaminho ? centro : usuario!;

  const avaliadas = opcoes.map((opcao): OpcaoAvaliada => {
    const linha = rede.linha(opcao.linha);
    const sentido = linha?.sentidos.find((s) => s.dir === opcao.sentido);
    const iEmb = rede.indiceParada(opcao.embarque);
    const iDes = rede.indiceParada(opcao.desembarque);
    const posEmb = sentido && iEmb != null ? sentido.paradas.indexOf(iEmb) : -1;
    const posDes = sentido && iDes != null ? sentido.paradas.lastIndexOf(iDes) : -1;
    if (!linha || !sentido || iEmb == null || iDes == null || posEmb < 0 || posDes <= posEmb) {
      return {
        opcao,
        numero: linha?.numero ?? opcao.linha,
        nome: linha?.nome ?? '',
        destinoLinha: sentido?.destino ?? '',
        embarque: { id: opcao.embarque, nome: '', ponto: centro },
        minutosAteEmbarque: 0,
        proximos: [],
        escolhido: null,
        esperaMin: null,
        viagemMin: 0,
        minutosAteDestino: 0,
        chegadaMin: null,
        chegadaHora: null,
        invalida: true,
      };
    }
    const pEmb = rede.parada(iEmb);
    const pontoEmb = { lat: pEmb.lat, lon: pEmb.lon };
    const minutosAteEmbarque = minutosAPe(distancia(origem, pontoEmb));
    const viagemMin = sentido.min[posDes] - sentido.min[posEmb];
    const minutosAteDestino = minutosAPe(distancia(rede.ponto(iDes), destino));

    const prev = previsoes.get(opcao.embarque);
    const sl = slDaDirecao(opcao.sentido);
    const linhaPrev = prev?.p?.l?.find((l) => l.c === linha.numero && l.sl === sl);
    const proximos: OnibusPrevisto[] = (linhaPrev?.vs ?? [])
      .map((v) => {
        const minutos = minutosAte(prev!.hr, v.t);
        const idade = idadeGpsMin(v.ta, agoraMs);
        return {
          veiculo: String(v.p),
          minutos: minutos ?? NaN,
          horario: v.t,
          acessivel: !!v.a,
          idadeGps: idade,
          gpsVelho: idade != null && idade > GPS_VELHO_MIN,
        };
      })
      .filter((v) => Number.isFinite(v.minutos) && v.minutos >= 0)
      .sort((a, b) => a.minutos - b.minutos);

    const escolhido = proximos.find((v) => v.minutos >= minutosAteEmbarque) ?? null;
    const chegadaMin = escolhido ? escolhido.minutos + viagemMin + minutosAteDestino : null;
    return {
      opcao,
      numero: linha.numero,
      nome: linha.nome,
      destinoLinha: sentido.destino,
      embarque: { id: pEmb.id, nome: pEmb.nome, ponto: pontoEmb },
      minutosAteEmbarque,
      proximos: proximos.slice(0, 3),
      escolhido,
      esperaMin: escolhido ? escolhido.minutos - minutosAteEmbarque : null,
      viagemMin,
      minutosAteDestino,
      chegadaMin,
      chegadaHora: chegadaMin == null ? null : somarMinutos(hora, chegadaMin),
      invalida: false,
    };
  });

  avaliadas.sort((a, b) => {
    if (a.chegadaMin == null && b.chegadaMin == null) return Number(a.invalida) - Number(b.invalida);
    if (a.chegadaMin == null) return 1;
    if (b.chegadaMin == null) return -1;
    return a.chegadaMin - b.chegadaMin;
  });
  return { hora, aCaminho, opcoes: avaliadas };
}
