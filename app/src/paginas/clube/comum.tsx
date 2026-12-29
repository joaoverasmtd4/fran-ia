import type { ReactNode } from 'react';
import { Caixinha } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function Secao({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo}>
      <div className="flex min-h-[44px] items-end justify-between gap-3 border-b-2 border-tinta pb-1">
        <h3 className="font-semibold">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

export const Falta = ({ children }: { children: ReactNode }) => (
  <p className="border-b border-linha py-3 text-aco-forte">{children}</p>
);

export function Numero({ rotulo, valor, onValor, tipo = 'number', ajuda }: {
  rotulo: string; valor: string; onValor: (v: string) => void; tipo?: 'number' | 'time'; ajuda?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className={CLASSE_ROTULO}>{rotulo}</span>
      <input type={tipo} min={0} inputMode={tipo === 'number' ? 'numeric' : undefined} value={valor}
        onChange={(e) => onValor(e.target.value)} className={`mt-1 ${classeControle(false)}`} />
      {ajuda && <span className="mt-1 block text-apoio text-aco-forte">{ajuda}</span>}
    </label>
  );
}

export function EscolhaServicos({ servicos, marcados, onMarcar }: {
  servicos: { id: string; nome: string; ativo: boolean }[]; marcados: string[]; onMarcar: (ids: string[]) => void;
}) {
  const lista = servicos.filter((s) => s.ativo || marcados.includes(s.id));
  return (
    <fieldset>
      <legend className={CLASSE_ROTULO}>Serviços incluídos</legend>
      {lista.length === 0 && <p className="text-aco-forte">Cadastre um serviço primeiro, em Mais, Serviços.</p>}
      {lista.map((s) => (
        <Caixinha key={s.id} rotulo={s.nome} checked={marcados.includes(s.id)}
          onChange={(e) => onMarcar(e.target.checked ? [...marcados, s.id] : marcados.filter((i) => i !== s.id))} />
      ))}
    </fieldset>
  );
}
