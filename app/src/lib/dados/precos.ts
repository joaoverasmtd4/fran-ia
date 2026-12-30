import type { Preco } from './mentor';
import { chamar, chamarOpcional, cliente, ErroDados, executarSemRetorno } from './util';

export type Coleta = {
  id: string; status: 'rodando' | 'concluida' | 'falhou'; etapa: 'cidade' | 'servicos' | 'vizinhas' | 'calculando';
  paginas: number; encontradas: number; vizinhas: string[]; mensagem: string | null;
  iniciada_em: string; concluida_em: string | null; vencida: boolean;
};

export const SERVICOS_PADRAO: Record<string, string> = {
  corte: 'corte', barba: 'barba', corte_barba: 'corte e barba', sobrancelha: 'sobrancelha', pezinho: 'pezinho', pigmentacao: 'pigmentação',
};

export async function compararPreco(barbeariaId: string, servico: string) {
  return (await chamar(cliente().rpc('comparar_preco', { p_barbearia: barbeariaId, p_servico: servico }))) as unknown as Preco;
}

// null: o nome não é de um serviço comparável (infantil, produto...).
export function tipoDoServico(nome: string) {
  return chamarOpcional(cliente().rpc('servico_padrao', { p_nome: nome }));
}

export async function carregarPesquisa(barbeariaId: string) {
  const db = cliente();
  const [casa, coleta, ...outros] = await Promise.all([
    chamar(db.from('barbearias').select('cidade, uf').eq('id', barbeariaId).single()),
    chamarOpcional(db.rpc('coleta_preco', { p_barbearia: barbeariaId })),
    ...Object.keys(SERVICOS_PADRAO).filter((s) => s !== 'corte').map(async (s) => ({ servico: s, preco: await compararPreco(barbeariaId, s) })),
  ]);
  return {
    cidade: casa.cidade, uf: casa.uf, coleta: coleta as unknown as Coleta | null,
    outros: (outros as { servico: string; preco: Preco }[]).filter((o) => o.preco.situacao === 'ok'),
  };
}

export const lerColeta = async (barbeariaId: string) =>
  (await chamarOpcional(cliente().rpc('coleta_preco', { p_barbearia: barbeariaId }))) as unknown as Coleta | null;

export function gravarCidade(barbeariaId: string, cidade: string, uf: string) {
  return executarSemRetorno(cliente().from('barbearias').update({ cidade: cidade.trim(), uf }).eq('id', barbeariaId));
}

export async function pesquisarPrecos(barbeariaId: string): Promise<void> {
  const { error } = await cliente().functions.invoke('precos-regiao', { body: { barbearia_id: barbeariaId } });
  if (!error) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new ErroDados('Sem internet. Tente de novo.');
  const resposta = (error as { context?: unknown }).context;
  let texto = '';
  if (resposta instanceof Response) {
    try {
      texto = String(((await resposta.json()) as { erro?: unknown }).erro ?? '');
    } catch {
      // corpo vazio ou não é JSON
    }
  }
  throw new ErroDados(texto || 'A pesquisa de preços ainda não está disponível neste sistema. Cadastre os preços que você conhece.');
}
