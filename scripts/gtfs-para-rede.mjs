#!/usr/bin/env node
// Converte o GTFS da SPTrans (arquivo .zip ou pasta) no banco de linhas compacto
// que o app baixa: app/public/data/rede.json e app/public/data/trajetos.json.
//
// Uso:
//   npm run rede -- caminho/para/gtfs.zip
//   npm run rede -- caminho/para/gtfs.zip --saida outra/pasta
//
// O GTFS é baixado na área de desenvolvedores da SPTrans (exige login).

import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';

export const VERSAO_FORMATO = 1;

/** Lê CSV no formato GTFS (aspas, vírgulas dentro de aspas, CRLF, BOM). */
export function lerCsv(texto) {
  if (texto.charCodeAt(0) === 0xfeff) texto = texto.slice(1);
  const linhas = [];
  let campo = '';
  let linha = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          aspas = false;
        }
      } else {
        campo += c;
      }
    } else if (c === '"') {
      aspas = true;
    } else if (c === ',') {
      linha.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo);
      campo = '';
      if (linha.length > 1 || linha[0] !== '') linhas.push(linha);
      linha = [];
    } else {
      campo += c;
    }
  }
  if (campo !== '' || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  if (!linhas.length) return [];
  const cab = linhas[0].map((h) => h.trim());
  return linhas.slice(1).map((l) => {
    const o = {};
    cab.forEach((h, k) => {
      o[h] = (l[k] ?? '').trim();
    });
    return o;
  });
}

/** Distância em metros entre dois pontos (fórmula de haversine). */
export function distancia(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** "25:10:00" -> segundos (o GTFS permite horas acima de 24). */
export function segundos(hhmmss) {
  if (!hhmmss) return null;
  const p = hhmmss.split(':').map(Number);
  if (p.length < 2 || p.some((n) => Number.isNaN(n))) return null;
  return p[0] * 3600 + p[1] * 60 + (p[2] || 0);
}

/** Simplificação de Douglas-Peucker; pontos [lat, lon], tolerância em metros. */
export function simplificar(pontos, toleranciaM = 8) {
  if (pontos.length <= 2) return pontos.slice();
  const lat0 = pontos[0][0] * (Math.PI / 180);
  const kx = 111320 * Math.cos(lat0);
  const ky = 110540;
  const xy = pontos.map(([la, lo]) => [lo * kx, la * ky]);
  const manter = new Uint8Array(pontos.length);
  manter[0] = 1;
  manter[pontos.length - 1] = 1;
  const pilha = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [a, b] = pilha.pop();
    let maxD = 0;
    let idx = -1;
    const [ax, ay] = xy[a];
    const [bx, by] = xy[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i];
      let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > toleranciaM && idx > 0) {
      manter[idx] = 1;
      pilha.push([a, idx], [idx, b]);
    }
  }
  return pontos.filter((_, i) => manter[i]);
}

/** Codifica pontos [lat, lon] no formato "encoded polyline" (precisão 5). */
export function codificarPolilinha(pontos) {
  let saida = '';
  let pLat = 0;
  let pLon = 0;
  const cod = (v) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    let s = '';
    while (n >= 0x20) {
      s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    return s + String.fromCharCode(n + 63);
  };
  for (const [la, lo] of pontos) {
    const iLat = Math.round(la * 1e5);
    const iLon = Math.round(lo * 1e5);
    saida += cod(iLat - pLat) + cod(iLon - pLon);
    pLat = iLat;
    pLon = iLon;
  }
  return saida;
}

const TIPOS_TRILHO = new Set([0, 1, 2, 12]);

/**
 * Converte as tabelas GTFS (já lidas como texto) no banco compacto.
 * @param {(nome: string) => string | null} lerArquivo devolve o texto de um arquivo GTFS, ou null.
 */
