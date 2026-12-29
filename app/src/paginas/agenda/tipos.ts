import type { AgendaDia } from '../../lib/dados/agenda';
import type { useBarbeiros } from '../../lib/dados/equipe';
import type { useExcecoesServico, useServicos } from '../../lib/dados/servicos';

export type Agendamento = AgendaDia[number];
export type Barbeiro = NonNullable<ReturnType<typeof useBarbeiros>['dados']>[number];
export type Servico = NonNullable<ReturnType<typeof useServicos>['dados']>[number];
export type Excecao = NonNullable<ReturnType<typeof useExcecoesServico>['dados']>[number];

export type Preset = { barbeiroId: string; inicio: number; dia: string } | null;

export type Contexto = {
  barbeariaId: string;
  unidadeId: string;
  fuso: string;
  hoje: string;
  /** Preenchido quando o papel é barbeiro: só o dele. */
  soBarbeiro: string | null;
  barbeiros: Barbeiro[];
  servicos: Servico[];
  excecoes: Excecao[];
};
