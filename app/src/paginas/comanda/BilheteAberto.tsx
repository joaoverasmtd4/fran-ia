import type { ReactNode } from 'react';
import { Dinheiro, Etiqueta, type AjusteBilhete, type ItemBilhete } from '../../componentes/kit';

type Props = {
  titulo: string;
  apoio: string;
  itens: ItemBilhete[];
  ajustes: AjusteBilhete[];
  total: number;
  onRemover: (item: { id: string; nome: string }) => void;
  children: ReactNode;
};

// Mesmo desenho do Bilhete do kit, com "Remover" em cada item (o kit não aceita ação por item).
export default function BilheteAberto({ titulo, apoio, itens, ajustes, total, onRemover, children }: Props) {
  return (
    <article>
      <div aria-hidden="true" className="picote" />
      <div className="border-b border-aco bg-branco px-4 pb-4 pt-3">
        <header className="flex items-start justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h2 className="break-words font-placa text-titulo font-semibold">{titulo}</h2>
            <p className="text-apoio text-aco-forte">{apoio}</p>
          </div>
          <Etiqueta status="aberta" />
        </header>

        <ul className="border-t border-dashed border-aco">
          {itens.map((item) => (
            <li key={item.id} className="border-b border-dashed border-aco py-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 break-words font-medium">{item.nome}</span>
                <Dinheiro valor={item.valor} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-apoio text-aco-forte">{item.apoio}</span>
                <button
                  type="button"
                  aria-label={`Remover ${item.nome}`}
                  onClick={() => onRemover(item)}
                  className="-my-1 min-h-[44px] shrink-0 pl-2 text-apoio font-semibold text-azul-poste underline underline-offset-4"
                >
                  Remover
                </button>
              </div>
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

        <div className="mt-4 flex flex-col gap-2">{children}</div>
      </div>
    </article>
  );
}
