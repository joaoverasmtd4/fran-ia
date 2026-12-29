import { useState, type ReactElement } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  IconeAgenda,
  IconeClientes,
  IconeComandas,
  IconeInicio,
  IconeLua,
  IconeMais,
  IconeSol,
} from './Icones';
import { aplicarClasseTema, salvarTema, temaAtual, type Tema } from '../lib/tema';
import { diasRestantesTeste, useBarbearia } from '../lib/barbearia';

type Item = {
  caminho: string;
  rotulo: string;
  icone: (props: { className?: string }) => ReactElement;
};

const ITENS: Item[] = [
  { caminho: '/', rotulo: 'Início', icone: IconeInicio },
  { caminho: '/agenda', rotulo: 'Agenda', icone: IconeAgenda },
  { caminho: '/clientes', rotulo: 'Clientes', icone: IconeClientes },
  { caminho: '/comandas', rotulo: 'Comandas', icone: IconeComandas },
  { caminho: '/mais', rotulo: 'Mais', icone: IconeMais },
];

export default function Layout() {
  const { pathname } = useLocation();
  const [tema, setTema] = useState<Tema>(temaAtual);

  const { atual } = useBarbearia();
  const diasTeste = diasRestantesTeste(atual);

  const titulo =
    ITENS.find((item) => item.caminho === pathname)?.rotulo ??
    (pathname === '/mais/equipe' ? 'Equipe e convites' : 'Fran IA');
  const proximoTema: Tema = tema === 'claro' ? 'escuro' : 'claro';

  function alternarTema() {
    aplicarClasseTema(proximoTema);
    salvarTema(proximoTema);
    setTema(proximoTema);
  }

  return (
    <div className="min-h-dvh bg-fundo text-texto lg:flex">
      {/* Barra lateral: a partir de 1024 px */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:gap-1 lg:border-r lg:border-borda lg:bg-superficie lg:p-4">
        <p className="px-3 py-4 text-xl font-bold text-destaque">Fran IA</p>
        <nav aria-label="Menu principal">
          <ul className="flex flex-col gap-1">
            {ITENS.map(({ caminho, rotulo, icone: Icone }) => (
              <li key={caminho}>
                <NavLink
                  to={caminho}
                  end={caminho === '/'}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-lg px-3 ${
                      isActive ? 'font-semibold text-destaque' : 'text-texto-suave hover:text-texto'
                    }`
                  }
                >
                  <Icone className="h-6 w-6 shrink-0" />
                  <span>{rotulo}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex min-h-[56px] items-center justify-between gap-3 border-b border-borda bg-superficie px-4">
          <div className="min-w-0">
            <p className="truncate text-xs text-texto-suave">{atual?.nome ?? 'Fran IA'}</p>
            <p className="truncate text-base font-semibold">{titulo}</p>
          </div>
          <button
            type="button"
            onClick={alternarTema}
            aria-label={proximoTema === 'claro' ? 'Usar tema claro' : 'Usar tema escuro'}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-borda text-texto"
          >
            {tema === 'claro' ? <IconeLua className="h-5 w-5" /> : <IconeSol className="h-5 w-5" />}
          </button>
        </header>

        {diasTeste !== null && (
          <p role="status" className="border-b border-borda bg-destaque/10 px-4 py-2 text-center text-sm text-texto">
            Teste grátis: faltam {diasTeste} {diasTeste === 1 ? 'dia' : 'dias'}
          </p>
        )}

        <main className="flex-1 p-4 pb-28 lg:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Barra inferior: abaixo de 1024 px */}
      <nav
        aria-label="Menu principal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-superficie lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="flex">
          {ITENS.map(({ caminho, rotulo, icone: Icone }) => (
            <li key={caminho} className="flex-1">
              <NavLink
                to={caminho}
                end={caminho === '/'}
                className={({ isActive }) =>
                  `flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs ${
                    isActive ? 'font-semibold text-destaque' : 'text-texto-suave'
                  }`
                }
              >
                <Icone className="h-6 w-6" />
                <span>{rotulo}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
