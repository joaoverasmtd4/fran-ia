import { useCallback } from 'react';
import type { Database } from '../banco.types';
import { ErroDados, Consulta, cliente, chamar, executarSemRetorno, useAcao, useConsulta } from './util';

type NovoServico = Database['public']['Tables']['servicos']['Insert'];

export type CategoriaTipo = 'simples' | 'combo';

export type DadosServico = {
  nome: string;
  categoria?: string | null;
  tipo?: CategoriaTipo;
  preco: number; // numeric(12,2), em reais
  duracao_min: number; // múltiplo de 5
  comissao_pct?: number | null;
  conta_no_ciclo?: boolean;
  ordem?: number;
};

// servico_barbeiro: comissao_pct é protegida, nunca entra no select.
const COLUNAS_EXCECAO =
  'id, barbearia_id, servico_id, barbeiro_id, preco, duracao_min, faz, criado_em' as const;

export type DadosExcecao = {
  faz: boolean;
  preco?: number | null;
  duracao_min?: number | null;
  comissao_pct?: number | null;
};

export function listarServicos(barbeariaId: string, incluirInativos = true) {
  const db = cliente();
  let consulta = db
    .from('servicos')
    .select('id, barbearia_id, nome, categoria, tipo, preco, duracao_min, comissao_pct, conta_no_ciclo, ordem, ativo, criado_em')
    .eq('barbearia_id', barbeariaId)
    .order('ordem')
    .order('nome');
  if (!incluirInativos) consulta = consulta.eq('ativo', true);
  return chamar(consulta);
}

export async function criarServico(barbeariaId: string, dados: DadosServico): Promise<string> {
  const db = cliente();
  const linha: NovoServico = {
    barbearia_id: barbeariaId,
    nome: dados.nome.trim(),
    categoria: dados.categoria ?? null,
    tipo: dados.tipo ?? 'simples',
    preco: dados.preco,
    duracao_min: dados.duracao_min,
    comissao_pct: dados.comissao_pct ?? null,
    conta_no_ciclo: dados.conta_no_ciclo ?? true,
    ordem: dados.ordem ?? 0,
  };
  const dadosRetornados = await chamar(db.from('servicos').insert(linha).select('id'));
  const criado = dadosRetornados[0];
  if (!criado) throw new ErroDados('Não foi possível criar o serviço. Tente de novo.');
  return criado.id;
}

export function editarServico(servicoId: string, campos: Partial<DadosServico>): Promise<void> {
  const db = cliente();
  const { nome, ...resto } = campos;
  const atualizacao = nome === undefined ? resto : { ...resto, nome: nome.trim() };
  return executarSemRetorno(db.from('servicos').update(atualizacao).eq('id', servicoId));
}

export function definirServicoAtivo(servicoId: string, ativo: boolean): Promise<void> {
  return executarSemRetorno(cliente().from('servicos').update({ ativo }).eq('id', servicoId));
}

export function listarExcecoesServico(barbeariaId: string, servicoId?: string) {
  let consulta = cliente()
    .from('servico_barbeiro')
    .select(COLUNAS_EXCECAO)
    .eq('barbearia_id', barbeariaId);
  if (servicoId) consulta = consulta.eq('servico_id', servicoId);
  return chamar(consulta);
}

// Exceção por barbeiro (preço, duração, faz ou não). Uma por serviço e barbeiro.
export async function definirExcecao(
  barbeariaId: string,
  servicoId: string,
  barbeiroId: string,
  dados: DadosExcecao,
): Promise<void> {
  const db = cliente();
  await chamar(
    db
      .from('servico_barbeiro')
      .upsert(
        {
          barbearia_id: barbeariaId,
          servico_id: servicoId,
          barbeiro_id: barbeiroId,
          faz: dados.faz,
          preco: dados.preco ?? null,
          duracao_min: dados.duracao_min ?? null,
          comissao_pct: dados.comissao_pct ?? null,
        },
        { onConflict: 'servico_id,barbeiro_id' },
      )
      .select(COLUNAS_EXCECAO),
  );
}

export function removerExcecao(excecaoId: string): Promise<void> {
  return executarSemRetorno(cliente().from('servico_barbeiro').delete().eq('id', excecaoId));
}

export function useServicos(barbeariaId: string | null, incluirInativos = true): Consulta<Awaited<ReturnType<typeof listarServicos>>> {
  return useConsulta(
    barbeariaId ? () => listarServicos(barbeariaId, incluirInativos) : null,
    [barbeariaId, incluirInativos],
  );
}

export function useExcecoesServico(barbeariaId: string | null, servicoId?: string) {
  return useConsulta(
    barbeariaId ? () => listarExcecoesServico(barbeariaId, servicoId) : null,
    [barbeariaId, servicoId],
  );
}

export function useCriarServico(barbeariaId: string | null) {
  const acao = useCallback(
    (dados: DadosServico) => {
      if (!barbeariaId) throw new ErroDados('Escolha a barbearia.');
      return criarServico(barbeariaId, dados);
    },
    [barbeariaId],
  );
  return useAcao(acao);
}

export function useAtivarServico() {
  return useAcao((servicoId: string, ativo: boolean) => definirServicoAtivo(servicoId, ativo));
}
