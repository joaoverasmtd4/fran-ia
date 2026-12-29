import type { ReactNode } from 'react';
import Dinheiro from './Dinheiro';

export type ItemBilhete = { id: string; nome: string; apoio?: string; valor: number };
export type AjusteBilhete = { rotulo: string; valor: number };

type Props = {
  /** Nome do cliente. */
  titulo: string;
  /** Número da comanda, hora de abertura. */
  apoio?: string;
  etiqueta?: ReactNode;
  itens: ItemBilhete[];
  /** Desconto (negativo), gorjeta (positivo). */
  ajustes?: AjusteBilhete[];
  total: number;
  /** Botões no pé do bilhete. */
  children?: ReactNode;
};

/** A comanda como bilhete de papel. Use só para comanda. */
export default function Bilhete({ titulo, apoio, etiqueta, itens, ajustes = [], total, children }: Props) {
  return (
    <article>
      <div aria-hidden="true" className="picote" />
      <div className="border-b border-aco bg-branco px-4 pb-4 pt-3">
        <header className="flex items-start justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h2 className="break-words font-placa text-titulo font-semibold">{titulo}</h2>
            {apoio && <p className="text-apoio text-aco-forte">{apoio}</p>}
          </div>
          {etiqueta}
        </header>

        <ul className="border-t border-dashed border-aco">
          {itens.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-3 border-b border-dashed border-aco py-2">
              <span className="min-w-0">
                <span className="block break-words font-medium">{item.nome}</span>
                {item.apoio && <span className="block text-apoio text-aco-forte">{item.apoio}</span>}
              </span>
              <Dinheiro valor={item.valor} />
            </li>
          ))}
        </ul>

        {itens.length === 0 && <p className="border-b border-dashed border-aco py-3 text-aco-forte">Nenhum item ainda.</p>}

        <dl className="pt-2">
          {ajustes.map((a) => (
            <div key={a.rotulo} className="flex justify-between gap-3 py-0.5 text-aco-forte">
              <dt>{a.rotulo}</dt>
              <dd>
                <Dinheiro valor={a.valor} tamanho="p" />
              </dd>
            </div>
          ))}
          <div className="flex items-end justify-between gap-3 pt-2">
            <dt className="pb-1 font-placa text-titulo font-semibold">Total</dt>
            <dd>
              <Dinheiro valor={total} tamanho="gg" />
            </dd>
          </div>
        </dl>

        {children && <div className="mt-4 flex flex-col gap-2">{children}</div>}
      </div>
    </article>
  );
}
