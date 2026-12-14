"""Gera um GTFS FICTÍCIO e pequeno, no formato da SPTrans, para testes e demonstração.

Nenhuma linha, parada ou nome aqui é real. Rode:  python3 tests/fixtures/gerar-gtfs-exemplo.py
"""
import csv
import math
import os

SAIDA = os.path.join(os.path.dirname(__file__), "gtfs-exemplo")

CASA = (-23.5000, -46.7300)
HUB = (-23.5200, -46.7000)  # "Terminal Exemplo" (ponto de decisão esperado)
HUB2 = (-23.5250, -46.6700)  # "Estação Hub2"
TRABALHO = (-23.5400, -46.7700)
TROCA = (-23.5300, -46.7500)


def dist(a, b):
    R = 6371000
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def desloca(p, norte_m, leste_m):
    return (p[0] + norte_m / 110540, p[1] + leste_m / (111320 * math.cos(math.radians(p[0]))))


def densifica(pontos, passo):
    """Pontos a cada `passo` metros ao longo da polilinha."""
    saida = [pontos[0]]
    for a, b in zip(pontos, pontos[1:]):
        d = dist(a, b)
        n = max(1, round(d / passo))
        for k in range(1, n + 1):
            f = k / n
            saida.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return saida


paradas = {}  # id -> (nome, lat, lon)
proximo_id = [5000]


def parada(nome, p, pid=None):
    if pid is None:
        pid = proximo_id[0]
        proximo_id[0] += 1
    paradas[pid] = (nome, round(p[0], 6), round(p[1], 6))
    return pid


# Paradas fixas (compartilhadas)
P_HUB_A = parada("Terminal Exemplo - Plataforma A", desloca(HUB, 0, 0), 1000)
P_HUB_B = parada("Terminal Exemplo - Plataforma B", desloca(HUB, 60, 50), 1001)
P_HUB_C = parada("Terminal Exemplo - Plataforma C", desloca(HUB, -70, -40), 1002)
P_CASA_1 = parada("Rua das Acácias Fictícia", desloca(CASA, 100, 110), 2000)
P_CASA_2 = parada("Av. dos Exemplos", desloca(CASA, -300, 250), 2001)
P_CASA_3 = parada("Praça do Teste", desloca(CASA, 200, -230), 2002)
P_TRAB_1 = parada("Rua do Escritório Fictício", desloca(TRABALHO, 120, 90), 4000)
E_HUB2 = parada("Estação Hub2", HUB2, 3000)
E_HUB = parada("Estação Terminal Exemplo", desloca(HUB, 120, 60), 3001)
E_TROCA = parada("Estação Troca", TROCA, 3002)
E_FIM8 = parada("Estação Fim da Linha Oito", (-23.5350, -46.7900), 3003)
E_TRAB = parada("Estação Trabalho", desloca(TRABALHO, -250, 150), 3010)
E_SUL = parada("Estação Sul", (-23.5600, -46.7800), 3011)

linhas = []  # (route_id, short, long, type, [(dir, headsign, [stop ids], [(lat,lon) shape], vel_m_min)])


def linha_onibus(route_id, nome, waypoints, fixas, headsigns):
    """Cria paradas a cada ~400 m ao longo dos waypoints; `fixas` = {indice_waypoint: id_parada}."""
    trajeto = densifica(waypoints, 50)
    ids = []
    acumulado = 0
    ultimo = None
    for k, p in enumerate(trajeto):
        if ultimo is not None:
            acumulado += dist(ultimo, p)
        ultimo = p
        fixa = None
        for wi, pid in fixas.items():
            if dist(waypoints[wi], p) < 30:
                fixa = pid
        if fixa is not None:
            if fixa not in ids:
                ids.append(fixa)
                acumulado = 0
        elif acumulado >= 400:
            ids.append(parada(f"Parada {route_id[:4]}-{len(ids) + 1}", p))
            acumulado = 0
    sentidos = [
        (0, headsigns[1], ids, trajeto, 300),
        (1, headsigns[0], list(reversed(ids)), list(reversed(trajeto)), 300),
    ]
    linhas.append((route_id, route_id, nome, 3, sentidos))


FIM_CASA = (-23.4950, -46.7380)
P_FIM_CASA = parada("Jardim Exemplo (ponto final)", FIM_CASA, 2100)

# Três linhas que saem do Terminal Exemplo e passam perto de casa
w = [HUB, (-23.5150, -46.7200), paradas[P_CASA_1][1:], FIM_CASA]
linha_onibus("9001-10", "Terminal Exemplo - Jardim Exemplo", w, {0: P_HUB_A, 2: P_CASA_1, 3: P_FIM_CASA},
             ("Terminal Exemplo", "Jardim Exemplo"))
