import type { ReactNode } from 'react';

/** Tela cheia no celular; em janela larga, moldura de 380 px. */
export default function Moldura({ titulo, id, children }: { titulo: string; id: string; children: ReactNode }) {
  return (
    <section id={id} aria-label={titulo} className="w-full sm:w-[380px]">
      <p className="flex items-center justify-between gap-3 px-4 py-2 sm:px-0">
        <span className="font-semibold">{titulo}</span>
        <a href={`/vitrine?tela=${id}`} className="inline-flex min-h-[44px] items-center text-azul-poste underline underline-offset-4">
          Abrir sozinha
        </a>
      </p>
      {/* Na janela larga a moldura tem a altura de um celular e rola por dentro. */}
      <div className="moldura flex flex-col border-y border-aco bg-porcelana sm:box-content sm:h-[830px] sm:overflow-y-auto sm:rounded-xl sm:border">
        {children}
      </div>
    </section>
  );
}
