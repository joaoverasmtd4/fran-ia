import type { ReactNode } from 'react';
import { ambienteConfigurado } from '../lib/supabase';

type Props = { titulo: string; children: ReactNode };

export const ESTILO_CAMPO =
  'mt-1 w-full min-h-[44px] rounded-lg border border-borda bg-fundo px-3 text-texto placeholder:text-texto-suave';

export const ESTILO_BOTAO =
  'inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-destaque px-4 font-semibold text-sobre-destaque disabled:cursor-not-allowed disabled:opacity-60';

// 44 px de altura: alvo de toque confortável no celular
export const ESTILO_LINK =
  'inline-flex min-h-[44px] items-center justify-center text-sm text-destaque underline underline-offset-4';

export default function CartaoAutenticacao({ titulo, children }: Props) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-fundo p-4 text-texto">
      <div className="w-full max-w-sm rounded-xl border border-borda bg-superficie p-6">
        <p className="mb-1 text-lg font-bold text-destaque">Fran IA</p>
        <h1 className="mb-4 text-xl font-semibold">{titulo}</h1>

        {!ambienteConfigurado && (
          <p
            role="status"
            className="mb-4 rounded-lg border border-destaque/40 bg-destaque/10 p-3 text-sm text-texto"
          >
            Ambiente ainda não configurado.
          </p>
        )}

        {children}
      </div>
    </main>
  );
}
