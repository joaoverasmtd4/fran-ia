import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type VarianteBotao = 'principal' | 'secundario' | 'texto' | 'perigo';

type Comum = {
  variante?: VarianteBotao;
  /** Ocupa a largura toda. */
  largo?: boolean;
  /** Mostra a listra andando e bloqueia novo toque. */
  carregando?: boolean;
  children: ReactNode;
};

type Props = Comum &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    /** Rota interna: vira link. */
    para?: string;
    /** Endereço externo: vira link em nova aba. */
    href?: string;
  };

const BASE =
  'relative inline-flex min-h-[44px] items-center justify-center gap-2 overflow-hidden rounded text-corpo font-semibold disabled:cursor-not-allowed';

const VARIANTES: Record<VarianteBotao, string> = {
  principal: 'bg-azul-poste px-5 text-sobre-acao disabled:opacity-60',
  secundario: 'border border-aco bg-branco px-5 text-tinta disabled:opacity-60',
  texto: 'text-azul-poste underline underline-offset-4 disabled:opacity-60',
  perigo: 'bg-vermelho-poste px-5 text-sobre-acao disabled:opacity-60',
};

export default function Botao({
  variante = 'principal',
  largo = false,
  carregando = false,
  para,
  href,
  className = '',
  children,
  disabled,
  type = 'button',
  ...resto
}: Props) {
  // Carregando mantém a cor cheia: o botão está trabalhando, não desligado.
  const classe = `${BASE} ${VARIANTES[variante]} ${largo ? 'w-full' : ''} ${carregando ? '!opacity-100' : ''} ${className}`;
  const link = resto as AnchorHTMLAttributes<HTMLAnchorElement>;

  if (para) {
    return (
      <Link {...link} to={para} className={classe}>
        {children}
      </Link>
    );
  }
  if (href) {
    return (
      <a {...link} href={href} target="_blank" rel="noopener noreferrer" className={classe}>
        {children}
      </a>
    );
  }
  return (
    <button {...resto} type={type} disabled={disabled || carregando} aria-busy={carregando || undefined} className={classe}>
      {children}
      {carregando && <span aria-hidden="true" className="listra-poste listra-andando absolute inset-x-0 bottom-0 !h-[5px]" />}
    </button>
  );
}
