import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { IconeAgenda, IconeCaixa, IconeClientes, IconeComandas, IconeMais } from '../Icones';

export const ITENS_MENU = [
  { caminho: '/', rotulo: 'Agenda', Icone: IconeAgenda },
  { caminho: '/clientes', rotulo: 'Clientes', Icone: IconeClientes },
  { caminho: '/comandas', rotulo: 'Comandas', Icone: IconeComandas },
  { caminho: '/caixa', rotulo: 'Caixa', Icone: IconeCaixa },
  { caminho: '/mais', rotulo: 'Mais', Icone: IconeMais },
];

type Props = {
  /** Só para a vitrine: desenha o item marcado, sem navegar. */
  demonstracao?: string;
};

const CLASSE = 'flex min-h-[60px] flex-col items-center justify-center gap-0.5 border-t-[3px] text-apoio';
const classeItem = (ativo: boolean) =>
  `${CLASSE} ${ativo ? 'border-azul-poste font-semibold text-azul-poste' : 'border-transparent text-aco-forte'}`;

export default function BarraInferior({ demonstracao }: Props) {
  const moldura = (filhos: ReactNode) => (
    <nav
      aria-label="Menu principal"
      className="border-t border-linha bg-branco"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto grid max-w-conteudo grid-cols-5">{filhos}</ul>
    </nav>
  );

  return moldura(
    ITENS_MENU.map(({ caminho, rotulo, Icone }) => (
      <li key={caminho}>
        {demonstracao !== undefined ? (
          <span className={classeItem(demonstracao === rotulo)}>
            <Icone className="h-6 w-6" />
            {rotulo}
          </span>
        ) : (
          <NavLink to={caminho} end={caminho === '/'} className={({ isActive }) => classeItem(isActive)}>
            <Icone className="h-6 w-6" />
            {rotulo}
          </NavLink>
        )}
      </li>
    )),
  );
}
