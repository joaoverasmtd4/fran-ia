import { Aviso, Botao, Dinheiro, Vazio, formatarDinheiro } from '../../componentes/kit';
import { useConsulta } from '../../lib/dados/util';
import { cotaParte, type CotaParte as Dados } from '../../lib/dados/relatorios';
import { Carregando } from '../cliente/comum';
import { Conta, dia, type Periodo } from './comum';
import { baixarCsv, dinheiroCsv, type Celula } from './planilha';

const AVISO = 'Confira com o seu contador antes de usar em nota, imposto ou contrato.';
const MODELOS: Record<string, string> = { aluguel: 'Aluguel de cadeira', salario: 'Salário' };

function planilha(c: Dados): Celula[][] {
  return [
    ['Cota-parte (Lei do Salão Parceiro)', `${dia(c.inicio)} a ${dia(c.fim)}`],
    [AVISO],
    [],
    ['Profissional', 'Contrato', 'Serviços (R$)', 'Do valor, pago antes por clube, pacote ou vale (R$)', 'Cota-parte do profissional (R$)', 'Cota-parte do salão (R$)', 'Produtos e bebidas (R$)', 'Comissão de produtos (R$)'],
    ...c.linhas.map((l) => [
      l.nome, MODELOS[l.modelo] ?? 'Comissão', dinheiroCsv(l.servicos), dinheiroCsv(l.coberto),
      l.salao === null ? '' : dinheiroCsv(l.profissional), dinheiroCsv(l.salao), dinheiroCsv(l.produtos), dinheiroCsv(l.comissao_produtos),
    ]),
    ['Total por comissão', '', dinheiroCsv(c.total.servicos), dinheiroCsv(c.total.coberto), dinheiroCsv(c.total.profissional), dinheiroCsv(c.total.salao)],
  ];
}

export default function CotaParte({ barbeariaId, periodo }: { barbeariaId: string; periodo: Periodo }) {
  const { inicio, fim } = periodo;
  const dados = useConsulta(() => cotaParte(barbeariaId, inicio, fim), [barbeariaId, inicio, fim]);
  const c = dados.dados;

  if (dados.erro) return <Aviso tipo="erro" onTentar={dados.recarregar}>{dados.erro}</Aviso>;
  if (!c) return <Carregando texto="Separando salão e profissional…" />;

  return (
    <section aria-label="Cota-parte" className="flex flex-col gap-4">
      <Aviso tipo="informacao">{AVISO}</Aviso>
      {c.linhas.length === 0 ? (
        <Vazio titulo="Nenhum serviço no período" texto="Escolha outro período, ou feche comandas com serviços." />
      ) : (
        <>
          <div>
            <p className="text-apoio text-aco-forte">Parte do salão nos serviços de {dia(c.inicio)} a {dia(c.fim)}</p>
            <Dinheiro valor={Number(c.total.salao)} tamanho="gg" tom={Number(c.total.salao) < 0 ? 'vermelho' : 'tinta'} />
            <dl>
              <Conta rotulo="Serviços (por comissão)" valor={c.total.servicos} />
              <Conta rotulo="Parte dos profissionais" valor={c.total.profissional} />
            </dl>
          </div>
          {c.linhas.map((l, n) => (
            <section key={n} aria-label={l.nome} className="border-t-2 border-tinta pt-2">
              <h2 className="break-words font-semibold">{l.nome}</h2>
              <dl>
                <Conta rotulo="Serviços" valor={l.servicos} />
                {l.salao !== null && (
                  <>
                    <Conta rotulo="Parte do profissional" valor={l.profissional} />
                    <Conta total rotulo="Parte do salão" valor={l.salao} />
                  </>
                )}
              </dl>
              {l.salao === null && <p className="text-apoio text-aco-forte">{MODELOS[l.modelo]}: não entra na divisão de cota-parte.</p>}
              {Number(l.produtos) > 0 && (
                <p className="text-apoio text-aco-forte">
                  Fora da cota-parte: produtos e bebidas {formatarDinheiro(Number(l.produtos))}, comissão {formatarDinheiro(Number(l.comissao_produtos))}.
                </p>
              )}
            </section>
          ))}
          <p className="text-apoio text-aco-forte">
            Serviços já com desconto, incluindo o que foi pago por clube, pacote ou vale
            {Number(c.total.coberto) > 0 ? ` (${formatarDinheiro(Number(c.total.coberto))})` : ''}. A parte do profissional é a
            comissão de serviço lançada no período. Gorjeta fica fora.
          </p>
          <Botao variante="secundario" largo onClick={() => baixarCsv(`cota_parte_${inicio}_a_${fim}.csv`, planilha(c))}>
            Baixar planilha
          </Botao>
        </>
      )}
    </section>
  );
}
