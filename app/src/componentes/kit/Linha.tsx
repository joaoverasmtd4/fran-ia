import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Props = {
  titulo: ReactNode;
  apoio?: ReactNode;
  /** À direita: preço, etiqueta, hora. */
  valor?: ReactNode;
  /** À esquerda: Bolinha ou hora. */
  inicio?: ReactNode;
  para?: string;
  onClick?: () => void;
  'aria-expanded'?: boolean;
};

const CLASSE = 'flex min-h-[56px] w-full items-center gap-3 py-2 text-left';

/** Linha de lista. Coloque várias dentro de <ul className="divide-y divide-linha">. */
export default function Linha({ titulo, apoio, valor, inicio, para, onClick, ...aria }: Props) {
  const conteudo = (
    <>
      {inicio}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-corpo font-semibold">{titulo}</span>
        {apoio && <span className="block break-words text-apoio text-aco-forte">{apoio}</span>}
      </span>
      {valor && <span className="shrink-0 text-right">{valor}</span>}
    </>
  );
  if (para) {
    return (
      <Link to={para} className={CLASSE}>
        {conteudo}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={CLASSE} {...aria}>
        {conteudo}
      </button>
    );
  }
  return <div className={CLASSE}>{conteudo}</div>;
}
