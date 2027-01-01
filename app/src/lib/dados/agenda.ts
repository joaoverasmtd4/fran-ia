import { useEffect } from 'react';
import { SO_ETAPA_1 } from '../etapas';
import { gerarUuid } from '../ids';
import type { Previsao } from '../precoPromo';
import { supabase } from '../supabase';
import {
  FUSO_PADRAO,
  ErroDados,
  chamar,
  cliente,
  executarSemRetorno,
  limitesDoDia,
  useAcao,
  useConsulta,
  ymdValido,
} from './util';

export type OrigemAgendamento =
  | 'painel' | 'ia' | 'link' | 'totem' | 'fila' | 'tapa_furo' | 'retorno' | 'recorrente';

export type StatusAgendamento =
  | 'agendado' | 'confirmado' | 'em_atendimento' | 'concluido' | 'cancelado' | 'faltou';

const COLUNAS_ETAPA_1 =
  'id, barbearia_id, unidade_id, barbeiro_id, cliente_id, comanda_id, inicio, fim, status, origem, barbeiro_escolhido, valor_previsto, promo_prevista, premio_id, sinal_pago, motivo_cancelamento, cancelado_em, barbeiro:barbeiros(id, nome, cor), cliente:clientes(id, nome, telefone), itens:agendamento_servicos(id, servico_id, duracao_min, preco, servico:servicos(id, nome))';
// A chegada (totem e fila) só existe no banco depois da Etapa 1.
const COLUNAS_AGENDA = (SO_ETAPA_1 ? COLUNAS_ETAPA_1 : `${COLUNAS_ETAPA_1}, chegou_em`) as typeof COLUNAS_ETAPA_1;
export const chegadaDe = (a: object) => (a as { chegou_em?: string | null }).chegou_em ?? null;

// Agenda do dia com cliente, barbeiro e serviços. Colunas protegidas de barbeiros não entram.
export function listarAgendaDoDia(
  barbeariaId: string,
  unidadeId: string | null,
  dia: string,
  fuso: string = FUSO_PADRAO,
) {
  if (!ymdValido(dia)) throw new ErroDados('Data inválida.');
  const { inicio, fim } = limitesDoDia(dia, fuso);
  let consulta = cliente()
    .from('agendamentos')
    .select(
      COLUNAS_AGENDA,
    )
    .eq('barbearia_id', barbeariaId)
    .gte('inicio', inicio)
    .lt('inicio', fim);
  if (unidadeId) consulta = consulta.eq('unidade_id', unidadeId);
  return chamar(consulta.order('inicio'));
}

export type AgendaDia = Awaited<ReturnType<typeof listarAgendaDoDia>>;

// Horários livres de um barbeiro para os serviços escolhidos, no dia (yyyy-mm-dd).
export function listarHorariosLivres(params: {
  unidadeId: string;
  barbeiroId: string;
  servicoIds: string[];
  dia: string;
}) {
  if (!ymdValido(params.dia)) throw new ErroDados('Data inválida.');
  return chamar(
    cliente().rpc('horarios_livres', {
      p_unidade: params.unidadeId,
      p_barbeiro: params.barbeiroId,
      p_servicos: params.servicoIds,
      p_dia: params.dia,
    }),
  );
}

export type NovoAgendamento = {
  unidadeId: string;
  clienteId: string;
  servicoIds: string[];
  barbeiroId: string;
  inicio: string; // ISO UTC (ver localParaIso)
  barbeiroEscolhido?: boolean;
  origem?: OrigemAgendamento;
};

// criar_agendamento não aceita p_id: sem chave de repetição no banco.
export async function criarAgendamento(dados: NovoAgendamento): Promise<string> {
  return chamar(
    cliente().rpc('criar_agendamento', {
      p_unidade: dados.unidadeId,
      p_cliente: dados.clienteId,
      p_servicos: dados.servicoIds,
      p_barbeiro: dados.barbeiroId,
      p_inicio: dados.inicio,
      p_barbeiro_escolhido: dados.barbeiroEscolhido,
      p_origem: dados.origem,
    }),
  );
}

// Quanto o horário vai custar, com a promoção que a comanda vai aplicar.
export async function preverPreco(d: {
  barbeariaId: string; unidadeId: string; clienteId: string | null; barbeiroId: string | null; servicoIds: string[]; inicio: string;
  premioId?: string | null;
}): Promise<Previsao> {
  return (await chamar(
    cliente().rpc('prever_preco', {
      p_barbearia: d.barbeariaId,
      p_unidade: d.unidadeId,
      p_cliente: d.clienteId,
      p_barbeiro: d.barbeiroId,
      p_servicos: d.servicoIds,
      p_inicio: d.inicio,
      p_premio: d.premioId ?? null,
    }),
  )) as unknown as Previsao;
}

