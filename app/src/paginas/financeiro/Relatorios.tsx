import { useState } from 'react';
import { Aviso, Botao, Dinheiro, Selecao, Vazio, formatarDinheiro } from '../../componentes/kit';
import { useConsulta } from '../../lib/dados/util';
import { relatorioVendas, type Relatorio } from '../../lib/dados/relatorios';
import { Carregando } from '../cliente/comum';
import { dia, type Periodo } from './comum';
import { baixarCsv, dinheiroCsv, type Celula } from './planilha';

const FORMAS: Record<string, string> = {
  dinheiro: 'Dinheiro', pix: 'Pix', credito: 'Crédito', debito: 'Débito', cashback: 'Cashback',
  vale_presente: 'Vale-presente', assinatura: 'Clube', pacote: 'Pacote',
};
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const VISOES = [
  { valor: 'barbeiro', rotulo: 'Barbeiro' },
  { valor: 'servico', rotulo: 'Serviço' },
  { valor: 'produto', rotulo: 'Produto e bebida' },
  { valor: 'forma', rotulo: 'Forma de pagamento' },
  { valor: 'hora', rotulo: 'Hora do dia' },
  { valor: 'semana', rotulo: 'Dia da semana' },
];

type Linha = { nome: string; valor: number; apoio: string };
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const coberto = (v: number) => (Number(v) > 0 ? ` · mais ${formatarDinheiro(Number(v))} já pago por clube, pacote ou vale` : '');

function linhas(r: Relatorio, visao: string): Linha[] {
  const item = (s: Relatorio['por_servico'][number]) => ({ nome: s.nome, valor: Number(s.vendas), apoio: `${s.qtd} vendido(s)${coberto(s.coberto)}` });
  switch (visao) {
    case 'barbeiro':
      return r.por_barbeiro.map((b) => ({
        nome: b.nome,
        valor: Number(b.vendas),
        apoio: `${plural(b.atendimentos, 'atendimento', 'atendimentos')} · comissão ${formatarDinheiro(Number(b.comissao))} · gorjetas ${formatarDinheiro(Number(b.gorjetas))}${coberto(b.coberto)}`,
      }));
    case 'servico':
      return r.por_servico.map(item);
    case 'produto':
      return r.por_produto.map(item);
    case 'forma':
      return r.por_forma.map((f) => ({
        nome: FORMAS[f.forma] ?? f.forma,
        valor: Number(f.valor),
        apoio: `${plural(f.qtd, 'pagamento', 'pagamentos')}${Number(f.taxa) > 0 ? ` · taxa ${formatarDinheiro(Number(f.taxa))}` : ''}`,
      }));
    case 'hora':
      return r.por_hora.map((h) => ({ nome: `${String(h.hora).padStart(2, '0')}h`, valor: Number(h.vendas), apoio: plural(h.atendimentos, 'atendimento', 'atendimentos') }));
    default:
      return r.por_dia_semana.map((d) => ({ nome: DIAS[d.dia], valor: Number(d.vendas), apoio: plural(d.atendimentos, 'atendimento', 'atendimentos') }));
  }
}

function planilha(r: Relatorio, { inicio, fim }: Periodo): Celula[][] {
  const tabela = (titulo: string, lista: Relatorio['por_servico']): Celula[][] => [
    [], [titulo], ['Nome', 'Quantidade', 'Vendas (R$)', 'Pago antes por clube, pacote ou vale (R$)'],
    ...lista.map((s) => [s.nome, s.qtd, dinheiroCsv(s.vendas), dinheiroCsv(s.coberto)]),
  ];
  return [
    ['Relatório de vendas', `${dia(inicio)} a ${dia(fim)}`],
    ['Vendas nas comandas (R$)', dinheiroCsv(r.vendas)],
    ['Clube, pacotes, vales-presente e taxas (R$)', dinheiroCsv(r.resultado.clube_pacotes_vales_taxas)],
    ['Aluguel de cadeiras (R$)', dinheiroCsv(r.resultado.aluguel_cadeiras)],
    ['Faturamento (R$)', dinheiroCsv(r.resultado.faturamento)],
    ['Atendimentos', r.atendimentos],
    [], ['Por barbeiro'], ['Nome', 'Atendimentos', 'Vendas (R$)', 'Pago antes (R$)', 'Comissão (R$)', 'Gorjetas (R$)'],
    ...r.por_barbeiro.map((b) => [b.nome, b.atendimentos, dinheiroCsv(b.vendas), dinheiroCsv(b.coberto), dinheiroCsv(b.comissao), dinheiroCsv(b.gorjetas)]),
    ...tabela('Por serviço', r.por_servico),
    ...tabela('Por produto e bebida', r.por_produto),
    ...tabela('Pacotes, clube e vales vendidos na comanda', r.outros_itens),
    [], ['Por forma de pagamento (inclui gorjetas)'], ['Forma', 'Pagamentos', 'Valor (R$)', 'Taxa (R$)'],
    ...r.por_forma.map((f) => [FORMAS[f.forma] ?? f.forma, f.qtd, dinheiroCsv(f.valor), dinheiroCsv(f.taxa)]),
    [], ['Por hora do dia'], ['Hora', 'Atendimentos', 'Vendas (R$)'],
    ...r.por_hora.map((h) => [`${String(h.hora).padStart(2, '0')}h`, h.atendimentos, dinheiroCsv(h.vendas)]),
    [], ['Por dia da semana'], ['Dia', 'Atendimentos', 'Vendas (R$)'],
    ...r.por_dia_semana.map((d) => [DIAS[d.dia], d.atendimentos, dinheiroCsv(d.vendas)]),
  ];
}

