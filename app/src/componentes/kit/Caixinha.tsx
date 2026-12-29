import type { InputHTMLAttributes, ReactNode } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { rotulo: ReactNode };

export default function Caixinha({ rotulo, className = '', ...resto }: Props) {
  return (
    <label className={`flex min-h-[44px] cursor-pointer items-center gap-3 text-corpo text-tinta ${className}`}>
      <input {...resto} type="checkbox" className="h-6 w-6 shrink-0 accent-azul-poste" />
      <span className="min-w-0">{rotulo}</span>
    </label>
  );
}
