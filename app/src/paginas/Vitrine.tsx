import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ListraPoste } from '../componentes/kit';
import AgendaModelo from './vitrine/AgendaModelo';
import CaixaModelo from './vitrine/CaixaModelo';
import ComandaModelo, { PagamentoModelo } from './vitrine/ComandaModelo';
import Kit from './vitrine/Kit';
import Moldura from './vitrine/Moldura';

const TELAS = [
  { id: 'agenda', titulo: 'Agenda do dia', Tela: AgendaModelo },
  { id: 'comanda', titulo: 'Comanda aberta', Tela: ComandaModelo },
  { id: 'pagamento', titulo: 'Folha de pagamento', Tela: PagamentoModelo },
  { id: 'caixa', titulo: 'Caixa do dia', Tela: CaixaModelo },
];

/** Página pública, com dados de exemplo, para avaliar o visual. Fora dos buscadores. */
export default function Vitrine() {
  const [parametros] = useSearchParams();
  const sozinha = TELAS.find((t) => t.id === parametros.get('tela'));

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  if (sozinha) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-conteudo flex-col">
        <sozinha.Tela />
      </main>
    );
  }

  return (
    <div>
      <header className="bg-placa px-4 py-6 text-sobre-placa">
        <h1 className="mx-auto max-w-[1188px] font-placa text-titulo font-semibold">Vitrine da Fran IA, com dados de exemplo</h1>
      </header>
      <ListraPoste />
      <main className="mx-auto max-w-[1220px] pb-12">
        <div className="flex flex-col items-center gap-8 py-6 sm:flex-row sm:flex-wrap sm:items-start sm:justify-center">
          {TELAS.map(({ id, titulo, Tela }) => (
            <Moldura key={id} id={id} titulo={titulo}>
              <Tela />
            </Moldura>
          ))}
        </div>
        <h2 className="px-4 pb-4 font-placa text-titulo font-semibold">Componentes do kit</h2>
        <Kit />
      </main>
    </div>
  );
}
