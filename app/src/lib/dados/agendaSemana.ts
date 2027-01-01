import { useEffect } from 'react';
import { assinarAgenda, type AgendaDia } from './agenda';
import { chamar, cliente, fimDoDia, inicioDoDia, useConsulta } from './util';

// Mesmas colunas da agenda do dia, num intervalo de dias (inclusive).
function listarAgendaPeriodo(barbeariaId: string, unidadeId: string, de: string, ate: string, fuso: string): Promise<AgendaDia> {
  return chamar(
    cliente()
      .from('agendamentos')
      .select(
        'id, barbearia_id, unidade_id, barbeiro_id, cliente_id, comanda_id, inicio, fim, status, origem, barbeiro_escolhido, valor_previsto, promo_prevista, premio_id, sinal_pago, motivo_cancelamento, cancelado_em, barbeiro:barbeiros(id, nome, cor), cliente:clientes(id, nome, telefone), itens:agendamento_servicos(id, servico_id, duracao_min, preco, servico:servicos(id, nome))',
      )
      .eq('barbearia_id', barbeariaId)
      .eq('unidade_id', unidadeId)
      .gte('inicio', inicioDoDia(de, fuso))
      .lt('inicio', fimDoDia(ate, fuso))
      .order('inicio'),
  );
}

/** ativo = false não busca (visão do dia aberta). */
export function useAgendaPeriodo(
  barbeariaId: string | null,
  unidadeId: string | null,
  de: string,
  ate: string,
  fuso: string,
  ativo: boolean,
) {
  const consulta = useConsulta<AgendaDia>(
    ativo && barbeariaId && unidadeId ? () => listarAgendaPeriodo(barbeariaId, unidadeId, de, ate, fuso) : null,
    [ativo, barbeariaId, unidadeId, de, ate, fuso],
  );
  const { recarregar } = consulta;
  useEffect(() => {
    if (!ativo || !barbeariaId) return undefined;
    return assinarAgenda(barbeariaId, recarregar);
  }, [ativo, barbeariaId, recarregar]);
  return consulta;
}

// Vendas fechadas no dia, para o resumo de quem vê faturamento (só dono e gerente chamam).
export function useVendasDoDia(barbeariaId: string | null, unidadeId: string | null, dia: string, fuso: string, ativo: boolean) {
  return useConsulta(
    ativo && barbeariaId && unidadeId
      ? () =>
          chamar(
            cliente()
              .from('comandas')
              .select('id, subtotal, desconto, itens:comanda_itens(tipo)')
              .eq('barbearia_id', barbeariaId)
              .eq('unidade_id', unidadeId)
              .eq('status', 'fechada')
              .gte('fechada_em', inicioDoDia(dia, fuso))
              .lt('fechada_em', fimDoDia(dia, fuso)),
          )
      : null,
    [ativo, barbeariaId, unidadeId, dia, fuso],
  );
}
