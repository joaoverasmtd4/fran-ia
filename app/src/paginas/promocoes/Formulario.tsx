import { useState, type ReactNode } from 'react';
import { Aviso, Botao, Caixinha, Campo, Selecao, formatarDinheiro } from '../../componentes/kit';
import { mudarSituacao, salvarRascunho, simular, type Nomes, type Opcao, type Simulacao } from '../../lib/dados/promocoes';
import { novoIdTentativa, useAcao } from '../../lib/dados/util';
import {
  DIAS, FORMAS, GATILHOS, PREMIOS, frase, gatilhoPadrao, normalizar, podeSerNaHora, premioPadrao, quandoVale, type Regra,
} from './regra';

type Props = {
  barbeariaId: string;
  nomes: Nomes;
  inicial: { id?: string; nome: string; regra: Regra };
  onPronto: (mensagem: string) => void;
};

function Numero({ rotulo, valor, onValor, ajuda }: { rotulo: string; valor: number | undefined; onValor: (n: number | undefined) => void; ajuda?: string }) {
  const [texto, setTexto] = useState(valor === undefined ? '' : String(valor).replace('.', ','));
  return (
    <Campo
      rotulo={rotulo}
      ajuda={ajuda}
      inputMode="decimal"
      value={texto}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d,.]/g, '');
        setTexto(t);
        const n = Number(t.replace(',', '.'));
        onValor(t === '' || !Number.isFinite(n) ? undefined : n);
      }}
    />
  );
}

function Varios<T extends string | number>({ rotulo, opcoes, marcados, onMudar }: { rotulo: string; opcoes: [T, string][]; marcados: T[]; onMudar: (m: T[]) => void }) {
  if (!opcoes.length) return null;
  return (
    <fieldset>
      <legend className="text-apoio font-semibold">{rotulo}</legend>
      <div className="grid grid-cols-2 gap-x-3">
        {opcoes.map(([v, t]) => (
          <Caixinha key={v} rotulo={t} checked={marcados.includes(v)} onChange={(e) => onMudar(e.target.checked ? [...marcados, v] : marcados.filter((x) => x !== v))} />
        ))}
      </div>
    </fieldset>
  );
}

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3 border-t border-linha pt-3">
    <h3 className="font-placa text-preco font-semibold">{titulo}</h3>
    {children}
  </section>
);

const pares = (o: Opcao[]): [string, string][] => o.map((x) => [x.id, x.nome]);
const opcoes = (p: [string, string][]) => p.map(([valor, rotulo]) => ({ valor, rotulo }));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function DiaDoAno({ rotulo, valor, onValor }: { rotulo: string; valor: string; onValor: (md: string) => void }) {
  const [mes, dia] = valor.split('-');
  const dd = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="grid grid-cols-2 gap-2">
      <Selecao rotulo={`${rotulo}: dia`} value={dia} opcoes={Array.from({ length: 31 }, (_, i) => ({ valor: dd(i + 1), rotulo: String(i + 1) }))} onChange={(e) => onValor(`${mes}-${e.target.value}`)} />
      <Selecao rotulo="mês" value={mes} opcoes={MESES.map((m, i) => ({ valor: dd(i + 1), rotulo: m }))} onChange={(e) => onValor(`${e.target.value}-${dia}`)} />
    </div>
  );
}

