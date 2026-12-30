import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ListraPoste } from '../componentes/kit';
import { pedirAparelho, type PainelTv } from '../lib/dados/aparelhos';
import { ErroPublico } from '../lib/dados/publico';

const DE_QUANTO_EM_QUANTO = 10_000;

/** Amplia a tela inteira em TV grande, sem criar tamanho de letra novo. */
function useAmpliacao() {
  const medir = () => Math.max(1, Math.min(window.innerWidth / 720, window.innerHeight / 540));
  const [z, setZ] = useState(medir);
  useEffect(() => {
    const ajustar = () => setZ(medir());
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, []);
  return z;
}

export default function Tv() {
  const { token = '' } = useParams();
  const [painel, setPainel] = useState<PainelTv | null>(null);
  const [falha, setFalha] = useState<{ texto: string; fim: boolean } | null>(null);
  const zoom = useAmpliacao();

  useEffect(() => {
    let vivo = true;
    let espera: number;
    async function ler() {
      try {
        const r = await pedirAparelho<PainelTv>({ acao: 'tv', token });
        if (!vivo) return;
        setPainel(r);
        setFalha(null);
      } catch (e) {
        if (!vivo) return;
        const fim = e instanceof ErroPublico && e.status === 404;
        setFalha({ texto: e instanceof Error ? e.message : 'Sem conexão.', fim });
        if (fim) return setPainel(null);
      }
      espera = window.setTimeout(ler, DE_QUANTO_EM_QUANTO);
    }
    void ler();
    return () => {
      vivo = false;
      window.clearTimeout(espera);
    };
  }, [token]);

  const agora = painel?.chamados[0];
  const proximo = painel?.fila[0];
  const resto = painel?.fila.slice(1, 6) ?? [];

  return (
    <div className="min-h-dvh" style={{ zoom }}>
      <header className="bg-placa px-6 py-4 text-sobre-placa">
        <h1 className="break-words font-placa text-titulo font-semibold">{painel?.barbearia ?? 'Fila'}</h1>
      </header>
      <ListraPoste andando={!painel && !falha?.fim} rotulo="Carregando a fila" />
      <main className="space-y-6 p-6" aria-live="polite">
        {falha && (
          <p role="alert" className="border-l-4 border-vermelho-poste bg-branco p-4">
            {falha.fim ? falha.texto : `${falha.texto} Tentando de novo.`}
          </p>
        )}
        {!painel && !falha && <p className="text-titulo">Abrindo a fila…</p>}
        {painel && (
          <>
            <section className="bloco-placa rounded p-6">
              {agora ? (
                <>
                  <p className="text-titulo">É a vez de</p>
                  <p className="break-words font-placa text-numero font-semibold">{agora.nome}</p>
                  <p className="text-titulo">com {agora.barbeiro}</p>
                </>
              ) : proximo ? (
                <>
                  <p className="text-titulo">Próximo</p>
                  <p className="break-words font-placa text-numero font-semibold">{proximo.nome}</p>
                </>
              ) : (
                <p className="font-placa text-numero font-semibold">Fila livre</p>
              )}
            </section>
            {agora && painel.chamados.length > 1 && (
              <p className="text-titulo">
                Também chamados: {painel.chamados.slice(1).map((c) => `${c.nome} (${c.barbeiro})`).join(', ')}
              </p>
            )}
            {(agora ? painel.fila.slice(0, 5) : resto).length > 0 && (
              <section>
                <h2 className="border-b-2 border-tinta pb-1 font-semibold">Depois</h2>
                <ol className="divide-y divide-linha border-b border-linha">
                  {(agora ? painel.fila.slice(0, 5) : resto).map((f, i) => (
                    <li key={i} className="flex justify-between gap-4 py-2 font-placa text-titulo font-semibold">
                      <span className="min-w-0 break-words">{f.nome}</span>
                      <span className="shrink-0 text-aco-forte">
                        {f.espera_min === null ? '' : f.espera_min <= 0 ? 'agora' : `${f.espera_min} min`}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
