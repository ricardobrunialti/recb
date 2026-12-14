import { useEffect, useRef } from 'preact/hooks';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Ponto } from '../core/geo';

export type ContextoDesenho = { L: typeof L; mapa: L.Map; grupo: L.LayerGroup };

type Props = {
  /** Desenha marcadores/linhas; é chamado de novo sempre que `deps` mudar. */
  desenho: (c: ContextoDesenho) => void;
  deps: unknown[];
  centro?: Ponto;
  zoom?: number;
  aoTocar?: (p: Ponto) => void;
  altura?: string;
  rotulo: string;
};

export const COR_SENTIDO = ['#1f6feb', '#d9480f'] as const;

export function Mapa({ desenho, deps, centro, zoom = 15, aoTocar, altura = '45vh', rotulo }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const grupo = useRef<L.LayerGroup | null>(null);
  const tocar = useRef(aoTocar);
  tocar.current = aoTocar;

  useEffect(() => {
    if (!div.current) return;
    const m = L.map(div.current, { zoomControl: true, preferCanvas: true }).setView(
      centro ? [centro.lat, centro.lon] : [-23.55, -46.63],
      centro ? zoom : 11,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    grupo.current = L.layerGroup().addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => tocar.current?.({ lat: e.latlng.lat, lon: e.latlng.lng }));
    mapa.current = m;
    return () => {
      m.remove();
      mapa.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapa.current || !grupo.current) return;
    grupo.current.clearLayers();
    desenho({ L, mapa: mapa.current, grupo: grupo.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return <div ref={div} class="mapa" style={{ height: altura }} role="region" aria-label={rotulo} />;
}
