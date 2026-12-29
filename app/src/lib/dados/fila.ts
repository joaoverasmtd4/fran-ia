import { chamar, chamarOpcional, cliente, executarSemRetorno } from './util';

export async function lerFila(unidadeId: string) {
  const db = cliente();
  const [entradas, previsao, rodizio] = await Promise.all([
    chamar(db.from('fila')
      .select('id, nome, telefone, status, entrou_em, barbeiro_id, barbeiro_preferido_id, servico:servicos(nome)')
      .eq('unidade_id', unidadeId).in('status', ['aguardando', 'chamado']).order('entrou_em')),
    chamar(db.rpc('previsao_fila', { p_unidade: unidadeId })),
    chamar(db.rpc('vez_do_rodizio', { p_unidade: unidadeId })),
  ]);
  return { entradas, previsao, rodizio };
}
export type Fila = Awaited<ReturnType<typeof lerFila>>;

export function entrarNaFila(
  unidadeId: string,
  d: { nome: string; telefone: string; servico: string; barbeiro: string },
  id: string,
) {
  return chamar(cliente().rpc('entrar_na_fila', {
    p_unidade: unidadeId, p_nome: d.nome, p_telefone: d.telefone, p_servico: d.servico,
    p_barbeiro: d.barbeiro || undefined, p_id: id,
  }));
}

// null = ninguém da fila cabe agora.
export async function chamarProximo(unidadeId: string, barbeiroId?: string) {
  const r = await chamarOpcional(cliente().rpc('chamar_proximo', { p_unidade: unidadeId, p_barbeiro: barbeiroId }));
  return r as unknown as { nome: string; barbeiro_id: string } | null;
}

export async function passarVez(unidadeId: string, barbeiroId: string) {
  await executarSemRetorno(cliente().rpc('passar_vez', { p_unidade: unidadeId, p_barbeiro: barbeiroId }));
}

export async function encerrarFila(filaId: string, status: 'atendido' | 'desistiu') {
  await executarSemRetorno(cliente().rpc('encerrar_fila', { p_fila: filaId, p_status: status }));
}
