const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarDinheiro(valor: number): string {
  return formato.format(valor);
}

type Props = {
  valor: number;
  /** p: apoio; m: linha de lista; g: subtotal; gg: total. */
  tamanho?: 'p' | 'm' | 'g' | 'gg';
  tom?: 'tinta' | 'verde' | 'vermelho';
  className?: string;
};

const TAMANHOS = { p: 'text-corpo', m: 'text-corpo', g: 'text-titulo', gg: 'text-numero' };
const TONS = { tinta: 'text-tinta', verde: 'text-verde-caixa', vermelho: 'text-vermelho-poste' };

export default function Dinheiro({ valor, tamanho = 'm', tom = 'tinta', className = '' }: Props) {
  return (
    <span className={`whitespace-nowrap font-placa font-semibold tabular-nums ${TAMANHOS[tamanho]} ${TONS[tom]} ${className}`}>
      {formatarDinheiro(valor)}
    </span>
  );
}
