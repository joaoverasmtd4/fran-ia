import type { BarbeariaPublica, HorarioMarcado } from '../../lib/dados/publico';
import { formatarHora } from '../../lib/dados/util';

export function diaPorExtenso(iso: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fuso }).format(new Date(iso));
}

export const quando = (iso: string, fuso: string) => `${diaPorExtenso(iso, fuso)}, às ${formatarHora(iso, fuso)}`;

const data = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapar = (t: string) => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

type NoCalendario = Pick<HorarioMarcado, 'inicio' | 'fim' | 'servicos' | 'barbeiro' | 'endereco'>;

export function arquivoIcs(casa: BarbeariaPublica, h: NoCalendario, link: string): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fran IA//Agendamento//PT-BR', 'BEGIN:VEVENT',
    `UID:${data(h.inicio)}-${casa.slug}@fran-ia`,
    `DTSTAMP:${data(new Date().toISOString())}`,
    `DTSTART:${data(h.inicio)}`,
    `DTEND:${data(h.fim)}`,
    `SUMMARY:${escapar(`${h.servicos.join(' + ')} na ${casa.nome}`)}`,
    ...(h.endereco ? [`LOCATION:${escapar(h.endereco)}`] : []),
    `DESCRIPTION:${escapar(`Com ${h.barbeiro}. Ver ou cancelar: ${link}`)}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export function baixar(nome: string, conteudo: string, tipo: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
