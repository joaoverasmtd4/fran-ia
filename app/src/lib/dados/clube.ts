import { chamar, chamarOpcional, cliente, executarSemRetorno, paraCentavos, ErroDados } from './util';
import type { TablesInsert } from '../banco.types';

export type FormaBalcao = 'dinheiro' | 'pix' | 'credito' | 'debito';
export const FORMAS_BALCAO: [FormaBalcao, string][] = [
  ['dinheiro', 'Dinheiro'], ['pix', 'Pix'], ['credito', 'Crédito'], ['debito', 'Débito'],
];

export type Beneficios = {
  servicos: string[];
  limite?: number | null;
  periodo?: 'semana' | 'mes';
  dias?: number[];
  inicio?: string;
  fim?: string;
};
export type Repasse = { modelo: 'fixo'; valor: number } | { modelo: 'pote'; pct: number };

export async function catalogoClube(barbeariaId: string) {
  const db = cliente();
  const [planos, pacotes] = await Promise.all([
    chamar(db.from('planos_clube').select('id, nome, preco, periodicidade, beneficios, repasse_barbeiro, ativo').eq('barbearia_id', barbeariaId).order('nome')),
    chamar(db.from('pacotes').select('id, nome, servicos, qtd, preco, validade_dias, ativo').eq('barbearia_id', barbeariaId).order('nome')),
  ]);
  return { planos, pacotes };
}
export type Catalogo = Awaited<ReturnType<typeof catalogoClube>>;
export type Plano = Catalogo['planos'][number];
export type Pacote = Catalogo['pacotes'][number];

export async function movimentoClube(barbeariaId: string) {
  const db = cliente();
  const [assinaturas, saldos, vales] = await Promise.all([
    chamar(db.from('assinaturas_clube').select('id, status, valido_ate, cliente:clientes(nome), plano:planos_clube(nome, preco)')
      .eq('barbearia_id', barbeariaId).order('criado_em', { ascending: false }).limit(200)),
    chamar(db.from('pacotes_cliente').select('id, saldo, expira_em, cliente:clientes(nome), pacote:pacotes(nome, qtd)')
      .eq('barbearia_id', barbeariaId).order('criado_em', { ascending: false }).limit(200)),
    chamar(db.from('vales_presente').select('id, codigo, valor, saldo, presenteado, comprador, status, expira_em')
      .eq('barbearia_id', barbeariaId).order('criado_em', { ascending: false }).limit(200)),
  ]);
  return { assinaturas, saldos, vales };
}
export type Movimento = Awaited<ReturnType<typeof movimentoClube>>;

export async function salvarPlano(linha: TablesInsert<'planos_clube'>) {
  await executarSemRetorno(cliente().from('planos_clube').upsert(linha, { onConflict: 'id' }));
}
export async function salvarPacote(linha: TablesInsert<'pacotes'>) {
  await executarSemRetorno(cliente().from('pacotes').upsert(linha, { onConflict: 'id' }));
}

export function buscarPolitica(barbeariaId: string) {
  return chamarOpcional(cliente().from('politicas')
    .select('exigir_sinal_quando, sinal_pct, sinal_valor, taxa_falta, antecedencia_cancelamento_h, sinal_no_prazo, picos, isentos')
    .eq('barbearia_id', barbeariaId).maybeSingle());
}
export async function salvarPolitica(linha: TablesInsert<'politicas'>) {
  await executarSemRetorno(cliente().from('politicas').upsert(linha, { onConflict: 'barbearia_id' }));
}

export async function alterarAssinatura(id: string, status: 'pausada' | 'ativa' | 'cancelada') {
  await executarSemRetorno(cliente().rpc('alterar_assinatura', { p_assinatura: id, p_status: status }));
}

// ---------- venda no balcão ----------

export type Venda =
  | { tipo: 'pacote'; itemId: string; clienteId: string }
  | { tipo: 'plano'; itemId: string; clienteId: string }
  | { tipo: 'mensalidade'; assinaturaId: string }
  | { tipo: 'vale'; valorCentavos: number; comprador: string; presenteado: string }
  | { tipo: 'vale-pendente'; valeId: string };

// Cria (ou reaproveita) a cobrança. Repetir com o mesmo idTentativa não cria outra.
export async function criarCobrancaDaVenda(barbeariaId: string, venda: Venda, idTentativa: string) {
  const db = cliente();
  let cobrancaId: string;
  let codigo: string | null = null;
  if (venda.tipo === 'vale') {
    const r = (await chamar(db.rpc('criar_vale_presente', {
      p_barbearia: barbeariaId, p_valor: venda.valorCentavos / 100, p_comprador: venda.comprador || undefined,
      p_presenteado: venda.presenteado || undefined, p_id: idTentativa,
    }))) as unknown as { cobranca_id: string; codigo: string };
    cobrancaId = r.cobranca_id;
    codigo = r.codigo;
  } else if (venda.tipo === 'vale-pendente') {
    const c = await chamar(db.from('cobrancas').select('id').eq('vale_id', venda.valeId).eq('tipo', 'vale_presente').limit(1));
    if (!c[0]) throw new ErroDados('Não achei a cobrança deste vale.');
    cobrancaId = c[0].id;
  } else {
    let tipo = 'pacote';
    let ref: string;
    let clienteId: string | undefined;
    if (venda.tipo === 'pacote') {
      ref = venda.itemId;
      clienteId = venda.clienteId;
    } else {
      tipo = 'assinatura';
      ref = venda.tipo === 'mensalidade' ? venda.assinaturaId
        : await chamar(db.rpc('criar_assinatura', { p_cliente: venda.clienteId, p_plano: venda.itemId }));
    }
    cobrancaId = await chamar(db.rpc('criar_cobranca', {
      p_barbearia: barbeariaId, p_tipo: tipo, p_ref: ref, p_cliente: clienteId, p_id: idTentativa,
    }));
  }
  const cob = await chamar(db.from('cobrancas').select('id, valor').eq('id', cobrancaId).single());
  return { cobrancaId, codigo, valorCentavos: paraCentavos(cob.valor) };
}

export async function receberNoBalcao(cobrancaId: string, forma: FormaBalcao, valorCentavos: number, unidadeId: string) {
  await chamar(cliente().rpc('receber_no_balcao', {
    p_cobranca: cobrancaId, p_forma: forma, p_valor: valorCentavos / 100, p_unidade: unidadeId,
  }));
}

export const dataBr = (ymd: string | null) => (ymd ? ymd.split('-').reverse().join('/') : '');
