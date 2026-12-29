import { useState } from 'react';
import { Link } from 'react-router-dom';
import { rotuloPapel, useBarbearia } from '../lib/barbearia';
import { useSessao } from '../lib/sessao';

const ESTILO_ITEM =
  'flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-borda bg-superficie px-4 text-left font-semibold text-texto';

export default function Mais() {
  const { sair } = useSessao();
  const { lista, atual, ehGestor, trocar } = useBarbearia();
  const [mostrarTroca, setMostrarTroca] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Conta" className="flex flex-col gap-2">
        {ehGestor && (
          <Link to="/mais/equipe" className={ESTILO_ITEM}>
            Equipe e convites
          </Link>
        )}

        {lista.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setMostrarTroca((v) => !v)}
              aria-expanded={mostrarTroca}
              className={ESTILO_ITEM}
            >
              Trocar de barbearia
            </button>
            {mostrarTroca && (
              <ul className="flex flex-col gap-2">
                {lista.map((linha) => {
                  const ehAtual = linha.barbearia_id === atual?.barbearia_id;
                  return (
                    <li key={linha.barbearia_id}>
                      <button
                        type="button"
                        onClick={() => {
                          trocar(linha.barbearia_id);
                          setMostrarTroca(false);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-borda bg-fundo px-4 text-left text-texto"
                      >
                        <span className="min-w-0 flex-1 truncate">{linha.nome}</span>
                        <span className="shrink-0 text-xs text-texto-suave">
                          {ehAtual ? 'Atual · ' : ''}
                          {rotuloPapel(linha.papel)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        <Link to="/comecar" className={ESTILO_ITEM}>
          Nova barbearia
        </Link>
      </section>

      <button
        type="button"
        onClick={() => void sair()}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-borda bg-superficie px-4 font-semibold text-texto"
      >
        Sair
      </button>
    </div>
  );
}
