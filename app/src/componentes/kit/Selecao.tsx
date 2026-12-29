import { useId, type SelectHTMLAttributes } from 'react';
import { CLASSE_ROTULO, classeControle } from './campoBase';

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  rotulo: string;
  erro?: string | null;
  /** Primeira opção vazia (ex.: "Escolha a UF"). */
  vazio?: string;
  opcoes: { valor: string; rotulo: string }[];
};

export default function Selecao({ rotulo, erro, vazio, opcoes, id, className = '', ...resto }: Props) {
  const gerado = useId();
  const idFinal = id ?? gerado;
  return (
    <div>
      <label htmlFor={idFinal} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <select
        {...resto}
        id={idFinal}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${idFinal}-erro` : undefined}
        className={`mt-1 ${classeControle(Boolean(erro))} ${className}`}
      >
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
      {erro && (
        <p id={`${idFinal}-erro`} role="alert" className="mt-1 text-apoio text-vermelho-poste">
          {erro}
        </p>
      )}
    </div>
  );
}