export default function Formulario({ barbeariaId, nomes, inicial, onPronto }: Props) {
  const [nome, setNome] = useState(inicial.nome);
  const [regra, setRegra] = useState<Regra>(inicial.regra);
  const [id] = useState(() => inicial.id ?? novoIdTentativa());
  const [existe, setExiste] = useState(Boolean(inicial.id));
  const [simulacao, setSimulacao] = useState<{ de: string; r: Simulacao } | null>(null);

  const g = regra.gatilho;
  const p = regra.premio;
  const c = regra.condicoes ?? {};
  const l = regra.limite ?? {};
  const limpa = normalizar(regra);
  const chave = JSON.stringify(limpa);
  const resultado = simulacao?.de === chave ? simulacao.r : null;

  const gat = (m: Partial<Regra['gatilho']>) => setRegra((r) => ({ ...r, gatilho: { ...r.gatilho, ...m } }));
  const pre = (m: Partial<Regra['premio']>) => setRegra((r) => ({ ...r, premio: { ...r.premio, ...m } }));
  const con = (m: Partial<NonNullable<Regra['condicoes']>>) => setRegra((r) => ({ ...r, condicoes: { ...r.condicoes, ...m } }));
  const lim = (m: Partial<NonNullable<Regra['limite']>>) => setRegra((r) => ({ ...r, limite: { ...r.limite, ...m } }));

  const acaoSimular = useAcao(async () => {
    const r = await simular(barbeariaId, limpa);
    setSimulacao({ de: chave, r });
  });
  const acaoSalvar = useAcao(async (ativar: boolean) => {
    await salvarRascunho(barbeariaId, id, nome, limpa, existe);
    setExiste(true);
    if (ativar) await mudarSituacao(id, 'ativar');
    onPronto(ativar ? `"${nome.trim()}" está ativa.` : `"${nome.trim()}" salva como rascunho.`);
  });
  const erro = acaoSimular.erro ?? acaoSalvar.erro;

  return (
    <div className="flex flex-col gap-3">
      <p className="border-l-4 border-azul-poste pl-3" aria-live="polite">{frase(limpa, nomes)}</p>
      <Campo rotulo="Nome da promoção" value={nome} onChange={(e) => setNome(e.target.value)} />

      <Parte titulo="Quando vale">
        <Selecao rotulo="Acontece" value={g.tipo} opcoes={opcoes(GATILHOS)} onChange={(e) => setRegra((r) => ({ ...r, gatilho: gatilhoPadrao(e.target.value) }))} />
        {g.tipo === 'a_cada_n_servicos' && (
          <>
            <Numero rotulo="Quantos serviços" valor={g.n} onValor={(n) => { gat({ n }); if (n) setNome((x) => x.replace(/(a cada )\d+/i, `$1${n}`)); }} />
            <Varios rotulo="Só contam estes serviços (nenhum marcado = todos)" opcoes={pares(nomes.servicos)} marcados={g.servicos ?? []} onMudar={(servicos) => gat({ servicos })} />
          </>
        )}
        {g.tipo === 'valor_gasto' && <Numero rotulo="Valor em reais" valor={g.valor} onValor={(valor) => gat({ valor })} />}
        {g.tipo === 'aniversario' && (
          <Selecao rotulo="Vale no" value={g.periodo ?? 'mes'} opcoes={opcoes([['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']])} onChange={(e) => gat({ periodo: e.target.value })} />
        )}
        {g.tipo === 'dia_semana' && (
          <Varios rotulo="Dias" opcoes={DIAS.map((d, i): [number, string] => [i, d])} marcados={Array.isArray(g.dias) ? g.dias : []} onMudar={(dias) => gat({ dias: [...dias].sort() })} />
        )}
        {g.tipo === 'faixa_horario' && (
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="Das (ex.: 09:00)" value={g.inicio ?? ''} onChange={(e) => gat({ inicio: e.target.value })} />
            <Campo rotulo="Até" value={g.fim ?? ''} onChange={(e) => gat({ fim: e.target.value })} />
          </div>
        )}
        {(g.tipo === 'voltou_em_dias' || g.tipo === 'sem_vir_dias') && (
          <Numero key={g.tipo} rotulo="Quantos dias" valor={typeof g.dias === 'number' ? g.dias : undefined} onValor={(dias) => gat({ dias })} />
        )}
        {g.tipo === 'compra_produto' && (
          <>
            <Numero rotulo="Quantas unidades" valor={g.quantidade} onValor={(quantidade) => gat({ quantidade })} />
            <Selecao rotulo="De qual tipo" vazio="Qualquer produto" value={g.categoria ?? ''} opcoes={opcoes([['cosmetico', 'Cosmético'], ['bebida', 'Bebida'], ['outro', 'Outro']])} onChange={(e) => gat({ categoria: e.target.value })} />
            <Varios rotulo="Só estes produtos (opcional)" opcoes={pares(nomes.produtos)} marcados={g.produtos ?? []} onMudar={(produtos) => gat({ produtos })} />
          </>
        )}
        {g.tipo === 'servicos_juntos' && (
          <>
            <Varios rotulo="Quais serviços (2 ou mais)" opcoes={pares(nomes.servicos)} marcados={g.servicos ?? []} onMudar={(servicos) => gat({ servicos, quantidade: servicos.length ? undefined : 2 })} />
            {!g.servicos?.length && <Numero rotulo="Ou qualquer combinação de quantos serviços" valor={g.quantidade} onValor={(quantidade) => gat({ quantidade })} />}
          </>
        )}
        {g.tipo === 'data_especial' && (
          <>
            <DiaDoAno rotulo="De" valor={g.de ?? '12-01'} onValor={(de) => gat({ de })} />
            <DiaDoAno rotulo="Até" valor={g.ate ?? '12-31'} onValor={(ate) => gat({ ate })} />
          </>
        )}
        {g.tipo === 'horario_vago' && <Numero rotulo="Marcado com até quantas horas de antecedência" valor={g.horas} onValor={(horas) => gat({ horas })} />}
      </Parte>

      <Parte titulo="O que o cliente ganha">
        <Selecao rotulo="Prêmio" value={p.tipo} opcoes={opcoes(PREMIOS)} onChange={(e) => setRegra((r) => ({ ...r, premio: premioPadrao(e.target.value) }))} />
        {(p.tipo === 'servico_gratis' || p.tipo === 'servico_extra') && (
          <Selecao rotulo="Qual serviço" vazio={p.tipo === 'servico_gratis' ? 'O mais caro da comanda' : 'O mais barato da comanda'} value={p.servico_id ?? ''} opcoes={nomes.servicos.map((s) => ({ valor: s.id, rotulo: s.nome }))} onChange={(e) => pre({ servico_id: e.target.value })} />
        )}
        {p.tipo === 'desconto_pct' && !p.escala && <Numero rotulo="Porcentagem" valor={p.pct} onValor={(pct) => pre({ pct })} />}
        {p.tipo === 'desconto_pct' && p.escala?.map((e, i) => (
          <Numero key={i} rotulo={`Porcentagem com ${e.servicos} serviços`} valor={e.pct} onValor={(pct) => pre({ escala: p.escala!.map((x, j) => (j === i ? { ...x, pct: pct ?? 0 } : x)) })} />
        ))}
        {p.tipo === 'desconto_valor' && <Numero rotulo="Desconto em reais" valor={p.valor} onValor={(valor) => pre({ valor })} />}
        {(p.tipo === 'desconto_pct' || p.tipo === 'desconto_valor') && (
          <Selecao rotulo="Desconto sobre" value={p.alvo ?? 'comanda'} opcoes={opcoes([['comanda', 'A comanda toda'], ['servico', 'Só serviços'], ['produto', 'Só produtos']])} onChange={(e) => pre({ alvo: e.target.value })} />
        )}
        {p.tipo === 'cashback' && (
          <>
            <Selecao rotulo="Cashback em" value={p.valor !== undefined ? 'valor' : 'pct'} opcoes={opcoes([['pct', 'Porcentagem'], ['valor', 'Valor fixo']])} onChange={(e) => pre(e.target.value === 'pct' ? { valor: undefined, pct: 5 } : { pct: undefined, valor: 5 })} />
            {p.valor !== undefined ? <Numero key="v" rotulo="Reais de volta" valor={p.valor} onValor={(valor) => pre({ valor: valor ?? 0 })} />
              : <Numero key="p" rotulo="Porcentagem de volta" valor={p.pct} onValor={(pct) => pre({ pct: pct ?? 0 })} />}
          </>
        )}
        {p.tipo === 'brinde' && (
          <>
            <Selecao rotulo="Brinde" value={p.categoria ?? 'bebida'} opcoes={opcoes([['bebida', 'Bebida'], ['produto', 'Produto']])} onChange={(e) => pre({ categoria: e.target.value, produto_id: undefined })} />
            <Selecao rotulo="Qual item" vazio="O mais barato da comanda" value={p.produto_id ?? ''} opcoes={nomes.produtos.map((s) => ({ valor: s.id, rotulo: s.nome }))} onChange={(e) => pre({ produto_id: e.target.value })} />
            <Numero rotulo="Quantidade" valor={p.qtd} onValor={(qtd) => pre({ qtd })} />
          </>
        )}
        {g.tipo === 'indicacao' && (
          <Selecao rotulo="Quem ganha" value={p.para ?? 'os_dois'} opcoes={opcoes([['os_dois', 'Os dois'], ['indicador', 'Quem indicou'], ['indicado', 'O indicado']])} onChange={(e) => pre({ para: e.target.value })} />
        )}
        {podeSerNaHora(regra) && (
          <Selecao rotulo="Quando usa" value={quandoVale(regra)} opcoes={opcoes([['na_hora', 'Na mesma comanda'], ['proxima', 'Em uma próxima visita']])} onChange={(e) => pre({ quando: e.target.value })} />
        )}
      </Parte>

      <details className="border-t border-linha pt-1">
        <summary className="min-h-[44px] cursor-pointer py-2 font-placa text-preco font-semibold">Condições (opcional)</summary>
        <div className="flex flex-col gap-3">
          <Varios rotulo="Só com estes serviços na comanda" opcoes={pares(nomes.servicos)} marcados={c.servicos ?? []} onMudar={(servicos) => con({ servicos })} />
          <Varios rotulo="Só com estes barbeiros" opcoes={pares(nomes.barbeiros)} marcados={c.barbeiros ?? []} onMudar={(barbeiros) => con({ barbeiros })} />
          <Varios rotulo="Só nestes dias" opcoes={DIAS.map((d, i): [number, string] => [i, d])} marcados={c.dias_semana ?? []} onMudar={(dias_semana) => con({ dias_semana })} />
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="Das (hora)" value={c.horario?.inicio ?? ''} onChange={(e) => con({ horario: e.target.value || c.horario?.fim ? { inicio: e.target.value, fim: c.horario?.fim ?? '' } : undefined })} />
            <Campo rotulo="Até" value={c.horario?.fim ?? ''} onChange={(e) => con({ horario: e.target.value || c.horario?.inicio ? { inicio: c.horario?.inicio ?? '', fim: e.target.value } : undefined })} />
          </div>
          <Numero rotulo="Valor mínimo da comanda (R$)" valor={c.valor_minimo} onValor={(valor_minimo) => con({ valor_minimo })} />
          <Varios rotulo="Só pagando com" opcoes={FORMAS} marcados={c.formas_pagamento ?? []} onMudar={(formas_pagamento) => con({ formas_pagamento })} />
          <Selecao rotulo="Tipo de cliente" vazio="Todos" value={c.tipo_cliente ?? ''} opcoes={opcoes([['novo', 'Só cliente novo'], ['recorrente', 'Só quem já veio']])} onChange={(e) => con({ tipo_cliente: e.target.value })} />
        </div>
      </details>

      <Parte titulo="Limites">
        <Numero rotulo="Prêmio vale por quantos dias" ajuda="Em branco: não vence." valor={l.validade_dias} onValor={(validade_dias) => lim({ validade_dias })} />
        <div className="grid grid-cols-2 gap-2">
          <Numero rotulo="Vezes por cliente" valor={l.por_cliente} onValor={(por_cliente) => lim({ por_cliente })} />
          <Numero rotulo="Prêmios no total" valor={l.total} onValor={(total) => lim({ total })} />
        </div>
        <div className="grid grid-cols-1 gap-2">
          {(['inicio', 'fim'] as const).map((k) => (
            <label key={k} className="text-apoio font-semibold">
              {k === 'inicio' ? 'Começa em' : 'Termina em'}
              <input type="date" value={l[k] ?? ''} onChange={(e) => lim({ [k]: e.target.value })} className="mt-1 block min-h-[44px] w-full rounded border border-aco bg-branco px-3 text-corpo" />
            </label>
          ))}
        </div>
        <Caixinha rotulo="Pode somar com outras promoções" checked={Boolean(l.acumula)} onChange={(e) => lim({ acumula: e.target.checked })} />
      </Parte>

      <Parte titulo="Simulação">
        {!resultado && <p className="text-aco-forte">Antes de ativar, veja o que esta regra teria feito nos últimos 90 dias.</p>}
        <Botao variante="secundario" largo carregando={acaoSimular.executando} onClick={() => void acaoSimular.executar()}>
          {acaoSimular.executando ? 'Simulando…' : resultado ? 'Simular de novo' : 'Simular'}
        </Botao>
        {resultado && (resultado.situacao !== 'ok' ? (
          <Aviso>Faltam dados: nenhuma comanda fechada com cliente nos últimos {resultado.periodo_dias} dias. Dá para ativar, mas sem previsão.</Aviso>
        ) : (
          <div role="status" className="bg-porcelana p-3">
            <p>Nos últimos {resultado.periodo_dias} dias ({resultado.comandas_analisadas} {resultado.comandas_analisadas === 1 ? 'comanda analisada' : 'comandas analisadas'}):</p>
            <p><strong>{resultado.clientes_que_ganhariam}</strong> {resultado.clientes_que_ganhariam === 1 ? 'cliente teria ganho' : 'clientes teriam ganho'}, num total de <strong>{resultado.premios}</strong> {resultado.premios === 1 ? 'prêmio' : 'prêmios'}.</p>
            <p>Custo estimado: <strong>{formatarDinheiro(Number(resultado.custo_estimado))}</strong>.</p>
            {g.tipo === 'a_cada_n_servicos' && (g.n ?? 0) > 1 && <p>A 1 serviço do prêmio: <strong>{resultado.clientes_a_1_do_premio}</strong>.</p>}
            {Boolean(resultado.exemplos?.length) && (
              <p className="break-words">Exemplos: {resultado.exemplos!.map((e) => `${e.nome} (${e.premios})`).join(', ')}.</p>
            )}
          </div>
        ))}
      </Parte>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao largo disabled={!resultado || !nome.trim()} carregando={acaoSalvar.executando} onClick={() => { acaoSimular.limparErro(); void acaoSalvar.executar(true); }}>
        {acaoSalvar.executando ? 'Salvando…' : 'Ativar promoção'}
      </Botao>
      <Botao variante="secundario" largo disabled={!nome.trim() || acaoSalvar.executando} onClick={() => void acaoSalvar.executar(false)}>Salvar rascunho</Botao>
    </div>
  );
}
