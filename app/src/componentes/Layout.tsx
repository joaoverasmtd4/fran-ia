import { Outlet, useLocation } from 'react-router-dom';
import { diasRestantesTeste, useBarbearia } from '../lib/barbearia';
import { BarraInferior, ITENS_MENU, Topo } from './kit';

export default function Layout() {
  const { pathname } = useLocation();
  const { atual } = useBarbearia();
  const diasTeste = diasRestantesTeste(atual);

  const titulo =
    pathname === '/mais/equipe' ? 'Equipe e convites' : ITENS_MENU.find((item) => item.caminho === pathname)?.rotulo;

  return (
    <div className="flex min-h-dvh flex-col">
      <Topo nome={atual?.nome ?? 'Fran IA'} tela={titulo} />

      {diasTeste !== null && (
        <p role="status" className="border-b border-linha bg-branco px-4 py-2 text-center text-apoio">
          Teste grátis: faltam {diasTeste} {diasTeste === 1 ? 'dia' : 'dias'}
        </p>
      )}

      <main className="mx-auto w-full max-w-conteudo flex-1 p-4 pb-28">
        <Outlet />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20">
        <BarraInferior />
      </div>
    </div>
  );
}
