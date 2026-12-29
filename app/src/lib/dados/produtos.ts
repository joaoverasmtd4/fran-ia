import { ErroDados, chamar, cliente, executarSemRetorno, useAcao, useConsulta } from './util';

export type CategoriaProduto = 'cosmetico' | 'bebida' | 'outro';

export type DadosProduto = {
  nome: string;
  categoria?: CategoriaProduto;
  preco: number; // reais, numeric(12,2)
  custo?: number | null;
  estoque_atual?: number;
  estoque_minimo?: number;
  comissao_pct?: number | null;
  ativo?: boolean;
};

export function listarProdutos(barbeariaId: string, incluirInativos = true) {
  let consulta = cliente()
    .from('produtos')
    .select('id, barbearia_id, nome, categoria, preco, custo, estoque_atual, estoque_minimo, comissao_pct, ativo, criado_em')
    .eq('barbearia_id', barbeariaId)
    .order('nome');
  if (!incluirInativos) consulta = consulta.eq('ativo', true);
  return chamar(consulta);
}

export async function criarProduto(barbeariaId: string, dados: DadosProduto): Promise<string> {
  const criados = await chamar(
    cliente()
      .from('produtos')
      .insert({
        barbearia_id: barbeariaId,
        nome: dados.nome.trim(),
        categoria: dados.categoria ?? 'outro',
        preco: dados.preco,
        custo: dados.custo ?? null,
        estoque_atual: dados.estoque_atual ?? 0,
        estoque_minimo: dados.estoque_minimo ?? 0,
        comissao_pct: dados.comissao_pct ?? null,
        ativo: dados.ativo ?? true,
      })
      .select('id'),
  );
  const criado = criados[0];
  if (!criado) throw new ErroDados('Não foi possível cadastrar o produto. Tente de novo.');
  return criado.id;
}

export function editarProduto(produtoId: string, campos: Partial<DadosProduto>): Promise<void> {
  const { nome, ...resto } = campos;
  const atualizacao = nome === undefined ? resto : { ...resto, nome: nome.trim() };
  return executarSemRetorno(cliente().from('produtos').update(atualizacao).eq('id', produtoId));
}

export function definirProdutoAtivo(produtoId: string, ativo: boolean): Promise<void> {
  return executarSemRetorno(cliente().from('produtos').update({ ativo }).eq('id', produtoId));
}

export function useProdutos(barbeariaId: string | null, incluirInativos = true) {
  return useConsulta(
    barbeariaId ? () => listarProdutos(barbeariaId, incluirInativos) : null,
    [barbeariaId, incluirInativos],
  );
}

export function useAtivarProduto() {
  return useAcao((produtoId: string, ativo: boolean) => definirProdutoAtivo(produtoId, ativo));
}
