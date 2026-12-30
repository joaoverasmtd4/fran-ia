import { SO_ETAPA_1 } from '../etapas';
import { gerarUuid } from '../ids';
import type { FormaPagamento } from './comandas';
import {
  ErroDados,
  chamar,
  chamarOpcional,
  cliente,
  centavosParaReais,
  somarCentavos,
  useAcao,
  useConsulta,
  paraCentavos,
} from './util';

export type TipoMovimento = 'sangria' | 'suprimento';

export type TotaisCaixa = {
  formas: Record<FormaPagamento, number>; // centavos
  suprimentosCentavos: number;
  sangriasCentavos: number;
  // Prévia igual à do banco: valor inicial + dinheiro + suprimentos - sangrias.
};

// Resumo que o banco grava ao fechar o caixa (valores em reais, como o banco devolve).
export type ResumoFechamento = {
  formas: Record<FormaPagamento, number>;
  valor_inicial: number;
  suprimentos: number;
  sangrias: number;
  dinheiro_esperado: number;
  valor_contado: number;
  diferenca: number;
};

const COLUNAS_CAIXA =
  'id, barbearia_id, unidade_id, aberto_por, valor_inicial, criado_em, fechado_em, valor_contado, diferenca, resumo' as const;

// Caixa aberto da unidade, ou null. Só dono, gerente e recepção leem caixas (RLS).
export function buscarCaixaAberto(unidadeId: string) {
  return chamarOpcional(
    cliente()
      .from('caixas')
      .select(COLUNAS_CAIXA)
      .eq('unidade_id', unidadeId)
      .is('fechado_em', null)
      .maybeSingle(),
  );
}

export function listarUltimosCaixas(unidadeId: string, limite = 10) {
  return chamar(
    cliente()
      .from('caixas')
      .select(COLUNAS_CAIXA)
      .eq('unidade_id', unidadeId)
      .order('criado_em', { ascending: false })
      .limit(limite),
  );
}

// Totais por forma de pagamento e movimentos do caixa aberto, em centavos.
export async function totaisDoCaixa(caixaId: string): Promise<TotaisCaixa> {
  const db = cliente();
  const [pagamentos, movimentos] = await Promise.all([
    chamar(
      db
        .from('pagamentos')
        .select('forma, valor, comandas!inner(caixa_id)')
        .eq('comandas.caixa_id', caixaId),
    ),
    chamar(db.from('caixa_movimentos').select('tipo, valor').eq('caixa_id', caixaId)),
  ]);
  const formas: Record<FormaPagamento, number> = { dinheiro: 0, pix: 0, credito: 0, debito: 0 };
  for (const p of pagamentos) {
    const forma = p.forma as FormaPagamento;
    if (forma in formas) formas[forma] = somarCentavos(formas[forma], paraCentavos(p.valor));
  }
  // pacote, plano e vale vendidos no balcão entram no mesmo caixa
  const vendas = SO_ETAPA_1
    ? []
    : await chamar(db.from('cobrancas').select('forma_balcao, valor').eq('caixa_id', caixaId).not('pago_em', 'is', null));
  for (const c of vendas) {
    const forma = c.forma_balcao as FormaPagamento;
    if (forma in formas) formas[forma] = somarCentavos(formas[forma], paraCentavos(c.valor));
  }
  const suprimentosCentavos = somarCentavos(
    0,
    ...movimentos.filter((m) => m.tipo === 'suprimento').map((m) => paraCentavos(m.valor)),
  );
  const sangriasCentavos = somarCentavos(
    0,
    ...movimentos.filter((m) => m.tipo === 'sangria').map((m) => paraCentavos(m.valor)),
  );
  return {
    formas,
    suprimentosCentavos,
    sangriasCentavos,
  };
}

export function abrirCaixa(unidadeId: string, valorInicialCentavos: number) {
  if (valorInicialCentavos < 0) throw new ErroDados('Valor inicial inválido.');
  return chamar(
    cliente().rpc('abrir_caixa', {
      p_unidade: unidadeId,
      p_valor_inicial: centavosParaReais(valorInicialCentavos),
    }),
  );
}

// p_id vem de gerarUuid() uma vez por tentativa; repetir a mesma tentativa reenvia o mesmo id.
export function movimentarCaixa(
  caixaId: string,
  movimento: { tipo: TipoMovimento; valorCentavos: number; motivo?: string | null },
  idTentativa: string = gerarUuid(),
) {
  if (movimento.valorCentavos <= 0) throw new ErroDados('Informe um valor maior que zero.');
  return chamar(
    cliente().rpc('movimento_caixa', {
      p_caixa: caixaId,
      p_tipo: movimento.tipo,
      p_valor: centavosParaReais(movimento.valorCentavos),
      p_motivo: movimento.motivo ?? undefined,
      p_id: idTentativa,
    }),
  );
}

// Devolve o resumo gravado pelo banco. O banco devolve jsonb; o formato é o de ResumoFechamento.
export async function fecharCaixa(caixaId: string, valorContadoCentavos: number): Promise<ResumoFechamento> {
  if (valorContadoCentavos < 0) throw new ErroDados('Informe o dinheiro contado.');
  const resumo = await chamar(
    cliente().rpc('fechar_caixa', {
      p_caixa: caixaId,
      p_valor_contado: centavosParaReais(valorContadoCentavos),
    }),
  );
  return resumo as unknown as ResumoFechamento;
}

// ---------- hooks ----------

export function useCaixaAberto(unidadeId: string | null) {
  return useConsulta(unidadeId ? () => buscarCaixaAberto(unidadeId) : null, [unidadeId]);
}

export function useTotaisCaixa(caixaId: string | null) {
  return useConsulta(caixaId ? () => totaisDoCaixa(caixaId) : null, [caixaId]);
}

export function useUltimosCaixas(unidadeId: string | null) {
  return useConsulta(unidadeId ? () => listarUltimosCaixas(unidadeId) : null, [unidadeId]);
}

export function useAcoesCaixa() {
  return {
    abrir: useAcao((unidadeId: string, valorInicialCentavos: number) => abrirCaixa(unidadeId, valorInicialCentavos)),
    movimentar: useAcao((caixaId: string, movimento: Parameters<typeof movimentarCaixa>[1], tentativa?: string) =>
      movimentarCaixa(caixaId, movimento, tentativa)),
    fechar: useAcao((caixaId: string, valorContadoCentavos: number) => fecharCaixa(caixaId, valorContadoCentavos)),
  };
}
