import { useState } from 'react';
import { Aviso, Botao, Dinheiro, Folha, formatarDinheiro } from '../../componentes/kit';
import { useConsulta } from '../../lib/dados/util';
import { extratoBarbeiro } from '../../lib/dados/financeiro';
import { Carregando } from '../cliente/comum';
import { Fechamentos } from './Acertos';
import { Conta, Itens, dia, usePeriodo } from './comum';
import NovoVale from './Vale';

const STATUS: Record<string, string> = { pendente: 'esperando resposta', aprovado: 'aprovado', recusado: 'recusado' };

export default function Extrato({ barbeariaId, barbeiroId, fuso }: { barbeariaId: string; barbeiroId: string; fuso: string }) {
  const { periodo, valido, seletor } = usePeriodo(fuso);
  const { inicio, fim } = periodo;
  const extrato = useConsulta(valido ? () => extratoBarbeiro(barbeariaId, inicio, fim) : null, [barbeariaId, inicio, fim, valido]);
  const [pedindo, setPedindo] = useState(false);
  const e = extrato.dados;

  return (
    <div className="flex flex-col gap-6">
      {seletor}
      {extrato.erro && <Aviso tipo="erro" onTentar={extrato.recarregar}>{extrato.erro}</Aviso>}
      {!e ? (
        extrato.carregando && <Carregando texto="Abrindo o seu extrato…" />
      ) : (
        <>
          <section aria-label="A receber">
            <p className="text-apoio text-aco-forte">Em aberto hoje: comissões e gorjetas menos vales</p>
            <Dinheiro valor={Number(e.a_receber)} tamanho="gg" tom={Number(e.a_receber) < 0 ? 'vermelho' : 'verde'} />
            <dl className="mt-2">
              <Conta rotulo="Comissão no período" valor={e.comissao} />
              <Conta rotulo="Gorjetas no período" valor={e.gorjetas} />
            </dl>
          </section>
          <section aria-label="Itens">
            <h2 className="border-b-2 border-tinta pb-1 font-semibold">Lançamentos</h2>
            <Itens itens={e.itens} fuso={fuso} />
          </section>
          <section aria-label="Vales">
            <h2 className="border-b-2 border-tinta pb-1 font-semibold">Vales</h2>
            {e.vales.length === 0 ? (
              <p className="py-2 text-aco-forte">Nenhum vale no período.</p>
            ) : (
              <ul className="divide-y divide-linha">
                {e.vales.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-4 py-2">
                    <span className="min-w-0 break-words">
                      {v.motivo || 'Vale'}
                      <span className="block text-apoio text-aco-forte">
                        {dia(v.data)} · {v.descontado ? 'descontado' : STATUS[v.status] ?? v.status}
                      </span>
                    </span>
                    <span className="shrink-0 font-placa text-corpo font-semibold">{formatarDinheiro(Number(v.valor))}</span>
                  </li>
                ))}
              </ul>
            )}
            <Botao variante="secundario" largo className="mt-4" onClick={() => setPedindo(true)}>
              Pedir vale
            </Botao>
          </section>
          <section aria-label="Acertos pagos">
            <h2 className="border-b-2 border-tinta pb-1 font-semibold">Acertos pagos</h2>
            {e.fechamentos.length === 0 ? (
              <p className="py-2 text-aco-forte">Nenhum acerto no período.</p>
            ) : (
              <Fechamentos lista={e.fechamentos} fuso={fuso} />
            )}
          </section>
        </>
      )}
      <Folha aberta={pedindo} titulo="Pedir vale" onFechar={() => setPedindo(false)}>
        <NovoVale barbeiroId={barbeiroId} pedido onPronto={() => { setPedindo(false); extrato.recarregar(); }} />
      </Folha>
    </div>
  );
}
