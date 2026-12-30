import { chamar, cliente, executarSemRetorno } from './util';

export type Detalhe = { valor: number | null; peso: number; piso: number; alvo: number; pontos: number | null; perda_estimada: number | null };
export type Preco = {
  situacao: string; amostra: number; minimo?: number; meu_preco: number | null; preco_do_meio?: number; faixa_min?: number; faixa_max?: number;
  diferenca_pct?: number; coletado_de?: string | null; coletado_ate?: string | null; informados_pelo_dono?: number; cidades?: string[];
  fontes?: string[]; estimativa_mais_5_reais_mes?: number; relacao_pct?: number; cidade?: string; vizinhas?: string[];
  bairro?: { nome: string; amostra: number; preco_do_meio: number }; nivel?: { nome: string; amostra: number; preco_do_meio: number };
};
export type Indicadores = Record<string, unknown> & {
  data: string; comandas: number; faturamento: number; novos: number; preco: Preco;
  nota?: number | string; maior_furo?: string | null; perda_estimada?: number | null; detalhes?: Record<string, Detalhe>;
};
export type Missao = {
  situacao?: string; id: string; semana: string; titulo: string; indicador: string; base: number; meta: number; resultado: number | null; status: string;
};

const rpcIndicadores = async (barbeariaId: string, janela: 7 | 30) =>
  (await chamar(cliente().rpc('calcular_indicadores', { p_barbearia: barbeariaId, p_janela: janela }))) as unknown as Indicadores;

export async function carregarMentor(barbeariaId: string) {
  const db = cliente();
  // 30 dias primeiro: a missão usa a nota que ele grava
  const mes = await rpcIndicadores(barbeariaId, 30);
  const [semana, missao, notas, missoes, referencias, concorrentes] = await Promise.all([
    rpcIndicadores(barbeariaId, 7),
    chamar(db.rpc('missao_semana', { p_barbearia: barbeariaId })),
    chamar(db.from('mentor_notas').select('data, nota').eq('barbearia_id', barbeariaId).not('nota', 'is', null).order('data', { ascending: false }).limit(8)),
    chamar(db.from('mentor_missoes').select('id, semana, titulo, indicador, base, meta, resultado, status').eq('barbearia_id', barbeariaId).neq('status', 'aberta').order('semana', { ascending: false }).limit(4)),
    chamar(db.from('mentor_referencias').select('id, indicador, local, valor, faixa_min, faixa_max, fonte, url, coletado_em, forca, observacao').not('conferido_em', 'is', null).order('indicador')),
    chamar(db.from('concorrentes').select('id, nome, precos').eq('barbearia_id', barbeariaId).order('nome')),
  ]);
  return { mes, semana, missao: missao as unknown as Missao, notas, missoes: missoes as unknown as Missao[], referencias, concorrentes };
}
export type DadosMentor = Awaited<ReturnType<typeof carregarMentor>>;

// Repetir o mesmo nome atualiza, não duplica.
export function gravarConcorrente(barbeariaId: string, nome: string, precos: Record<string, number>) {
  return executarSemRetorno(cliente().from('concorrentes').upsert({ barbearia_id: barbeariaId, nome: nome.trim(), precos }, { onConflict: 'barbearia_id,nome' }));
}
export function apagarConcorrente(id: string) {
  return executarSemRetorno(cliente().from('concorrentes').delete().eq('id', id));
}
