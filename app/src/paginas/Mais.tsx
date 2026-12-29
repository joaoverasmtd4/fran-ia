import EmConstrucao from '../componentes/EmConstrucao';
import { useSessao } from '../lib/sessao';

export default function Mais() {
  const { sair } = useSessao();

  return (
    <div className="flex flex-col gap-4">
      <EmConstrucao titulo="Mais" />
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
