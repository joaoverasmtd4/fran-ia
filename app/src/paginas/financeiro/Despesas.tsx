import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Dinheiro, Folha, Selecao, Vazio } from '../../componentes/kit';
import { hojeNoFuso, novoIdTentativa, useAcao, useConsulta } from '../../lib/dados/util';
import { CATEGORIAS, cancelarDespesa, lancarDespesa, listarDespesas, pagarDespesa } from '../../lib/dados/financeiro';
import { Carregando } from '../cliente/comum';
import { CampoData, dia } from './comum';

type Props = { barbeariaId: string; fuso: string; inicio: string; fim: string; onMudou: () => void };
type Despesa = Awaited<ReturnType<typeof listarDespesas>>[number];

const nomeCategoria = (c: string) => CATEGORIAS.find(([v]) => v === c)?.[1] ?? c;

export default function Despesas({ barbeariaId, fuso, inicio, fim, onMudou }: Props) {
  const lista = useConsulta(() => listarDespesas(barbeariaId, inicio, fim), [barbeariaId, inicio, fim]);
  const [nova, setNova] = useState(false);
  const [cancelando, setCancelando] = useState<Despesa | null>(null);
  const [encerrar, setEncerrar] = useState(false);
  const [pagando, setPagando] = useState<string | null>(null);

  function mudou() {
    lista.recarregar();
    onMudou();
  }

  const pagar = useAcao(async (id: string) => {
    setPagando(id);
    await pagarDespesa(id);
    mudou();
  });
  const cancelar = useAcao(async (d: Despesa) => {
    await cancelarDespesa(d.id, encerrar);
    setCancelando(null);
    mudou();
  });

  return (
    <section aria-label="Despesas">
      <h2 className="border-b-2 border-tinta pb-1 font-semibold">Despesas do período</h2>
      {lista.erro && <Aviso tipo="erro" onTentar={lista.recarregar}>{lista.erro}</Aviso>}
      {pagar.erro && <Aviso tipo="erro">{pagar.erro}</Aviso>}
      {!lista.dados ? (
        lista.carregando && <Carregando texto="Carregando despesas…" />
      ) : lista.dados.length === 0 ? (
        <Vazio titulo="Nenhuma despesa no período" texto="Lance aluguel, energia e o que mais sai do bolso para o lucro ficar certo." />
      ) : (
        <ul className="divide-y divide-linha border-b border-linha">
          {lista.dados.map((d) => (
            <li key={d.id} className="py-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{d.descricao || nomeCategoria(d.categoria)}</p>
                  <p className="text-apoio text-aco-forte">
                    {nomeCategoria(d.categoria)} · {dia(d.data)}
                    {d.recorrente || d.origem_id ? ' · todo mês' : ''}
                  </p>
                </div>
                <Dinheiro valor={Number(d.valor)} />
              </div>
              <div className="flex items-center justify-between gap-3">
                {d.pago_em ? (
                  <span className="flex min-h-[44px] items-center font-semibold text-verde-caixa">Paga</span>
                ) : (
                  <Botao variante="secundario" carregando={pagar.executando && pagando === d.id} onClick={() => void pagar.executar(d.id)}>
                    Marcar paga
                  </Botao>
                )}
                <Botao variante="texto" onClick={() => { setEncerrar(false); cancelar.limparErro(); setCancelando(d); }}>
                  Cancelar despesa
                </Botao>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Botao largo className="mt-4" onClick={() => setNova(true)}>
        Lançar despesa
      </Botao>

      <Folha aberta={nova} titulo="Nova despesa" onFechar={() => setNova(false)}>
        <NovaDespesa barbeariaId={barbeariaId} fuso={fuso} onPronto={() => { setNova(false); mudou(); }} />
      </Folha>

      <Folha aberta={cancelando !== null} titulo="Cancelar despesa" onFechar={() => setCancelando(null)}>
        {cancelando && (
          <div className="flex flex-col gap-3">
            <p>
              {cancelando.descricao || nomeCategoria(cancelando.categoria)}, {dia(cancelando.data)}. Ela sai da conta do lucro.
            </p>
            {(cancelando.recorrente || cancelando.origem_id) && (
              <Caixinha rotulo="Parar de repetir nos próximos meses" checked={encerrar} onChange={(e) => setEncerrar(e.target.checked)} />
            )}
            {cancelar.erro && <Aviso tipo="erro">{cancelar.erro}</Aviso>}
            <Botao variante="perigo" largo carregando={cancelar.executando} onClick={() => void cancelar.executar(cancelando)}>
              Confirmar cancelamento
            </Botao>
          </div>
        )}
      </Folha>
    </section>
  );
}

function NovaDespesa({ barbeariaId, fuso, onPronto }: { barbeariaId: string; fuso: string; onPronto: () => void }) {
  const [id] = useState(novoIdTentativa);
  const [categoria, setCategoria] = useState('');
  const [valor, setValor] = useState<number | null>(null);
  const [data, setData] = useState(() => hojeNoFuso(fuso));
  const [descricao, setDescricao] = useState('');
  const [recorrente, setRecorrente] = useState(false);
  const [falta, setFalta] = useState<string | null>(null);
  const salvar = useAcao(async () => {
    await lancarDespesa(barbeariaId, { id, categoria, valor: valor!, data, descricao, recorrente });
    onPronto();
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    const problema = !categoria ? 'Escolha a categoria.' : !valor ? 'Informe o valor.' : !data ? 'Informe a data.' : null;
    setFalta(problema);
    if (!problema) void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      <Selecao rotulo="Categoria" vazio="Escolha" opcoes={CATEGORIAS.map(([v, r]) => ({ valor: v, rotulo: r }))} value={categoria} onChange={(e) => setCategoria(e.target.value)} />
      <Campo tipo="dinheiro" rotulo="Valor" valor={valor} onValor={setValor} />
      <CampoData rotulo="Vencimento" valor={data} onValor={setData} />
      <Campo rotulo="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      <Caixinha rotulo="Repete todo mês" checked={recorrente} onChange={(e) => setRecorrente(e.target.checked)} />
      {(falta || salvar.erro) && <Aviso tipo="erro">{falta || salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>
        Salvar despesa
      </Botao>
    </form>
  );
}
