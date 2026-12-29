import type { DiaJornada, listarJornada } from '../../lib/dados/equipe';

export type Dia = {
  trabalha: boolean;
  inicio: string;
  fim: string;
  pausa: boolean;
  pausaInicio: string;
  pausaFim: string;
};

export const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
// Na tela a semana começa na segunda; o índice continua 0 = domingo.
export const ORDEM = [1, 2, 3, 4, 5, 6, 0];

type Linha = Awaited<ReturnType<typeof listarJornada>>[number];

const hora = (t: string | null) => (t ?? '').slice(0, 5);

// Sem nada gravado: sugestão de segunda a sábado, 9h às 19h (não salva).
export function montarSemana(linhas: Linha[]): Dia[] {
  return NOMES_DIA.map((_, n) => {
    const l = linhas.find((x) => x.dia_semana === n);
    return {
      trabalha: linhas.length === 0 ? n !== 0 : Boolean(l),
      inicio: hora(l?.inicio ?? '09:00'),
      fim: hora(l?.fim ?? '19:00'),
      pausa: Boolean(l?.pausa_inicio),
      pausaInicio: hora(l?.pausa_inicio ?? null),
      pausaFim: hora(l?.pausa_fim ?? null),
    };
  });
}

export function erroDoDia(d: Dia): string | null {
  if (!d.trabalha) return null;
  if (!d.inicio || !d.fim) return 'Preencha o início e o fim.';
  if (d.fim <= d.inicio) return 'O fim precisa ser depois do início.';
  if (!d.pausa) return null;
  if (!d.pausaInicio || !d.pausaFim) return 'Preencha a pausa ou tire a pausa.';
  if (d.pausaFim <= d.pausaInicio) return 'A pausa precisa terminar depois de começar.';
  if (d.pausaInicio < d.inicio || d.pausaFim > d.fim) return 'A pausa precisa ficar dentro do horário de trabalho.';
  return null;
}

export function paraJornada(semana: Dia[]): DiaJornada[] {
  return semana.flatMap((d, n) =>
    d.trabalha
      ? [{ dia_semana: n, inicio: d.inicio, fim: d.fim, pausa_inicio: d.pausa ? d.pausaInicio : null, pausa_fim: d.pausa ? d.pausaFim : null }]
      : [],
  );
}
