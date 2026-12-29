import { gerarUuid } from '../ids';
import type { Database } from '../banco.types';
import {
  FUSO_PADRAO,
  ErroDados,
  centavosParaReais,
  chamar,
  chamarOpcional,
  cliente,
  executarSemRetorno,
  limitesDoDia,
  paraCentavos,
  somarCentavos,
  useAcao,
  useConsulta,
  ymdValido,
} from './util';

export type FormaPagamento = 'dinheiro' | 'pix' | 'credito' | 'debito';
export type TipoItem = 'servico' | 'produto' | 'bebida';

export type PagamentoCentavos = { forma: FormaPagamento; valor: number };

// Colunas de comanda_itens liberadas: comissão nunca entra no select.
const COLUNAS_ITEM =
  'id, barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd, preco_unit, desconto, total, promocao_id, criado_em' as const;

const COLUNAS_COMANDA_LISTA =
  'id, barbearia_id, unidade_id, numero, status, cliente_id, barbeiro_id, agendamento_id, caixa_id, subtotal, desconto, desconto_pct, gorjeta, total, criado_em, fechada_em, cliente:clientes(id, nome), barbeiro:barbeiros(id, nome)' as const;

export function listarComandasAbertas(barbeariaId: string, unidadeId?: string | null) {
  let consulta = cliente()
    .from('comandas')
    .select(COLUNAS_COMANDA_LISTA)
    .eq('barbearia_id', barbeariaId)
    .eq('status', 'aberta');
  if (unidadeId) consulta = consulta.eq('unidade_id', unidadeId);
  return chamar(consulta.order('criado_em'));
}

// Comandas criadas no dia (no fuso da barbearia), de qualquer status.
export function listarComandasDoDia(
  barbeariaId: string,
  dia: string,
  opcoes: { unidadeId?: string | null; fuso?: string } = {},
) {
  if (!ymdValido(dia)) throw new ErroDados('Data inválida.');
  const { inicio, fim } = limitesDoDia(dia, opcoes.fuso ?? FUSO_PADRAO);
  let consulta = cliente()
    .from('comandas')
    .select(COLUNAS_COMANDA_LISTA)
    .eq('barbearia_id', barbeariaId)
    .gte('criado_em', inicio)
    .lt('criado_em', fim);
  if (opcoes.unidadeId) consulta = consulta.eq('unidade_id', opcoes.unidadeId);
  return chamar(consulta.order('criado_em'));
}

// Comanda com itens e pagamentos.
export async function buscarComanda(comandaId: string) {
  const db = cliente();
  const [comanda, itens, pagamentos] = await Promise.all([
    chamarOpcional(
      db.from('comandas').select(COLUNAS_COMANDA_LISTA).eq('id', comandaId).maybeSingle(),
    ),
    chamar(db.from('comanda_itens').select(COLUNAS_ITEM).eq('comanda_id', comandaId).order('criado_em')),
    chamar(
      db
        .from('pagamentos')
        .select('id, barbearia_id, unidade_id, comanda_id, forma, valor, taxa, criado_em')
        .eq('comanda_id', comandaId)
        .order('criado_em'),
    ),
  ]);
  if (!comanda) throw new ErroDados('Comanda não encontrada.');
  return { comanda, itens, pagamentos };
}

export type DetalheComanda = Awaited<ReturnType<typeof buscarComanda>>;

// Quanto falta pagar, em centavos. Total da comanda menos o que já foi lançado.
export function faltaPagarCentavos(totalCentavos: number, pagamentos: { valor: number }[]): number {
  const pago = somarCentavos(0, ...pagamentos.map((p) => paraCentavos(p.valor)));
  return Math.max(0, totalCentavos - pago);
}

export function abrirComanda(dados: { unidadeId: string; clienteId?: string | null; barbeiroId?: string | null }) {
  return chamar(
    cliente().rpc('abrir_comanda', {
      p_unidade: dados.unidadeId,
      p_cliente: dados.clienteId ?? undefined,
      p_barbeiro: dados.barbeiroId ?? undefined,
    }),
  );
}

