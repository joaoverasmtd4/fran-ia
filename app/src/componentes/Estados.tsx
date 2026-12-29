export const ESTILO_BOTAO_SECUNDARIO =
  'inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-borda bg-superficie px-4 font-semibold text-texto disabled:cursor-not-allowed disabled:opacity-60';

export function EstadoCarregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <p role="status" className="py-6 text-center text-texto-suave">
      {texto}
    </p>
  );
}

export function EstadoErro({ mensagem, onTentar }: { mensagem: string; onTentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-erro/40 bg-superficie p-4">
      <p className="text-erro">{mensagem}</p>
      {onTentar && (
        <button type="button" onClick={onTentar} className={ESTILO_BOTAO_SECUNDARIO}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function EstadoVazio({ texto }: { texto: string }) {
  return <p className="py-4 text-center text-texto-suave">{texto}</p>;
}
