import { useEffect, useState } from 'preact/hooks';
import { Inicio } from './Inicio';
import { ConfigurarFavorito } from './ConfigurarFavorito';
import { Painel } from './Painel';
import { LinhaMapa } from './LinhaMapa';
import { Busca } from './Busca';
import { TelaTrilhos } from './Trilhos';

function useRota(): string[] {
  const ler = () =>
    location.hash
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean)
      .map((p) => {
        try {
          return decodeURIComponent(p);
        } catch {
          return p;
        }
      });
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const aoMudar = () => {
      setRota(ler());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);
  return rota;
}

export function App() {
  const [tela, a, b] = useRota();
  switch (tela) {
    case 'favorito':
      return <ConfigurarFavorito key={a} id={a ?? 'casa'} />;
    case 'painel':
      return <Painel key={`${a}/${b}`} favoritoId={a ?? ''} pontoId={b ?? ''} />;
    case 'linha':
      return <LinhaMapa key={a} id={a ?? ''} />;
    case 'busca':
      return <Busca inicial={a ?? ''} />;
    case 'trilhos':
      return <TelaTrilhos />;
    default:
      return <Inicio />;
  }
}
