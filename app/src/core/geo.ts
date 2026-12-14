export type Ponto = { lat: number; lon: number };

const RAD = Math.PI / 180;

/** Distância em metros (haversine). */
export function distancia(a: Ponto, b: Ponto): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Velocidade de caminhada (m/min) e fator de desvio das ruas sobre a linha reta. */
export const VELOCIDADE_A_PE = 75;
export const FATOR_DESVIO = 1.3;

/** Minutos a pé estimados para uma distância em linha reta. */
export function minutosAPe(metros: number): number {
  if (metros <= 0) return 0;
  return Math.max(1, Math.round((metros * FATOR_DESVIO) / VELOCIDADE_A_PE));
}

/** Decodifica uma "encoded polyline" (precisão 5) em pontos [lat, lon]. */
export function decodificarPolilinha(texto: string): [number, number][] {
  const pontos: [number, number][] = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  const proximo = () => {
    let resultado = 0;
    let desloc = 0;
    let b: number;
    do {
      b = texto.charCodeAt(i++) - 63;
      resultado |= (b & 0x1f) << desloc;
      desloc += 5;
    } while (b >= 0x20);
    return resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
  };
  while (i < texto.length) {
    lat += proximo();
    lon += proximo();
    pontos.push([lat / 1e5, lon / 1e5]);
  }
  return pontos;
}

export function formatarDistancia(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
