export const CLASSE_ROTULO = 'block text-apoio font-medium text-tinta';

export function classeControle(comErro: boolean): string {
  return `min-h-[48px] w-full min-w-0 rounded border bg-branco px-3 text-corpo text-tinta placeholder:text-aco-forte disabled:opacity-60 ${
    comErro ? 'border-vermelho-poste' : 'border-aco'
  }`;
}
