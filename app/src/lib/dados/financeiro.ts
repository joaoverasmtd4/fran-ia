import { chamar, chamarOpcional, cliente, executarSemRetorno } from './util';

// Dinheiro em reais, como o banco devolve. A conta é toda do banco.
export type Resultado = {
  inicio: string; fim: string; faturamento: number; vendas: number;
  clube_pacotes_vales_taxas: number; aluguel_cadeiras: number; comissoes: number; salarios: number;
  custo_produtos: number; despesas: number; taxas: number; lucro: number; margem_pct: number | null;
};
export type Relatorio = Resultado & { anterior: Resultado };

export type ItemAcerto = { tipo: string; descricao: string | null; valor: number; data: string; pago?: boolean };

export type Previa = {
  comissao: number; premios: number; gorjetas: number; vales: number; salario: number; aluguel: number;
  liquido: number; quantidade: number; itens: ItemAcerto[];
};

export type Fechamento = {
  id: string; barbeiro_id: string; inicio: string; fim: string; comissao: number; gorjetas: number;
  vales: number; salario: number; aluguel: number; liquido: number; pago_em: string;
};

export type Vale = {
  id: string; barbeiro_id: string; valor: number; data: string; motivo: string | null;
  status: string; fechamento_id: string | null;
};

export type Extrato = {
  comissao: number; gorjetas: number; a_receber: number; itens: ItemAcerto[];
  vales: (Omit<Vale, 'barbeiro_id' | 'fechamento_id'> & { descontado: boolean })[];
  fechamentos: Fechamento[];
};

export const CATEGORIAS = [
  ['aluguel', 'Aluguel'], ['energia', 'Energia'], ['agua', 'Água'], ['internet', 'Internet'],
  ['produtos', 'Produtos'], ['marketing', 'Marketing'], ['taxas', 'Taxas'], ['impostos', 'Impostos'],
  ['outros', 'Outros'],
] as const;

export async function relatorio(barbearia: string, inicio: string, fim: string): Promise<Relatorio> {
  return (await chamar(cliente().rpc('relatorio_dono', { p_barbearia: barbearia, p_inicio: inicio, p_fim: fim }))) as unknown as Relatorio;
}

// ---------- despesas ----------

export function listarDespesas(barbearia: string, inicio: string, fim: string) {
  return chamar(
    cliente()
      .from('despesas')
      .select('id, categoria, descricao, valor, data, recorrente, origem_id, pago_em, cancelada_em')
      .eq('barbearia_id', barbearia)
      .is('cancelada_em', null)
      .gte('data', inicio)
      .lte('data', fim)
      .order('data')
      .order('criado_em'),
  );
}

export function lancarDespesa(
  barbearia: string,
  d: { id: string; categoria: string; valor: number; data: string; descricao: string; recorrente: boolean },
) {
  return chamar(
    cliente().rpc('lancar_despesa', {
      p_barbearia: barbearia, p_categoria: d.categoria, p_valor: d.valor, p_data: d.data,
      p_descricao: d.descricao.trim() || undefined, p_recorrente: d.recorrente, p_id: d.id,
    }),
  );
}

export function pagarDespesa(id: string) {
  return executarSemRetorno(cliente().rpc('pagar_despesa', { p_despesa: id }));
}

export function cancelarDespesa(id: string, encerrar: boolean) {
  return executarSemRetorno(cliente().rpc('cancelar_despesa', { p_despesa: id, p_encerrar: encerrar }));
}

// ---------- comissão e vales ----------

export async function previaComissao(barbeiro: string, inicio: string, fim: string): Promise<Previa> {
  return (await chamar(cliente().rpc('previa_comissao', { p_barbeiro: barbeiro, p_inicio: inicio, p_fim: fim }))) as unknown as Previa;
}

export function fecharComissao(barbeiro: string, inicio: string, fim: string, id: string) {
  return chamar(cliente().rpc('fechar_comissao', { p_barbeiro: barbeiro, p_inicio: inicio, p_fim: fim, p_id: id }));
}

export function listarFechamentos(barbearia: string): Promise<Fechamento[]> {
  return chamar(
    cliente()
      .from('fechamentos_comissao')
      .select('id, barbeiro_id, inicio, fim, comissao, gorjetas, vales, salario, aluguel, liquido, pago_em')
      .eq('barbearia_id', barbearia)
      .order('pago_em', { ascending: false })
      .limit(30),
  );
}

// Vales ainda não descontados (pedidos e aprovados).
export function listarValesAbertos(barbearia: string): Promise<Vale[]> {
  return chamar(
    cliente()
      .from('vales')
      .select('id, barbeiro_id, valor, data, motivo, status, fechamento_id')
      .eq('barbearia_id', barbearia)
      .is('fechamento_id', null)
      .neq('status', 'recusado')
      .order('data'),
  );
}

export function lancarVale(barbeiro: string, v: { id: string; valor: number; motivo: string; data?: string }) {
  return chamar(
    cliente().rpc('lancar_vale', {
      p_barbeiro: barbeiro, p_valor: v.valor, p_motivo: v.motivo.trim() || undefined, p_data: v.data, p_id: v.id,
    }),
  );
}

export function responderVale(vale: string, aprovar: boolean) {
  return executarSemRetorno(cliente().rpc('responder_vale', { p_vale: vale, p_aprovar: aprovar }));
}

export async function extratoBarbeiro(barbearia: string, inicio: string, fim: string): Promise<Extrato> {
  return (await chamar(cliente().rpc('extrato_barbeiro', { p_barbearia: barbearia, p_inicio: inicio, p_fim: fim }))) as unknown as Extrato;
}

// ---------- metas ----------

export function progressoMetas(barbearia: string) {
  return chamar(cliente().rpc('progresso_metas', { p_barbearia: barbearia }));
}

export function listarMetas(barbearia: string) {
  return chamar(
    cliente()
      .from('metas')
      .select('id, escopo, barbeiro_id, tipo, servico_id, alvo, inicio, fim, premio')
      .eq('barbearia_id', barbearia)
      .order('fim', { ascending: false })
      .limit(50),
  );
}

export type NovaMeta = {
  id: string; barbeiro_id: string | null; tipo: string; servico_id: string | null;
  alvo: number; inicio: string; fim: string; premio: number;
};

// O id vem da tela: repetir a mesma tentativa não cria outra meta.
export async function criarMeta(barbearia: string, meta: NovaMeta): Promise<void> {
  await chamarOpcional(
    cliente()
      .from('metas')
      .upsert(
        { ...meta, barbearia_id: barbearia, escopo: meta.barbeiro_id ? 'barbeiro' : 'barbearia' },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
  );
}
