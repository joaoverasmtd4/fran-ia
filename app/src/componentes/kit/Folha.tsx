import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = {
  aberta: boolean;
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
  /** Desenha parada dentro do pai (só para a vitrine). */
  contida?: boolean;
};

function Miolo({ id, titulo, onFechar, children }: { id: string; titulo: string; onFechar: () => void; children: ReactNode }) {
  return (
    <div className="max-h-[85dvh] overflow-y-auto px-4 pt-2" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
      <div className="flex items-center justify-between gap-3 border-b border-linha pb-2">
        <h2 id={id} className="font-placa text-titulo font-semibold">
          {titulo}
        </h2>
        <button type="button" onClick={onFechar} className="min-h-[44px] px-2 font-semibold text-azul-poste underline underline-offset-4">
          Fechar
        </button>
      </div>
      <div className="pt-3">{children}</div>
    </div>
  );
}

export default function Folha({ aberta, titulo, onFechar, children, contida = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  // <dialog> nativo: prende o foco, fecha no Esc e devolve o foco a quem abriu.
  useEffect(() => {
    const dialogo = ref.current;
    if (contida || !dialogo) return;
    if (aberta && !dialogo.open) dialogo.showModal();
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta, contida]);

  if (contida) {
    return aberta ? (
      <section aria-labelledby={id} className="rounded-t-xl bg-branco text-tinta shadow-[0_-8px_32px_rgba(19,26,42,0.28)]">
        <Miolo id={id} titulo={titulo} onFechar={onFechar}>
          {children}
        </Miolo>
      </section>
    ) : null;
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onFechar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
      className="folha m-0 mt-auto w-full max-w-full rounded-t-xl bg-branco p-0 text-tinta shadow-2xl sm:m-auto sm:max-w-md sm:rounded-xl"
    >
      {aberta && (
        <Miolo id={id} titulo={titulo} onFechar={onFechar}>
          {children}
        </Miolo>
      )}
    </dialog>
  );
}
