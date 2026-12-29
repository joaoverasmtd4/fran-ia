import type { ReactNode } from 'react';
import { ListraPoste } from '../../componentes/kit';
import type { BarbeariaPublica } from '../../lib/dados/publico';

export default function Placa({ casa, ocupado, children }: { casa: BarbeariaPublica | null; ocupado: boolean; children: ReactNode }) {
  const cor = casa?.cor && /^#[0-9a-f]{6}$/i.test(casa.cor) ? casa.cor : null;
  const lugar = casa && [casa.bairro, casa.cidade, casa.uf].filter(Boolean).join(', ');
  return (
    <div className="min-h-dvh">
      <header className="bg-placa text-sobre-placa" style={cor ? { borderTop: `6px solid ${cor}` } : undefined}>
        <div className="mx-auto flex max-w-conteudo items-center gap-3 px-4 py-4">
          {casa?.logo?.startsWith('https://') && <img src={casa.logo} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />}
          <div className="min-w-0">
            <p className="break-words font-placa text-titulo font-semibold">{casa?.nome ?? 'Agendamento'}</p>
            {lugar && <p className="text-apoio opacity-80">{lugar}</p>}
          </div>
        </div>
        <ListraPoste andando={ocupado} rotulo="Carregando" />
      </header>
      <main className="mx-auto max-w-conteudo space-y-5 p-4 pb-10">{children}</main>
    </div>
  );
}
