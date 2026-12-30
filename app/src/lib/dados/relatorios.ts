import { chamar, cliente } from './util';

// Relatórios, cota-parte, recibo, "Meu dia" e ranking (migração 0060). A conta é toda do banco.
export type Quebra = { nome: string; qtd: number; vendas: number; coberto: number };
export type Relatorio = {
  resultado: { faturamento: number; vendas: number; clube_pacotes_vales_taxas: number; aluguel_cadeiras: number; comissoes: number };
  vendas: number; coberto: number; atendimentos: number; gorjetas_nas_comandas: number;
  por_barbeiro: (Quebra & { atendimentos: number; comissao: number; gorjetas: number })[];
  por_servico: Quebra[];
  por_produto: Quebra[];
  outros_itens: Quebra[];
  por_forma: { forma: string; qtd: number; valor: number; taxa: number }[];
  por_hora: { hora: number; atendimentos: number; vendas: number }[];
  por_dia_semana: { dia: number; atendimentos: number; vendas: number }[];
};

export type LinhaCota = {
  nome: string; modelo: string; servicos: number; coberto: number; profissional: number;
  salao: number | null; produtos: number; comissao_produtos: number;
};
export type CotaParte = {
  inicio: string; fim: string; linhas: LinhaCota[];
  total: { servicos: number; coberto: number; profissional: number; salao: number };
};

export type Recibo = {
  id: string; barbearia: string; barbeiro: string; fuso: string; inicio: string; fim: string; pago_em: string;
  comissao: number; gorjetas: number; salario: number; aluguel: number; vales: number; liquido: number;
  itens: { data: string; tipo: string; descricao: string | null; valor: number }[];
  lista_vales: { data: string; valor: number; motivo: string | null }[];
};

export type MetaDoDia = {
  id: string; tipo: string; servico: string | null; alvo: number; atual: number; falta: number;
  atingida: boolean; premio: number; inicio: string; fim: string;
};
export type MeuDia = {
  dia: string; hoje: string; nome: string;
  agenda: { id: string; inicio: string; fim: string; status: string; cliente: string | null; comanda_id: string | null; servicos: string | null }[];
  comandas: { id: string; numero: number; status: string; cliente: string | null; itens: string | null; valor: number; minha: boolean }[];
  comissao_dia: number; gorjetas_dia: number; comissao_mes: number; gorjetas_mes: number; a_receber: number;
  metas: MetaDoDia[];
};

export type Ranking = {
  ligado: boolean; inicio: string; fim: string;
  linhas: { posicao: number; nome: string; voce: boolean; vendas: number | null; atendimentos: number | null }[];
};

export async function relatorioVendas(barbearia: string, inicio: string, fim: string): Promise<Relatorio> {
  return (await chamar(cliente().rpc('relatorio_vendas', { p_barbearia: barbearia, p_inicio: inicio, p_fim: fim }))) as unknown as Relatorio;
}

export async function cotaParte(barbearia: string, inicio: string, fim: string): Promise<CotaParte> {
  return (await chamar(cliente().rpc('cota_parte', { p_barbearia: barbearia, p_inicio: inicio, p_fim: fim }))) as unknown as CotaParte;
}

export async function reciboAcerto(id: string): Promise<Recibo> {
  return (await chamar(cliente().rpc('recibo_acerto', { p_fechamento: id }))) as unknown as Recibo;
}

export async function meuDia(barbearia: string, dia?: string): Promise<MeuDia> {
  return (await chamar(cliente().rpc('meu_dia', { p_barbearia: barbearia, p_dia: dia }))) as unknown as MeuDia;
}

export async function rankingEquipe(barbearia: string): Promise<Ranking> {
  return (await chamar(cliente().rpc('ranking_equipe', { p_barbearia: barbearia }))) as unknown as Ranking;
}

export function ligarRanking(barbearia: string, ligado: boolean) {
  return chamar(cliente().rpc('ligar_ranking', { p_barbearia: barbearia, p_ligado: ligado }));
}
