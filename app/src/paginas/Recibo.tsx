import { useParams } from 'react-router-dom';
import { Aviso, Botao, formatarDinheiro } from '../componentes/kit';
import { useConsulta } from '../lib/dados/util';
import { reciboAcerto, type Recibo as Dados } from '../lib/dados/relatorios';
import { Carregando } from './cliente/comum';
import { dia } from './financeiro/comum';
import './financeiro/recibo.css';

const TIPOS: Record<string, string> = { item: 'Comissão', gorjeta: 'Gorjeta', clube: 'Clube', premio: 'Prêmio', estorno: 'Estorno' };

// Página limpa (fora do menu) para imprimir ou salvar em PDF pelo próprio aparelho.
export default function Recibo() {
  const { id = '' } = useParams();
  const dados = useConsulta(() => reciboAcerto(id), [id]);
  return (
    <main className="recibo mx-auto w-full max-w-conteudo p-4 sm:px-6">
      {dados.erro && <Aviso tipo="erro" onTentar={dados.recarregar}>{dados.erro}</Aviso>}
      {!dados.dados && dados.carregando && <Carregando texto="Montando o recibo…" />}
      <div className="nao-imprimir mb-4 flex flex-wrap items-center gap-4">
        {dados.dados && <Botao onClick={() => window.print()}>Imprimir ou salvar em PDF</Botao>}
        <Botao variante="texto" para="/mais/comissoes">Voltar para comissões</Botao>
      </div>
      {dados.dados && <Folha r={dados.dados} />}
    </main>
  );
}

function Folha({ r }: { r: Dados }) {
  const data = (instante: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: r.fuso }).format(new Date(instante));
  const liquido = Number(r.liquido);
  const conta: [string, number][] = [
    ['Comissão', Number(r.comissao)],
    ['Gorjetas', Number(r.gorjetas)],
    ...(Number(r.salario) > 0 ? [['Salário', Number(r.salario)] as [string, number]] : []),
    ...(Number(r.aluguel) > 0 ? [['Aluguel de cadeira', -Number(r.aluguel)] as [string, number]] : []),
    ['Vales descontados', Number(r.vales) ? -Number(r.vales) : 0],
  ];
  // Vale maior que o ganho: o banco paga zero e leva o resto para o próximo acerto.
  const saldo = Math.round((liquido - conta.reduce((s, [, v]) => s + v, 0)) * 100) / 100;
  if (saldo !== 0) conta.push(['Saldo levado ao próximo acerto', saldo]);

  return (
    <article className="flex flex-col gap-4">
      <header className="border-b-2 border-tinta pb-2">
        <h1 className="break-words font-placa text-titulo font-semibold">{r.barbearia}</h1>
        <p>Recibo de acerto</p>
        <p className="break-words font-semibold">{r.barbeiro}</p>
        <p className="text-apoio">Acerto até {dia(r.fim)}, registrado em {data(r.pago_em)}. Recibo {r.id.slice(0, 8)}.</p>
      </header>

      <div>
        <p className="text-apoio">{liquido < 0 ? 'Valor que o profissional deve ao salão' : 'Valor líquido'}</p>
        <p className="font-placa text-numero font-semibold">{formatarDinheiro(Math.abs(liquido))}</p>
        <dl>
          {conta.map(([rotulo, valor]) => (
            <div key={rotulo} className="flex justify-between gap-4 border-t border-linha py-1">
              <dt>{rotulo}</dt>
              <dd className="whitespace-nowrap">{formatarDinheiro(valor)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section>
        <h2 className="border-b-2 border-tinta pb-1 font-semibold">Lançamentos</h2>
        {r.itens.length === 0 ? (
          <p className="py-2">Nenhum lançamento de comissão ou gorjeta.</p>
        ) : (
          <ul>
            {r.itens.map((i, n) => (
              <li key={n} className="flex justify-between gap-4 border-b border-linha py-1">
                <span className="min-w-0 break-words">
                  {i.descricao ?? TIPOS[i.tipo] ?? i.tipo}
                  <span className="block text-apoio">{data(i.data)} · {TIPOS[i.tipo] ?? i.tipo}</span>
                </span>
                <span className="whitespace-nowrap">{formatarDinheiro(Number(i.valor))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {r.lista_vales.length > 0 && (
        <section>
          <h2 className="border-b-2 border-tinta pb-1 font-semibold">Vales descontados</h2>
          <ul>
            {r.lista_vales.map((v, n) => (
              <li key={n} className="flex justify-between gap-4 border-b border-linha py-1">
                <span className="min-w-0 break-words">{v.motivo || 'Vale'} · {dia(v.data)}</span>
                <span className="whitespace-nowrap">{formatarDinheiro(Number(v.valor))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="assinatura mt-8 grid grid-cols-2 gap-4 text-apoio">
        <p className="border-t border-tinta pt-1">Salão</p>
        <p className="break-words border-t border-tinta pt-1">{r.barbeiro}</p>
      </footer>
    </article>
  );
}