export default function Relatorios({ barbeariaId, periodo }: { barbeariaId: string; periodo: Periodo }) {
  const { inicio, fim } = periodo;
  const rel = useConsulta(() => relatorioVendas(barbeariaId, inicio, fim), [barbeariaId, inicio, fim]);
  const [visao, setVisao] = useState('barbeiro');
  const r = rel.dados;

  if (rel.erro) return <Aviso tipo="erro" onTentar={rel.recarregar}>{rel.erro}</Aviso>;
  if (!r) return <Carregando texto="Separando as vendas…" />;
  if (r.atendimentos === 0 && r.por_barbeiro.length === 0) {
    return <Vazio titulo="Nenhuma comanda fechada no período" texto="Escolha outro período, ou feche comandas para os relatórios aparecerem." />;
  }

  const lista = linhas(r, visao);
  const maior = Math.max(1, ...lista.map((l) => l.valor));
  // A conferência é entre duas contas do banco: este relatório e o resultado do Financeiro.
  const confere = Math.round(Number(r.vendas) * 100) === Math.round(Number(r.resultado.vendas) * 100);
  const outros = r.outros_itens.reduce((s, o) => s + Number(o.vendas), 0);

  return (
    <section aria-label="Relatórios" className="flex flex-col gap-4">
      <div>
        <p className="text-apoio text-aco-forte">Vendas nas comandas de {dia(inicio)} a {dia(fim)}</p>
        <Dinheiro valor={Number(r.vendas)} tamanho="gg" />
        <p className="text-aco-forte">
          {plural(r.atendimentos, 'comanda fechada', 'comandas fechadas')}. Gorjeta fica fora.
        </p>
        {confere ? (
          <p className="text-apoio text-verde-caixa">Confere com o resultado do período.</p>
        ) : (
          <Aviso tipo="erro">Não confere com o resultado do período ({formatarDinheiro(Number(r.resultado.vendas))}). Atualize a tela.</Aviso>
        )}
      </div>
      <Selecao rotulo="Ver por" opcoes={VISOES} value={visao} onChange={(e) => setVisao(e.target.value)} />
      {visao === 'forma' && (
        <p className="text-apoio text-aco-forte">Aqui entra o que foi pago na comanda, com gorjeta e uso de clube, pacote ou vale.</p>
      )}
      {(visao === 'hora' || visao === 'semana') && (
        <p className="text-apoio text-aco-forte">Pelo horário marcado; sem horário, pela abertura da comanda.</p>
      )}
      {lista.length === 0 ? (
        <p className="py-4 text-aco-forte">Nada vendido deste tipo no período.</p>
      ) : (
        <ul className="divide-y divide-linha border-y border-linha">
          {lista.map((l, n) => (
            <li key={n} className="py-2">
              <div className="flex items-center justify-between gap-4">
                <span className="min-w-0 break-words font-semibold">{l.nome}</span>
                <Dinheiro valor={l.valor} />
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-linha">
                <div className="h-full bg-azul-poste" style={{ width: `${Math.max(0, (l.valor * 100) / maior)}%` }} />
              </div>
              <p className="mt-1 text-apoio text-aco-forte">{l.apoio}</p>
            </li>
          ))}
        </ul>
      )}
      {(visao === 'servico' || visao === 'produto') && outros > 0 && (
        <p className="text-apoio text-aco-forte">Pacotes, clube e vales vendidos na comanda somam {formatarDinheiro(outros)} à parte.</p>
      )}
      <Botao variante="secundario" largo onClick={() => baixarCsv(`relatorio_${inicio}_a_${fim}.csv`, planilha(r, periodo))}>
        Baixar planilha
      </Botao>
      <p className="text-apoio text-aco-forte">A planilha leva os seis relatórios do período.</p>
    </section>
  );
}
