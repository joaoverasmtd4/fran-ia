import { formatarHora, localParaIso } from '../../lib/dados/util';
import { mascararTelefone } from '../../componentes/kit';

export function ymdDeData(data: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;
}

export function dataDeYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const extenso = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
export const diaPorExtenso = (ymd: string) => extenso.format(dataDeYmd(ymd));

// Telefone do banco (55DDD...) para mostrar.
export const mostrarTelefone = (telefone: string | null | undefined) =>
  telefone ? mascararTelefone(telefone) : '';

export function duracaoTexto(min: number): string {
  if (min < 60) return `${min} min`;
  const resto = min % 60;
  return resto ? `${Math.floor(min / 60)}h${String(resto).padStart(2, '0')}` : `${Math.floor(min / 60)}h`;
}

export type Vago = { barbeiroId: string; inicio: number; fim: number };

type Faixa = [number, number];

type Jornada = {
  barbeiro_id: string;
  dia_semana: number;
  inicio: string;
  fim: string;
  pausa_inicio: string | null;
  pausa_fim: string | null;
};

export function faixaDaJornada(j: Jornada, dia: string, fuso: string): Faixa {
  const ms = (hora: string) => Date.parse(localParaIso(dia, hora.slice(0, 5), fuso));
  return [ms(j.inicio), ms(j.fim)];
}

// Espaços sem horário na jornada de um barbeiro, descontando pausa, bloqueios e agendamentos.
export function vagosDoBarbeiro(
  jornada: Jornada,
  ocupados: Faixa[],
  dia: string,
  fuso: string,
  apartirDe: number,
  minimoMin: number,
): Vago[] {
  let [inicio, fim] = faixaDaJornada(jornada, dia, fuso);
  const passo = 15 * 60_000;
  inicio = Math.max(inicio, Math.ceil(apartirDe / passo) * passo);
  const cortes = [...ocupados];
  if (jornada.pausa_inicio && jornada.pausa_fim) {
    cortes.push(faixaDaJornada({ ...jornada, inicio: jornada.pausa_inicio, fim: jornada.pausa_fim }, dia, fuso));
  }
  cortes.sort((a, b) => a[0] - b[0]);
  const livres: Vago[] = [];
  let cursor = inicio;
  for (const [de, ate] of [...cortes, [fim, fim] as Faixa]) {
    const limite = Math.min(de, fim);
    if (limite - cursor >= minimoMin * 60_000) livres.push({ barbeiroId: jornada.barbeiro_id, inicio: cursor, fim: limite });
    cursor = Math.max(cursor, ate);
  }
  return livres;
}

export const hora = (ms: number | string, fuso: string) => formatarHora(ms, fuso);