// p_id vem de gerarUuid() uma vez por tentativa; repetir a mesma tentativa reenvia o mesmo id.
export function adicionarItem(
  comandaId: string,
  item: { tipo: TipoItem; refId: string; qtd?: number; barbeiroId?: string | null; descontoCentavos?: number },
  idTentativa: string = gerarUuid(),
) {
  return chamar(
    cliente().rpc('adicionar_item', {
      p_comanda: comandaId,
      p_tipo: item.tipo,
      p_ref: item.refId,
      p_qtd: item.qtd ?? 1,
      p_barbeiro: item.barbeiroId ?? undefined,
      p_desconto: item.descontoCentavos !== undefined ? centavosParaReais(item.descontoCentavos) : undefined,
      p_id: idTentativa,
    }),
  );
}

export function removerItem(itemId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('remover_item', { p_item: itemId }));
}

export function ajustarComanda(
  comandaId: string,
  ajuste: { descontoCentavos?: number; descontoPct?: number; gorjetaCentavos?: number },
): Promise<void> {
  return executarSemRetorno(
    cliente().rpc('ajustar_comanda', {
      p_comanda: comandaId,
      p_desconto: ajuste.descontoCentavos !== undefined ? centavosParaReais(ajuste.descontoCentavos) : undefined,
      p_desconto_pct: ajuste.descontoPct,
      p_gorjeta: ajuste.gorjetaCentavos !== undefined ? centavosParaReais(ajuste.gorjetaCentavos) : undefined,
    }),
  );
}

export function cancelarComanda(comandaId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('cancelar_comanda', { p_comanda: comandaId }));
}

// Pagamentos em centavos; o banco confere se a soma bate com o total.
export async function fecharComanda(comandaId: string, pagamentos: PagamentoCentavos[]) {
  if (pagamentos.length === 0) throw new ErroDados('Informe a forma de pagamento.');
  return chamar(
    cliente().rpc('fechar_comanda', {
      p_comanda_id: comandaId,
      p_pagamentos: pagamentos.map((p) => ({ forma: p.forma, valor: centavosParaReais(p.valor) })),
    }),
  );
}

export function reabrirComanda(comandaId: string, motivo?: string | null) {
  return chamar(
    cliente().rpc('reabrir_comanda', { p_comanda_id: comandaId, p_motivo: motivo ?? undefined }),
  );
}

// ---------- hooks ----------

export function useComandasAbertas(barbeariaId: string | null, unidadeId?: string | null) {
  return useConsulta(
    barbeariaId ? () => listarComandasAbertas(barbeariaId, unidadeId) : null,
    [barbeariaId, unidadeId],
  );
}

export function useComandasDoDia(barbeariaId: string | null, dia: string, unidadeId?: string | null, fuso?: string) {
  return useConsulta(
    barbeariaId && ymdValido(dia) ? () => listarComandasDoDia(barbeariaId, dia, { unidadeId, fuso }) : null,
    [barbeariaId, dia, unidadeId, fuso],
  );
}

export function useDetalheComanda(comandaId: string | null) {
  return useConsulta(comandaId ? () => buscarComanda(comandaId) : null, [comandaId]);
}

export function useAcoesComanda() {
  return {
    abrir: useAcao((d: Parameters<typeof abrirComanda>[0]) => abrirComanda(d)),
    adicionarItem: useAcao((id: string, item: Parameters<typeof adicionarItem>[1], tentativa?: string) =>
      adicionarItem(id, item, tentativa)),
    removerItem: useAcao((itemId: string) => removerItem(itemId)),
    ajustar: useAcao((id: string, ajuste: Parameters<typeof ajustarComanda>[1]) => ajustarComanda(id, ajuste)),
    cancelar: useAcao((id: string) => cancelarComanda(id)),
    fechar: useAcao((id: string, pagamentos: PagamentoCentavos[]) => fecharComanda(id, pagamentos)),
    reabrir: useAcao((id: string, motivo?: string | null) => reabrirComanda(id, motivo)),
  };
}

export type ItemComanda = Database['public']['Tables']['comanda_itens']['Row'];
