import { useEffect, useState } from 'react';

/** Tela de computador: a partir daqui a agenda abre em colunas. */
export function useLargo(): boolean {
  const [largo, setLargo] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1024px)');
    const mudou = () => setLargo(m.matches);
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, []);
  return largo;
}

// Sai da coluna de leitura (640 px) só onde há colunas. Não usar em volta de elemento fixo.
export const SANGRAR = 'relative left-1/2 w-[min(75rem,calc(100vw-3rem))] -translate-x-1/2';
