import ListraPoste from './ListraPoste';

export type EstadoPasso = 'aguardando' | 'fazendo' | 'feito' | 'erro';
export type Passo = { rotulo: string; estado: EstadoPasso };

const TEXTO: Record<EstadoPasso, string> = {
  aguardando: 'Aguardando',
  fazendo: 'Em andamento',
  feito: 'Feito',
  erro: 'Erro',
};

const MARCA: Record<EstadoPasso, string> = {
  aguardando: 'border-2 border-aco',
  fazendo: 'border-2 border-azul-poste',
  feito: 'bg-verde-caixa',
  erro: 'bg-vermelho-poste',
};

const SINAL: Record<EstadoPasso, string | null> = {
  aguardando: null,
  fazendo: null,
  feito: 'M3 8.5l3 3 7-7',
  erro: 'M4 4l8 8M12 4l-8 8',
};

/** Lista de passos para ações demoradas: a pessoa vê o que está acontecendo. */
export default function Passos({ passos, rotulo = 'Andamento' }: { passos: Passo[]; rotulo?: string }) {
  return (
    <ol aria-label={rotulo} aria-live="polite" className="divide-y divide-linha">
      {passos.map((passo) => (
        <li key={passo.rotulo} className="py-2">
          <div className="flex min-h-[32px] items-center gap-3">
            <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${MARCA[passo.estado]}`}>
              {SINAL[passo.estado] && (
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-sobre-acao" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d={SINAL[passo.estado] ?? ''} />
                </svg>
              )}
            </span>
            <span className={`min-w-0 flex-1 ${passo.estado === 'aguardando' ? 'text-aco-forte' : 'font-medium'}`}>{passo.rotulo}</span>
            <span className={`text-apoio ${passo.estado === 'erro' ? 'text-vermelho-poste' : 'text-aco-forte'}`}>{TEXTO[passo.estado]}</span>
          </div>
          {passo.estado === 'fazendo' && <ListraPoste andando rotulo={passo.rotulo} className="mt-1" />}
        </li>
      ))}
    </ol>
  );
}
