import type { ReactNode } from 'react';
import { ambienteConfigurado } from '../lib/supabase';
import { Aviso, ListraPoste } from './kit';

type Props = { titulo: string; children: ReactNode };

/** Telas de fora do app: placa "Fran IA", listra e o conteúdo direto no fundo. */
export default function TelaEntrada({ titulo, children }: Props) {
  return (
    <div className="min-h-dvh">
      <header className="bg-placa text-sobre-placa">
        <div className="mx-auto w-full max-w-sm px-4 pb-6 pt-10 sm:pt-16">
          <p className="font-placa text-marca font-semibold">Fran IA</p>
          <p className="mt-1 text-corpo opacity-80">Agenda, comanda e caixa da barbearia.</p>
        </div>
      </header>
      <ListraPoste />
      <main className="mx-auto w-full max-w-sm px-4 pb-10 pt-6">
        <h1 className="mb-4 font-placa text-titulo font-semibold">{titulo}</h1>
        {!ambienteConfigurado && (
          <div className="mb-4">
            <Aviso>Ambiente ainda não configurado.</Aviso>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
