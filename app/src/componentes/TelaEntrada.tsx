import type { ReactNode } from 'react';
import { ambienteConfigurado } from '../lib/supabase';
import Foto from './Foto';
import { Aviso, ListraPoste } from './kit';

type Props = { titulo: string; children: ReactNode; /** Formulário comprido: sobe mais no celular. */ longo?: boolean };

/**
 * Telas de fora do app: a foto inteira, "Fran IA" no alto escuro e o formulário em vidro
 * embaixo (celular) ou à esquerda (telas largas), sem cobrir a cadeira nem o poste.
 */
export default function TelaEntrada({ titulo, children, longo = false }: Props) {
  return (
    <div className="flex min-h-dvh flex-col md:justify-center md:pl-6">
      <div aria-hidden="true" className="fixed inset-0 -z-[1] overflow-hidden bg-placa">
        <Foto className="foto-entrada" />
        <div className="veu-entrada absolute inset-0" />
      </div>
      <header className={`text-sobre-placa ${longo ? 'entrada-curta' : 'entrada-alto'}`}>
        <div className="mx-auto w-full max-w-sm px-4 pb-6 pt-8 md:mx-0">
          <p className="font-placa text-numero font-semibold">Fran IA</p>
          <p className="mt-1">Agenda, comanda e caixa da barbearia.</p>
        </div>
      </header>
      <main className="mt-auto w-full md:mt-0 md:max-w-sm md:pb-6">
        <div className="vidro vidro-foto overflow-hidden rounded-t-xl md:rounded-xl">
          <ListraPoste />
          <div className="mx-auto w-full max-w-sm px-4 pb-4 pt-4">
            <h1 className="mb-4 font-placa text-titulo font-semibold">{titulo}</h1>
            {!ambienteConfigurado && (
              <div className="mb-4">
                <Aviso>Ambiente ainda não configurado.</Aviso>
              </div>
            )}
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