export function converter(lerArquivo, { geradoEm = new Date().toISOString() } = {}) {
  const obrig = (nome) => {
    const t = lerArquivo(nome);
    if (t == null) throw new Error(`Arquivo ${nome} não encontrado no GTFS.`);
    return lerCsv(t);
  };
  const stops = obrig('stops.txt');
  const routes = obrig('routes.txt');
  const trips = obrig('trips.txt');
  const stopTimes = obrig('stop_times.txt');
  const shapesTxt = lerArquivo('shapes.txt');
  const shapes = shapesTxt ? lerCsv(shapesTxt) : [];
  const feedInfoTxt = lerArquivo('feed_info.txt');
  const feedInfo = feedInfoTxt ? lerCsv(feedInfoTxt)[0] : null;
  const calendarTxt = lerArquivo('calendar.txt');
  const calendar = calendarTxt ? lerCsv(calendarTxt) : [];

  // Paradas
  const indiceParada = new Map();
  const paradas = { id: [], nome: [], lat: [], lon: [] };
  for (const s of stops) {
    if (s.location_type && s.location_type !== '0') continue;
    const lat = Number(s.stop_lat);
    const lon = Number(s.stop_lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    indiceParada.set(s.stop_id, paradas.id.length);
    paradas.id.push(s.stop_id);
    paradas.nome.push(s.stop_name);
    paradas.lat.push(Math.round(lat * 1e5));
    paradas.lon.push(Math.round(lon * 1e5));
  }

  // Horários por viagem
  const horarios = new Map();
  for (const st of stopTimes) {
    let lista = horarios.get(st.trip_id);
    if (!lista) horarios.set(st.trip_id, (lista = []));
    lista.push({
      seq: Number(st.stop_sequence),
      parada: st.stop_id,
      t: segundos(st.arrival_time) ?? segundos(st.departure_time),
    });
  }

  // Pontos de trajeto
  const pontosTrajeto = new Map();
  for (const p of shapes) {
    let lista = pontosTrajeto.get(p.shape_id);
    if (!lista) pontosTrajeto.set(p.shape_id, (lista = []));
    lista.push([Number(p.shape_pt_sequence), Number(p.shape_pt_lat), Number(p.shape_pt_lon)]);
  }

  // Escolhe uma viagem representativa por linha e sentido (a que tem mais paradas)
  const representativa = new Map();
  for (const t of trips) {
    const dir = t.direction_id === '1' ? 1 : 0;
    const chave = `${t.route_id}\u0000${dir}`;
    const n = horarios.get(t.trip_id)?.length ?? 0;
    const atual = representativa.get(chave);
    if (!atual || n > atual.n) representativa.set(chave, { trip: t, n, dir });
  }

  const linhas = [];
  const trajetos = {};
  const usadasPorTrilho = new Set();
  for (const r of routes) {
    const tipo = Number(r.route_type);
    const sentidos = [];
    for (const dir of [0, 1]) {
      const rep = representativa.get(`${r.route_id}\u0000${dir}`);
      if (!rep || rep.n < 2) continue;
      const seq = horarios
        .get(rep.trip.trip_id)
        .slice()
        .sort((a, b) => a.seq - b.seq)
        .filter((x) => indiceParada.has(x.parada));
      if (seq.length < 2) continue;
      const idx = seq.map((x) => indiceParada.get(x.parada));
      const min = minutosAcumulados(seq, idx, paradas);
      if (TIPOS_TRILHO.has(tipo)) idx.forEach((i) => usadasPorTrilho.add(i));
      sentidos.push({ dir, destino: rep.trip.trip_headsign || '', paradas: idx, min });
      const pts = pontosTrajeto.get(rep.trip.shape_id);
      if (pts && pts.length > 1) {
        pts.sort((a, b) => a[0] - b[0]);
        trajetos[`${r.route_id}:${dir}`] = codificarPolilinha(
          simplificar(pts.map(([, la, lo]) => [la, lo])),
        );
      } else {
        trajetos[`${r.route_id}:${dir}`] = codificarPolilinha(
          idx.map((i) => [paradas.lat[i] / 1e5, paradas.lon[i] / 1e5]),
        );
      }
    }
    if (!sentidos.length) continue;
    linhas.push({
      id: r.route_id,
      numero: r.route_short_name || r.route_id,
      nome: r.route_long_name || '',
      tipo,
      cor: r.route_color || null,
      sentidos,
    });
  }

  linhas.sort((a, b) => a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }));

  let validade = null;
  if (feedInfo?.feed_start_date || feedInfo?.feed_end_date) {
    validade = { inicio: feedInfo.feed_start_date || null, fim: feedInfo.feed_end_date || null };
  } else if (calendar.length) {
    const ini = calendar.map((c) => c.start_date).filter(Boolean).sort();
    const fim = calendar.map((c) => c.end_date).filter(Boolean).sort();
    validade = { inicio: ini[0] ?? null, fim: fim[fim.length - 1] ?? null };
  }

  const rede = {
    versao: VERSAO_FORMATO,
    geradoEm,
    fonte: 'GTFS SPTrans',
    validade,
    paradas: { ...paradas, trilho: paradas.id.map((_, i) => (usadasPorTrilho.has(i) ? 1 : 0)) },
    linhas,
  };
  return { rede, trajetos };
}

