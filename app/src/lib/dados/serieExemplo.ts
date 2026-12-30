// Funções da migração 0064: só usar quando !SO_ETAPA_1.
import { chamar, chamarOpcional, cliente, executarSemRetorno, useConsulta } from './util';

export type ResultadoSerie = {
  serie_id: string;
  criados: { id: string; inicio: string }[];
  falhas: { inicio: string; motivo: string }[];
};

export type NovaSerie = {
  id: string;
  unidadeId: string;
  clienteId: string | null;
  servicoIds: string[];
  barbeiroId: string | null;
  inicio: string;
  semanas: number;
  vezes: number;
};

export async function criarSerie(s: NovaSerie): Promise<ResultadoSerie> {
  return (await chamar(
    cliente().rpc('criar_serie_agendamentos', {
      p_id: s.id,
      p_unidade: s.unidadeId,
      // o banco aceita cliente e barbeiro vazios
      p_cliente: s.clienteId as string,
      p_servicos: s.servicoIds,
      p_barbeiro: s.barbeiroId as string,
      p_inicio: s.inicio,
      p_semanas: s.semanas,
      p_vezes: s.vezes,
    }),
  )) as unknown as ResultadoSerie;
}

export async function cancelarSerie(agendamentoId: string, motivo: string | null) {
  return (await chamar(
    cliente().rpc('cancelar_serie', { p_agendamento: agendamentoId, p_motivo: motivo ?? undefined }),
  )) as unknown as { cancelados: number; mantidos: number };
}

/** A série do horário, ou null quando ele não se repete. */
export function useSerieDoHorario(agendamentoId: string | null) {
  return useConsulta(
    agendamentoId
      ? async () => {
          const linha = await chamar(
            cliente().from('agendamentos').select('serie_id').eq('id', agendamentoId).single(),
          );
          if (!linha.serie_id) return { serie: null };
          // barbeiro que não criou a série não lê a frequência: vem null
          const serie = await chamarOpcional(
            cliente().from('agendamento_series').select('a_cada_semanas').eq('id', linha.serie_id).maybeSingle(),
          );
          return { serie: { id: linha.serie_id, semanas: serie?.a_cada_semanas ?? null } };
        }
      : null,
    [agendamentoId],
  );
}

// ---------- barbearia de exemplo ----------

export function useEhExemplo(barbeariaId: string | null) {
  return useConsulta(
    barbeariaId
      ? async () => {
          const linha = await chamar(cliente().from('barbearias').select('exemplo').eq('id', barbeariaId).single());
          return linha.exemplo;
        }
      : null,
    [barbeariaId],
  );
}

export function criarExemplo(): Promise<string> {
  return chamar(cliente().rpc('criar_barbearia_exemplo'));
}

export function apagarExemplo(barbeariaId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('apagar_barbearia_exemplo', { p_barbearia: barbeariaId }));
}
