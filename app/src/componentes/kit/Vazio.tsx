import type { ReactNode } from 'react';

type Props = {
  titulo: string;
  texto?: string;
  /** Normalmente um Botao. */
  acao?: ReactNode;
};

export default function Vazio({ titulo, texto, acao }: Props) {
  return (
    <div className="border-b border-linha py-6">
      <h2 className="font-placa text-titulo font-semibold">{titulo}</h2>
      {texto && <p className="mt-2 max-w-prose text-corpo text-aco-forte">{texto}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