// Separa (ou devolve, com null) um prêmio do cliente para este horário.
export async function usarPremioNoHorario(agendamentoId: string, premioId: string | null): Promise<void> {
  await executarSemRetorno(cliente().rpc('agendamento_usar_premio', { p_agendamento: agendamentoId, p_premio: premioId }));
}

export function remarcarAgendamento(agendamentoId: string, inicio: string, barbeiroId?: string | null): Promise<string> {
  return chamar(
    cliente().rpc('remarcar_agendamento', {
      p_agendamento: agendamentoId,
      p_inicio: inicio,
      p_barbeiro: barbeiroId ?? undefined,
    }),
  );
}

export function confirmarAgendamento(agendamentoId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('confirmar_agendamento', { p_agendamento: agendamentoId }));
}

export function cancelarAgendamento(agendamentoId: string, motivo?: string | null): Promise<void> {
  return executarSemRetorno(
    cliente().rpc('cancelar_agendamento', { p_agendamento: agendamentoId, p_motivo: motivo ?? undefined }),
  );
}

export function marcarFalta(agendamentoId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('marcar_falta', { p_agendamento: agendamentoId }));
}

// Devolve o id da comanda aberta para o atendimento.
export function iniciarAtendimento(agendamentoId: string): Promise<string> {
  return chamar(cliente().rpc('iniciar_atendimento', { p_agendamento: agendamentoId }));
}

export function concluirAtendimento(agendamentoId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('concluir_atendimento', { p_agendamento: agendamentoId }));
}

// Assina mudanças em agendamentos da barbearia. Devolve a função que desinscreve.
export function assinarAgenda(barbeariaId: string, aoMudar: () => void): () => void {
  const db = supabase;
  if (!db) return () => undefined;
  const canal = db
    .channel(`agenda-${barbeariaId}-${gerarUuid()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'agendamentos', filter: `barbearia_id=eq.${barbeariaId}` },
      () => aoMudar(),
    )
    .subscribe();
  return () => {
    void db.removeChannel(canal);
  };
}

// ---------- hooks ----------

export function useAgendaDoDia(
  barbeariaId: string | null,
  unidadeId: string | null,
  dia: string,
  opcoes: { fuso?: string; tempoReal?: boolean } = {},
) {
  const fuso = opcoes.fuso ?? FUSO_PADRAO;
  const tempoReal = opcoes.tempoReal === true;
  const consulta = useConsulta<AgendaDia>(
    barbeariaId && ymdValido(dia) ? () => listarAgendaDoDia(barbeariaId, unidadeId, dia, fuso) : null,
    [barbeariaId, unidadeId, dia, fuso],
  );
  const { recarregar } = consulta;

  useEffect(() => {
    if (!tempoReal || !barbeariaId) return undefined;
    return assinarAgenda(barbeariaId, recarregar);
  }, [tempoReal, barbeariaId, recarregar]);

  return consulta;
}

export function useHorariosLivres(params: {
  unidadeId: string | null;
  barbeiroId: string | null;
  servicoIds: string[];
  dia: string;
}) {
  const { unidadeId, barbeiroId, servicoIds, dia } = params;
  const chave = servicoIds.join(',');
  return useConsulta(
    unidadeId && barbeiroId && servicoIds.length > 0 && ymdValido(dia)
      ? () => listarHorariosLivres({ unidadeId, barbeiroId, servicoIds, dia })
      : null,
    [unidadeId, barbeiroId, chave, dia],
  );
}

export function useAcoesAgenda() {
  const criar = useAcao((dados: NovoAgendamento) => criarAgendamento(dados));
  const remarcar = useAcao((id: string, inicio: string, barbeiroId?: string | null) =>
    remarcarAgendamento(id, inicio, barbeiroId));
  const confirmar = useAcao((id: string) => confirmarAgendamento(id));
  const cancelar = useAcao((id: string, motivo?: string | null) => cancelarAgendamento(id, motivo));
  const falta = useAcao((id: string) => marcarFalta(id));
  const iniciar = useAcao((id: string) => iniciarAtendimento(id));
  const concluir = useAcao((id: string) => concluirAtendimento(id));
  return { criar, remarcar, confirmar, cancelar, falta, iniciar, concluir };
}
