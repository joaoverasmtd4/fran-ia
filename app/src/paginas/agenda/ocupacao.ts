import { diaDaSemana } from '../../lib/dados/util';
import { faixaDaJornada, vagosDoBarbeiro, type Vago } from './tempo';
import type { Agendamento } from './tipos';

export type Jornada = Parameters<typeof faixaDaJornada>[0];
export type Bloqueio = { barbeiro_id: string; unidade_id: string | null; inicio: string; fim: string };

type Faixa = [number, number];

export const ocupaHorario = (a: Agendamento) => a.status !== 'cancelado' && a.status !== 'faltou';

function subtrair(faixas: Faixa[], [de, ate]: Faixa): Faixa[] {
  return faixas.flatMap(([i, f]) => {
    if (ate <= i || de >= f) return [[i, f] as Faixa];
    const restos: Faixa[] = [];
    if (de > i) restos.push([i, de]);
    if (ate < f) restos.push([ate, f]);
    return restos;
  });
}

type Entrada = {
  dia: string;
  fuso: string;
  unidadeId: string;
  barbeiroIds: string[];
  jornadas: Jornada[];
  bloqueios: Bloqueio[];
  agendamentos: Agendamento[];
};

/** Minutos ocupados sobre os minutos de jornada (sem pausa e folga). null = ninguém trabalha no dia. */
export function ocupacaoDoDia({ dia, fuso, unidadeId, barbeiroIds, jornadas, bloqueios, agendamentos }: Entrada): number | null {
  let disponivel = 0;
  let ocupado = 0;
  for (const j of jornadas) {
    if (j.dia_semana !== diaDaSemana(dia) || !barbeiroIds.includes(j.barbeiro_id)) continue;
    let livres: Faixa[] = [faixaDaJornada(j, dia, fuso)];
    if (j.pausa_inicio && j.pausa_fim) {
      livres = subtrair(livres, faixaDaJornada({ ...j, inicio: j.pausa_inicio, fim: j.pausa_fim }, dia, fuso));
    }
    for (const q of bloqueios) {
      if (q.barbeiro_id !== j.barbeiro_id || (q.unidade_id && q.unidade_id !== unidadeId)) continue;
      livres = subtrair(livres, [Date.parse(q.inicio), Date.parse(q.fim)]);
    }
    const horarios = agendamentos.filter((a) => a.barbeiro_id === j.barbeiro_id && ocupaHorario(a));
    for (const [i, f] of livres) {
      disponivel += f - i;
      for (const a of horarios) ocupado += Math.max(0, Math.min(f, Date.parse(a.fim)) - Math.max(i, Date.parse(a.inicio)));
    }
  }
  return disponivel > 0 ? Math.round((ocupado / disponivel) * 100) : null;
}

/** Espaços livres do dia; dia passado não tem. */
export function vagasDoDia(
  { dia, fuso, unidadeId, barbeiroIds, jornadas, bloqueios, agendamentos }: Entrada,
  hoje: string,
  agora: number,
  minimoMin: number,
): Vago[] {
  if (dia < hoje || !Number.isFinite(minimoMin)) return [];
  return jornadas
    .filter((j) => j.dia_semana === diaDaSemana(dia) && barbeiroIds.includes(j.barbeiro_id))
    .flatMap((j) => {
      const ocupados: Faixa[] = [
        ...agendamentos.filter((a) => a.barbeiro_id === j.barbeiro_id && ocupaHorario(a)),
        ...bloqueios.filter((q) => q.barbeiro_id === j.barbeiro_id && (!q.unidade_id || q.unidade_id === unidadeId)),
      ].map((x) => [Date.parse(x.inicio), Date.parse(x.fim)]);
      return vagosDoBarbeiro(j, ocupados, dia, fuso, dia === hoje ? agora : 0, minimoMin);
    })
    .sort((a, b) => a.inicio - b.inicio);
}