w = [desloca(HUB, 0, 0), (-23.5050, -46.7100), paradas[P_CASA_2][1:], FIM_CASA]
linha_onibus("9002-10", "Terminal Exemplo - Jardim Exemplo (via Av. dos Exemplos)", w,
             {0: P_HUB_A, 2: P_CASA_2, 3: P_FIM_CASA}, ("Terminal Exemplo", "Jardim Exemplo"))
w = [paradas[P_HUB_B][1:], (-23.5120, -46.7050), (-23.5020, -46.7250), paradas[P_CASA_1][1:], FIM_CASA]
linha_onibus("9003-10", "Terminal Exemplo - Jardim Exemplo (via Centro Fictício)", w,
             {0: P_HUB_B, 3: P_CASA_1, 4: P_FIM_CASA}, ("Terminal Exemplo", "Jardim Exemplo"))
# Linha que sai da Estação Hub2 e passa perto de casa (alternativa)
w = [HUB2, (-23.5100, -46.7150), paradas[P_CASA_3][1:], FIM_CASA]
linha_onibus("9010-10", "Estação Hub2 - Jardim Exemplo", w, {0: E_HUB2, 2: P_CASA_3, 3: P_FIM_CASA},
             ("Estação Hub2", "Jardim Exemplo"))
# Linha do trabalho até o Terminal Exemplo
w = [paradas[P_TRAB_1][1:], (-23.5300, -46.7350), paradas[P_HUB_C][1:]]
linha_onibus("9020-10", "Escritório Fictício - Terminal Exemplo", w, {0: P_TRAB_1, 2: P_HUB_C},
             ("Escritório Fictício", "Terminal Exemplo"))
# Linha sem relação com o usuário
w = [(-23.6000, -46.6000), (-23.6200, -46.5800)]
linha_onibus("9030-10", "Bairro Distante - Outro Bairro", w, {}, ("Bairro Distante", "Outro Bairro"))


def linha_trilho(route_id, curto, nome, estacoes, headsigns):
    pts = [paradas[e][1:] for e in estacoes]
    sentidos = [
        (0, headsigns[1], estacoes, pts, 600),
        (1, headsigns[0], list(reversed(estacoes)), list(reversed(pts)), 600),
    ]
    linhas.append((route_id, curto, nome, 2, sentidos))


linha_trilho("L08-EX", "8", "Linha 8 - Exemplo", [E_HUB2, E_HUB, E_TROCA, E_FIM8], ("Estação Hub2", "Estação Fim"))
linha_trilho("L09-EX", "9", "Linha 9 - Exemplo", [E_TROCA, E_TRAB, E_SUL], ("Estação Troca", "Estação Sul"))


def hms(seg):
    seg = int(round(seg))
    return f"{seg // 3600:02d}:{seg % 3600 // 60:02d}:{seg % 60:02d}"


os.makedirs(SAIDA, exist_ok=True)


def escreve(nome, cab, linhas_csv):
    with open(os.path.join(SAIDA, nome), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cab)
        w.writerows(linhas_csv)


escreve("agency.txt", ["agency_id", "agency_name", "agency_url", "agency_timezone", "agency_lang"],
        [["1", "Operadora Fictícia", "https://example.invalid", "America/Sao_Paulo", "pt"]])
escreve("calendar.txt", ["service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
                         "sunday", "start_date", "end_date"],
        [["USD", 1, 1, 1, 1, 1, 1, 1, "20260101", "20271231"]])
escreve("stops.txt", ["stop_id", "stop_name", "stop_desc", "stop_lat", "stop_lon"],
        [[pid, n, "", la, lo] for pid, (n, la, lo) in sorted(paradas.items())])
escreve("routes.txt", ["route_id", "agency_id", "route_short_name", "route_long_name", "route_type",
                       "route_color", "route_text_color"],
        [[rid, "1", curto, nome, tipo, "", ""] for rid, curto, nome, tipo, _ in linhas])
trips, stop_times, shapes = [], [], []
for rid, _, _, _, sentidos in linhas:
    for d, headsign, ids, trajeto, vel in sentidos:
        tid = f"{rid}-{d}"
        sid = f"{tid}-shp"
        trips.append([rid, "USD", tid, headsign, d, sid])
        t = 6 * 3600
        anterior = None
        for k, pid in enumerate(ids):
            p = paradas[pid][1:]
            if anterior is not None:
                t += dist(anterior, p) * 1.15 / vel * 60
            anterior = p
            stop_times.append([tid, hms(t), hms(t), pid, k + 1])
        for k, p in enumerate(trajeto):
            shapes.append([sid, round(p[0], 6), round(p[1], 6), k + 1])
escreve("trips.txt", ["route_id", "service_id", "trip_id", "trip_headsign", "direction_id", "shape_id"], trips)
escreve("stop_times.txt", ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"], stop_times)
escreve("shapes.txt", ["shape_id", "shape_pt_lat", "shape_pt_lon", "shape_pt_sequence"], shapes)
print(f"{len(paradas)} paradas, {len(linhas)} linhas, {len(stop_times)} horários -> {SAIDA}")
