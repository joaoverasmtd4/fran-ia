import type { ReactNode } from 'react';
import ListraPoste from './ListraPoste';

type Props = {
  /** Nome da barbearia: é a placa. */
  nome: string;
  /** Título da tela. */
  tela?: string;
  /** À direita (botão). */
  acao?: ReactNode;
  /** Listra andando enquanto a tela carrega ou salva. */
  ocupado?: boolean;
  /** Preso no alto ao rolar. */
  fixo?: boolean;
};

export default function Topo({ nome, tela, acao, ocupado = false, fixo = true }: Props) {
  return (
    <header className={`na-placa vidro-placa text-sobre-placa ${fixo ? 'sticky top-0 z-10' : ''}`}>
      <div
        className="mx-auto flex min-h-16 max-w-conteudo items-center justify-between gap-4 px-4 py-2 sm:px-6"
        style={{ paddingTop: fixo ? 'calc(0.5rem + env(safe-area-inset-top))' : undefined }}
      >
        <div className="min-w-0">
          <p className="truncate font-placa text-titulo font-semibold">{nome}</p>
          {tela && <h1 className="truncate text-apoio opacity-90">{tela}</h1>}
        </div>
        {acao}
      </div>
      <ListraPoste andando={ocupado} rotulo="Carregando" />
    </header>
  );
}
