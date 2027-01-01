import { chamar, chamarOpcional, cliente, executarSemRetorno } from './util';
import { listarServicos } from './servicos';
import { listarProdutos } from './produtos';
import { listarBarbeiros } from './equipe';
import type { Json } from '../banco.types';
import type { Regra } from '../../paginas/promocoes/regra';

export type Situacao = 'rascunho' | 'ativa' | 'pausada' | 'encerrada';
export type Promocao = { id: string; nome: string; regra: Regra; status: Situacao };
export type Resumo = {
  promocao_id: string;
  participantes: number;
  premios_dados: number;
  premios_usados: number;
  premios_a_usar: number;
  desconto_dado: number;
  cashback_gerado: number;
  faturamento: number;
};
export type Modelo = { id: string; numero: number; nome: string; descricao: string; regra: Regra; disponivel: boolean; motivo_indisponivel: string | null; categoria: string; pede: string[]; destino: string | null };
export type Simulacao = {
  situacao: string;
  periodo_dias: number;
  comandas_analisadas: number;
  clientes_que_ganhariam?: number;
  premios?: number;
  custo_estimado?: number;
  clientes_a_1_do_premio?: number;
  exemplos?: { cliente_id: string; nome: string; premios: number }[];
};

export type Opcao = { id: string; nome: string };
export type Nomes = { servicos: Opcao[]; produtos: Opcao[]; barbeiros: Opcao[] };

export async function carregarPromocoes(barbeariaId: string) {
  const db = cliente();
  const [promocoes, resumo, modelos, servicos, produtos, barbeiros] = await Promise.all([
    chamar(db.from('promocoes').select('id, nome, regra, status, criado_em').eq('barbearia_id', barbeariaId).order('criado_em', { ascending: false })),
    chamar(db.rpc('promocoes_resumo', { p_barbearia: barbeariaId })),
    chamar(db.from('promocao_modelos').select('id, numero, nome, descricao, regra, disponivel, motivo_indisponivel, categoria, pede, destino').order('numero')),
    listarServicos(barbeariaId, false),
    listarProdutos(barbeariaId, false),
    listarBarbeiros(barbeariaId, false),
  ]);
  const nomes: Nomes = { servicos, produtos, barbeiros };
  return {
    promocoes: promocoes as unknown as Promocao[],
    resumo: resumo as unknown as Resumo[],
    modelos: modelos as unknown as Modelo[],
    nomes,
  };
}

export async function carregarDetalhe(promocaoId: string) {
  const db = cliente();
  const [progresso, premios, cashback] = await Promise.all([
    chamar(db.from('promocao_progresso').select('contador, cliente:clientes(id, nome)').eq('promocao_id', promocaoId).gt('contador', 0).order('contador', { ascending: false }).limit(20)),
    chamar(db.from('promocao_premios').select('id, status, valor, tipo, expira_em, na_hora, cliente:clientes(nome)').eq('promocao_id', promocaoId).neq('status', 'cancelado').order('criado_em', { ascending: false }).limit(20)),
    chamar(db.from('cashback_movimentos').select('id, valor, restante, expira_em, cliente:clientes(nome)').eq('promocao_id', promocaoId).eq('tipo', 'ganho').eq('cancelado', false).order('criado_em', { ascending: false }).limit(20)),
  ]);
  return { progresso, premios, cashback };
}

const json = (r: Regra) => r as unknown as Json;

export async function simular(barbeariaId: string, regra: Regra): Promise<Simulacao> {
  return (await chamar(cliente().rpc('simular_promocao', { p_barbearia: barbeariaId, p_regra: json(regra) }))) as unknown as Simulacao;
}

// Cria o rascunho (ou reaproveita o mesmo id) e grava o que está no formulário.
export async function salvarRascunho(barbeariaId: string, id: string, nome: string, regra: Regra, jaExiste: boolean): Promise<void> {
  const db = cliente();
  if (!jaExiste) await chamar(db.rpc('criar_promocao', { p_barbearia: barbeariaId, p_nome: nome, p_regra: json(regra), p_id: id }));
  await executarSemRetorno(db.rpc('editar_promocao', { p_promocao: id, p_nome: nome, p_regra: json(regra) }));
}

export async function mudarSituacao(id: string, para: 'ativar' | 'pausar' | 'encerrar'): Promise<void> {
  await chamarOpcional(cliente().rpc(`${para}_promocao`, { p_promocao: id }));
}

// ---------- na comanda ----------

export type AvaliacaoComanda = {
  premios_disponiveis: { premio_id: string; promocao_id: string; nome: string; tipo: string; valor: number; expira_em: string | null }[];
  promocoes: { promocao_id: string; nome: string; tipo: string; quando: string; valor_estimado: number; acumula: boolean; formas_pagamento: string[] | null; aplicada: boolean; melhor: boolean }[];
  progresso: { promocao_id: string; nome: string; contador: number; meta: number; falta: number }[];
  saldo_cashback: number;
};

export async function avaliarComanda(comandaId: string) {
  const db = cliente();
  // a melhor promoção entra sozinha; só refaz a conta quando itens ou cliente mudaram
  const mudouTotal = await chamar(db.rpc('promo_automatica', { p_comanda: comandaId }));
  const [avaliacao, usados] = await Promise.all([
    chamar(db.rpc('avaliar_promocoes_comanda', { p_comanda: comandaId })),
    chamar(db.from('promocao_premios').select('id, promocao_id, na_hora, aplicacao').eq('comanda_uso_id', comandaId).eq('status', 'usado')),
  ]);
  const ids = usados.map((u) => u.promocao_id);
  const nomes = ids.length ? await chamar(db.from('promocoes').select('id, nome, regra').in('id', ids)) : [];
  return {
    ...(avaliacao as unknown as AvaliacaoComanda),
    mudouTotal,
    // desconto aplicado que não soma: o banco não dá cashback que também não soma
    temDescontoExclusivo: nomes.some((n) => !(n.regra as unknown as Regra).limite?.acumula),
    // prêmios ganhos antes e já colocados nesta comanda (o desconto na hora já vem em "promocoes")
    premiosUsados: usados.filter((u) => !u.na_hora).map((u) => ({
      id: u.id,
      promocao_id: u.promocao_id,
      nome: nomes.find((n) => n.id === u.promocao_id)?.nome ?? 'Prêmio',
      valor: ((u.aplicacao ?? []) as { valor: number }[]).reduce((s, a) => s + Number(a.valor), 0),
    })),
  };
}

export async function aplicarPromocao(comandaId: string, promocaoId: string): Promise<void> {
  await chamar(cliente().rpc('aplicar_promocao', { p_comanda: comandaId, p_promocao: promocaoId }));
}
export async function usarPremio(comandaId: string, premioId: string): Promise<void> {
  await chamar(cliente().rpc('usar_premio', { p_comanda: comandaId, p_premio: premioId }));
}
export async function retirarPromocao(comandaId: string, promocaoId: string): Promise<void> {
  await executarSemRetorno(cliente().rpc('retirar_promocao', { p_comanda: comandaId, p_promocao: promocaoId }));
}
