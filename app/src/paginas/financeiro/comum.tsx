import { useId, useState } from 'react';
import { Dinheiro } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';
import { hojeNoFuso, somarDias } from '../../lib/dados/util';
import type { ItemAcerto } from '../../lib/dados/financeiro';

// "2026-12-29" -> "29/12/2026" (data sem hora: não passa por fuso).
export function dia(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

export function CampoData({ rotulo, valor, onValor }: { rotulo: string; valor: string; onValor: (v: string) => void }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <input id={id} type="date" value={valor} onChange={(e) => onValor(e.target.value)} className={`mt-1 block ${classeControle(false)}`} />
    </div>
  );
}

const OPCOES = [['hoje', 'Hoje'], ['7', '7 dias'], ['mes', 'Mês'], ['outro', 'Personalizado']] as const;

export type Periodo = { inicio: string; fim: string };

export function usePeriodo(fuso: string) {
  const [modo, setModo] = useState<(typeof OPCOES)[number][0]>('mes');
  const hoje = hojeNoFuso(fuso);
  const [livre, setLivre] = useState<Periodo>({ inicio: `${hoje.slice(0, 7)}-01`, fim: hoje });
  const periodo: Periodo =
    modo === 'hoje' ? { inicio: hoje, fim: hoje }
    : modo === '7' ? { inicio: somarDias(hoje, -6), fim: hoje }
    : modo === 'mes' ? { inicio: `${hoje.slice(0, 7)}-01`, fim: hoje }
    : livre;
  const valido = Boolean(periodo.inicio && periodo.fim && periodo.inicio <= periodo.fim);

  const seletor = (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Período" className="flex flex-wrap gap-2">
        {OPCOES.map(([chave, rotulo]) => (
          <button
            key={chave}
            type="button"
            aria-pressed={modo === chave}
            onClick={() => setModo(chave)}
            className={`min-h-12 rounded border px-4 font-semibold ${modo === chave ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {modo === 'outro' && (
        <div className="grid grid-cols-2 gap-4">
          <CampoData rotulo="De" valor={livre.inicio} onValor={(inicio) => setLivre({ ...livre, inicio })} />
          <CampoData rotulo="Até" valor={livre.fim} onValor={(fim) => setLivre({ ...livre, fim })} />
        </div>
      )}
      {!valido && <p role="alert" className="text-apoio text-vermelho-poste">A data final precisa ser igual ou depois da inicial.</p>}
    </div>
  );
  return { periodo, valido, seletor };
}

export function Conta({ rotulo, valor, total = false }: { rotulo: string; valor: number; total?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-2 ${total ? 'border-t-2 border-tinta font-semibold' : ''}`}>
      <dt className="min-w-0">{rotulo}</dt>
      <dd>
        <Dinheiro valor={Number(valor)} tamanho={total ? 'g' : 'm'} tom={Number(valor) < 0 ? 'vermelho' : 'tinta'} />
      </dd>
    </div>
  );
}

const TIPOS: Record<string, string> = { item: 'Venda', gorjeta: 'Gorjeta', clube: 'Clube', premio: 'Prêmio', estorno: 'Estorno' };

export function Itens({ itens, fuso }: { itens: ItemAcerto[]; fuso: string }) {
  if (itens.length === 0) return <p className="py-2 text-aco-forte">Nenhum lançamento de comissão ou gorjeta.</p>;
  return (
    <ul className="divide-y divide-linha">
      {itens.map((i, n) => (
        <li key={n} className="flex items-center justify-between gap-4 py-2">
          <span className="min-w-0">
            <span className="block break-words">{i.descricao ?? TIPOS[i.tipo] ?? i.tipo}</span>
            <span className="block text-apoio text-aco-forte">
              {new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(i.data))}
              {' · '}
              {TIPOS[i.tipo] ?? i.tipo}
              {i.pago ? ' · pago' : ''}
            </span>
          </span>
          <Dinheiro valor={Number(i.valor)} />
        </li>
      ))}
    </ul>
  );
}
