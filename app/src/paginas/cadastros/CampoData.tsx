import { useId, type InputHTMLAttributes } from 'react';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';

// Data e hora com o seletor do próprio aparelho (o Campo do kit não tem esses tipos).
export default function CampoData({ rotulo, type, ...resto }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; type: 'date' | 'time' }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <input {...resto} id={id} type={type} className={`mt-1 ${classeControle(false)}`} />
    </div>
  );
}