/** Minutos acumulados desde a primeira parada; interpola horários ausentes pela distância. */
function minutosAcumulados(seq, idx, paradas) {
  const n = seq.length;
  const dist = [0];
  for (let k = 1; k < n; k++) {
    const a = idx[k - 1];
    const b = idx[k];
    dist.push(
      dist[k - 1] +
        distancia(paradas.lat[a] / 1e5, paradas.lon[a] / 1e5, paradas.lat[b] / 1e5, paradas.lon[b] / 1e5),
    );
  }
  const t = seq.map((x) => x.t);
  const conhecidos = t.map((v, k) => (v == null ? -1 : k)).filter((k) => k >= 0);
  const VEL_PADRAO = 300; // metros por minuto (~18 km/h), quando não há horário nenhum
  const seg = new Array(n);
  if (conhecidos.length === 0) {
    for (let k = 0; k < n; k++) seg[k] = (dist[k] / VEL_PADRAO) * 60;
  } else {
    for (let k = 0; k < n; k++) {
      if (t[k] != null) {
        seg[k] = t[k];
        continue;
      }
      const ant = conhecidos.filter((c) => c < k).pop();
      const prox = conhecidos.find((c) => c > k);
      if (ant != null && prox != null && dist[prox] > dist[ant]) {
        const f = (dist[k] - dist[ant]) / (dist[prox] - dist[ant]);
        seg[k] = t[ant] + f * (t[prox] - t[ant]);
      } else if (ant != null) {
        seg[k] = t[ant] + ((dist[k] - dist[ant]) / VEL_PADRAO) * 60;
      } else {
        seg[k] = t[prox] - ((dist[prox] - dist[k]) / VEL_PADRAO) * 60;
      }
    }
  }
  const base = seg[0];
  let anterior = 0;
  return seg.map((s) => {
    const m = Math.max(anterior, Math.round((s - base) / 60));
    anterior = m;
    return m;
  });
}

function leitorDe(caminho) {
  const info = statSync(caminho);
  if (info.isDirectory()) {
    const nomes = new Set(readdirSync(caminho));
    return (nome) => (nomes.has(nome) ? readFileSync(join(caminho, nome), 'utf8') : null);
  }
  const arquivos = unzipSync(new Uint8Array(readFileSync(caminho)));
  const porNome = new Map();
  for (const [nome, dados] of Object.entries(arquivos)) {
    porNome.set(nome.split('/').pop(), dados);
  }
  return (nome) => (porNome.has(nome) ? strFromU8(porNome.get(nome)) : null);
}

function principal(args) {
  const entrada = args.find((a) => !a.startsWith('--'));
  const iSaida = args.indexOf('--saida');
  const saida = resolve(iSaida >= 0 ? args[iSaida + 1] : 'app/public/data');
  if (!entrada) {
    console.error('Uso: npm run rede -- caminho/para/gtfs.zip [--saida pasta]');
    process.exit(1);
  }
  const { rede, trajetos } = converter(leitorDe(resolve(entrada)));
  mkdirSync(saida, { recursive: true });
  writeFileSync(join(saida, 'rede.json'), JSON.stringify(rede));
  writeFileSync(join(saida, 'trajetos.json'), JSON.stringify(trajetos));
  // arquivo pequeno que o app consulta para saber se há banco novo
  writeFileSync(join(saida, 'versao.json'), JSON.stringify({ geradoEm: rede.geradoEm, validade: rede.validade }));
  const trilhos = rede.linhas.filter((l) => TIPOS_TRILHO.has(l.tipo)).length;
  console.log(
    `Banco gerado em ${saida}: ${rede.paradas.id.length} paradas, ${rede.linhas.length} linhas ` +
      `(${trilhos} de metrô/trem). Validade: ${rede.validade?.inicio ?? '?'} a ${rede.validade?.fim ?? '?'}.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal(process.argv.slice(2));
}
