import { useSearchParams } from 'react-router-dom';
import { Aviso, Vazio } from '../componentes/kit';
import { useConsulta } from '../lib/dados/util';
import { relatorio } from '../lib/dados/financeiro';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import { Conta, dia, usePeriodo } from './financeiro/comum';
import Despesas from './financeiro/Despesas';
import Relatorios from './financeiro/Relatorios';
import CotaParte from './financeiro/CotaParte';

const ABAS = [['resultado', 'Resultado'], ['relatorios', 'Relatórios'], ['cota', 'Cota-parte']] as const;

export default function Financeiro() {
  const { barbeariaId, fuso, ehGestor, carregando } = useUnidadeAtual();
  if (!ehGestor) return <Vazio titulo="Seu perfil não tem acesso ao financeiro" texto="Só o dono e o gerente veem estes números." />;
  if (!barbeariaId || carregando) return <Carregando texto="Somando…" />;
  return <Painel key={barbeariaId} barbeariaId={barbeariaId} fuso={fuso} />;
}

function Painel({ barbeariaId, fuso }: { barbeariaId: string; fuso: string }) {
  const { periodo, valido, seletor } = usePeriodo(fuso);
  const { inicio, fim } = periodo;
  const [busca, setBusca] = useSearchParams();
  const aba = ABAS.find(([chave]) => chave === busca.get('ver'))?.[0] ?? 'resultado';
  const resultado = aba === 'resultado';
  const rel = useConsulta(valido && resultado ? () => relatorio(barbeariaId, inicio, fim) : null, [barbeariaId, inicio, fim, valido, resultado]);
  const r = rel.dados;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Parte do financeiro" className="grid grid-cols-3 border-b border-linha">
        {ABAS.map(([chave, rotulo]) => (
          <button
            key={chave}
            type="button"
            aria-current={aba === chave ? 'page' : undefined}
            onClick={() => setBusca(chave === 'resultado' ? {} : { ver: chave }, { replace: true })}
            className={`min-h-12 border-b-4 font-semibold ${aba === chave ? 'border-azul-poste text-azul-poste' : 'border-transparent text-aco-forte'}`}
          >
            {rotulo}
          </button>
        ))}
      </nav>
      {seletor}
      {aba === 'relatorios' && valido && <Relatorios barbeariaId={barbeariaId} periodo={periodo} />}
      {aba === 'cota' && valido && <CotaParte barbeariaId={barbeariaId} periodo={periodo} />}
      {resultado && rel.erro && <Aviso tipo="erro" onTentar={rel.recarregar}>{rel.erro}</Aviso>}
      {!resultado ? null : !r ? (
        rel.carregando && <Carregando texto="Somando…" />
      ) : (
        <section aria-label="Resultado">
          <p className="text-apoio text-aco-forte">
            Lucro de {dia(r.inicio)} a {dia(r.fim)}
          </p>
          <p className={`font-placa text-numero font-semibold tabular-nums ${Number(r.lucro) < 0 ? 'text-vermelho-poste' : 'text-verde-caixa'}`}>
            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(r.lucro))}
          </p>
          <p className="text-aco-forte">
            {r.margem_pct === null ? 'Sem faturamento, não há margem.' : `Margem de ${Number(r.margem_pct).toLocaleString('pt-BR')}%.`}
          </p>

          <h2 className="mt-4 border-b-2 border-tinta pb-1 font-semibold">Faturamento</h2>
          <dl>
            <Conta rotulo="Vendas nas comandas" valor={r.vendas} />
            <Conta rotulo="Clube, pacotes, vales-presente e taxas" valor={r.clube_pacotes_vales_taxas} />
            <Conta rotulo="Aluguel de cadeiras" valor={r.aluguel_cadeiras} />
            <Conta total rotulo="Faturamento" valor={r.faturamento} />
          </dl>

          <h2 className="mt-4 border-b-2 border-tinta pb-1 font-semibold">O que sai</h2>
          <dl>
            <Conta rotulo="Comissões" valor={r.comissoes} />
            <Conta rotulo="Salários pagos" valor={r.salarios} />
            <Conta rotulo="Custo dos produtos" valor={r.custo_produtos} />
            <Conta rotulo="Despesas" valor={r.despesas} />
            <Conta rotulo="Taxas de cartão e Pix" valor={r.taxas} />
            <Conta total rotulo="Lucro (faturamento menos o que sai)" valor={r.lucro} />
          </dl>
          <p className="mt-2 text-apoio text-aco-forte">
            Gorjeta fica fora. Produto sem custo cadastrado conta como custo zero.
          </p>
          <p className="mt-4 border-t border-linha pt-4">
            No período anterior ({dia(r.anterior.inicio)} a {dia(r.anterior.fim)}):{' '}
            {Number(r.anterior.faturamento) === 0 && Number(r.anterior.lucro) === 0
              ? 'sem movimento para comparar.'
              : `faturamento ${dinheiro(r.anterior.faturamento)}, lucro ${dinheiro(r.anterior.lucro)}.`}
          </p>
        </section>
      )}
      {resultado && valido && <Despesas barbeariaId={barbeariaId} fuso={fuso} inicio={inicio} fim={fim} onMudou={rel.recarregar} />}
    </div>
  );
}

function dinheiro(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v));
}
