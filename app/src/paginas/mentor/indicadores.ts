import { formatarDinheiro } from '../../componentes/kit';
import type { Detalhe, Indicadores } from '../../lib/dados/mentor';

export const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
export const dec = (n: number, casas = 2) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
export const dataBr = (ymd: string) => ymd.slice(0, 10).split('-').reverse().join('/');

type Info = { nome: string; unidade: 'pct' | 'reais' | 'vezes' | 'un'; falta?: string };
export const INDICADORES: Record<string, Info> = {
  ocupacao: { nome: 'Ocupação da agenda', unidade: 'pct', falta: 'Precisa de 5 comandas fechadas e do horário de trabalho dos barbeiros.' },
  ticket_sobre_corte: { nome: 'Ticket sobre o corte', unidade: 'vezes', falta: 'Precisa de 5 comandas fechadas e de um serviço de corte com preço.' },
  retorno_pct: { nome: 'Clientes que voltam', unidade: 'pct', falta: 'Precisa de 5 clientes atendidos entre 31 e 60 dias atrás com o prazo de volta já definido.' },
  saiu_agendado_pct: { nome: 'Saiu com horário marcado', unidade: 'pct', falta: 'Precisa de 5 comandas fechadas.' },
  produtos_por_100: { nome: 'Produtos por 100 atendimentos', unidade: 'un', falta: 'Precisa de 5 comandas fechadas.' },
  faltas_pct: { nome: 'Faltas', unidade: 'pct', falta: 'Precisa de 5 horários marcados que já chegaram.' },
  preco_regiao_pct: { nome: 'Preço do corte contra a região', unidade: 'pct', falta: 'Precisa de 5 preços de barbearias da cidade e do seu preço de corte.' },
  ticket_medio: { nome: 'Ticket médio', unidade: 'reais' },
  bebidas_por_100: { nome: 'Bebidas por 100 atendimentos', unidade: 'un' },
  combos_pct: { nome: 'Comandas com 2 serviços ou mais', unidade: 'pct' },
  preco_corte: { nome: 'Preço do corte', unidade: 'reais' },
  intervalo_visitas_dias: { nome: 'Dias entre uma visita e outra', unidade: 'un' },
  margem_liquida_pct: { nome: 'Margem líquida', unidade: 'pct' },
};

export function valorDe(indicador: string, v: number | null): string {
  if (v === null) return 'falta dado';
  const u = INDICADORES[indicador]?.unidade;
  return u === 'reais' ? formatarDinheiro(v) : u === 'pct' ? `${dec(v)}%` : u === 'vezes' ? `${dec(v)} ${v === 1 ? 'vez' : 'vezes'}` : dec(v);
}

// A conta da perda com os números que o banco usou. A base que ele não devolve
// (horários, clientes, preço do produto) é a própria perda dividida pelo resto.
export function conta(indicador: string, d: Detalhe, mes: Indicadores): string[] {
  const perda = d.perda_estimada;
  const v = d.valor;
  if (perda === null || v === null) return [];
  const ticket = num(mes.ticket_medio);
  const corte = mes.preco?.meu_preco ?? null;
  const $ = formatarDinheiro;
  const fim = `${$(perda)} por mês`;
  const gap = Math.abs(d.alvo - v);
  switch (indicador) {
    case 'ticket_sobre_corte':
      if (ticket === null || corte === null) return [];
      return [`Ticket no alvo: ${dec(d.alvo)} x ${$(corte)} do corte = ${$(d.alvo * corte)}. Hoje: ${$(ticket)}.`,
        `(${$(d.alvo * corte)} - ${$(ticket)}) x ${mes.comandas} comandas em 30 dias = ${fim}.`];
    case 'ocupacao': {
      if (!ticket) return [];
      const cabem = perda / ((gap / 100) * ticket);
      return [`Faltam ${dec(gap)} pontos para os ${dec(d.alvo)}%.`, `${dec(gap)}% de cerca de ${dec(cabem, 1)} atendimentos que cabem na jornada do mês x ${$(ticket)} de ticket = ${fim}.`];
    }
    case 'retorno_pct': {
      if (!ticket) return [];
      const base = Math.round(perda / ((gap / 100) * ticket));
      return [`${dec(gap)}% de ${base} clientes atendidos entre 31 e 60 dias atrás x ${$(ticket)} de ticket = ${fim}.`];
    }
    case 'faltas_pct': {
      if (!ticket) return [];
      const base = Math.round(perda / ((gap / 100) * ticket));
      return [`${dec(gap)}% de ${base} horários marcados x ${$(ticket)} de ticket = ${fim}.`];
    }
    case 'produtos_por_100': {
      if (!mes.comandas) return [];
      const preco = perda / ((gap / 100) * mes.comandas);
      return [`${dec(gap)} produtos a mais por 100, em ${mes.comandas} comandas, a ${$(preco)} cada = ${fim}.`];
    }
    case 'preco_regiao_pct': {
      const meio = mes.preco?.preco_do_meio;
      if (meio === undefined || corte === null || meio <= corte) return [];
      return [`(${$(meio)} do meio da região - ${$(corte)} seu) x ${Math.round(perda / (meio - corte))} cortes em 30 dias = ${fim}.`];
    }
    default: return [];
  }
}

export const CORRIGIR: Record<string, [string, string]> = {
  ocupacao: ['/mais/promocoes', 'Criar promoção para os horários fracos'],
  ticket_sobre_corte: ['/mais/promocoes', 'Criar promoção de combo'],
  retorno_pct: ['/mais/promocoes', 'Criar cartão fidelidade'],
  saiu_agendado_pct: ['/', 'Abrir a agenda'],
  produtos_por_100: ['/mais/metas', 'Criar meta de produtos'],
  faltas_pct: ['/mais/whatsapp', 'Ligar a confirmação no WhatsApp'],
  preco_regiao_pct: ['/mais/servicos', 'Rever o preço do corte'],
};
