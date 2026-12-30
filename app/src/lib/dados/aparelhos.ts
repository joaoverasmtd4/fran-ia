// TV e totem. O dono cria e revoga logado; os aparelhos falam só com a função "aparelho".
import { pedirPublico } from './publico';
import { chamar, cliente, executarSemRetorno } from './util';

export type TipoAparelho = 'tv' | 'totem';

export function listarAparelhos(unidadeId: string) {
  // nunca select('*'): o resumo do token não é liberado
  return chamar(cliente().from('totens')
    .select('id, nome, tipo, criado_em, ultimo_acesso')
    .eq('unidade_id', unidadeId).is('revogado_em', null).order('criado_em'));
}

/** token só vem na primeira vez; o banco guarda o resumo. */
export async function criarAparelho(unidadeId: string, nome: string, tipo: TipoAparelho, id: string) {
  const r = await chamar(cliente().rpc('criar_aparelho', { p_unidade: unidadeId, p_nome: nome, p_tipo: tipo, p_id: id }));
  return r as unknown as { id: string; token: string | null };
}

export async function revogarAparelho(id: string) {
  await executarSemRetorno(cliente().rpc('revogar_totem', { p_totem: id }));
}

export type PainelTv = {
  barbearia: string;
  chamados: { nome: string; barbeiro: string }[];
  fila: { nome: string; espera_min: number | null }[];
};
export type DadosTotem = {
  barbearia: string;
  servicos: { id: string; nome: string; preco: number; duracao_min: number }[];
  barbeiros: { id: string; nome: string }[];
};

export const pedirAparelho = <T,>(corpo: Record<string, unknown>) => pedirPublico<T>(corpo, 'aparelho');
