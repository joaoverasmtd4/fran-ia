import { formatarDinheiro } from '../../componentes/kit';
import type { Nomes, Opcao } from '../../lib/dados/promocoes';

export type Regra = {
  gatilho: {
    tipo: string; n?: number; valor?: number; periodo?: string; dias?: number[] | number; inicio?: string; fim?: string;
    produtos?: string[]; categoria?: string; quantidade?: number; servicos?: string[]; de?: string; ate?: string; horas?: number;
  };
  condicoes?: {
    servicos?: string[]; barbeiros?: string[]; unidades?: string[]; dias_semana?: number[];
    horario?: { inicio: string; fim: string }; valor_minimo?: number; formas_pagamento?: string[]; tipo_cliente?: string;
  };
  premio: {
    tipo: string; quando?: string; para?: string; servico_id?: string; produto_id?: string; pct?: number; valor?: number;
    alvo?: string; escala?: { servicos: number; pct: number }[]; categoria?: string; qtd?: number; pontos?: number;
  };
  aviso?: Record<string, boolean | number>;
  limite?: { por_cliente?: number; total?: number; validade_dias?: number; acumula?: boolean; inicio?: string; fim?: string };
};

export const GATILHOS: [string, string][] = [
  ['a_cada_n_servicos', 'A cada tantos serviços'],
  ['valor_gasto', 'Ao juntar um valor gasto'],
  ['indicacao', 'Quando um cliente indica outro'],
  ['aniversario', 'No aniversário'],
  ['dia_semana', 'Em certos dias da semana'],
  ['faixa_horario', 'Em certo horário'],
  ['primeira_visita', 'Na primeira visita'],
  ['voltou_em_dias', 'Quando volta em poucos dias'],
  ['sem_vir_dias', 'Quando ficou muito tempo sem vir'],
  ['compra_produto', 'Na compra de produtos'],
  ['servicos_juntos', 'Serviços feitos juntos'],
  ['data_especial', 'Em um período do ano'],
  ['horario_vago', 'Horário marcado em cima da hora'],
];
export const PREMIOS: [string, string][] = [
  ['servico_gratis', 'Serviço grátis'],
  ['servico_extra', 'Um serviço extra de brinde'],
  ['desconto_pct', 'Desconto em porcentagem'],
  ['desconto_valor', 'Desconto em reais'],
  ['cashback', 'Cashback (saldo para depois)'],
  ['brinde', 'Produto ou bebida de brinde'],
];
export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const FORMAS: [string, string][] = [['dinheiro', 'Dinheiro'], ['pix', 'Pix'], ['credito', 'Crédito'], ['debito', 'Débito']];

// Gatilho novo já com o que é obrigatório preencher.
export function gatilhoPadrao(tipo: string): Regra['gatilho'] {
  const extra: Record<string, Partial<Regra['gatilho']>> = {
    a_cada_n_servicos: { n: 5 }, valor_gasto: { valor: 200 }, aniversario: { periodo: 'mes' }, dia_semana: { dias: [2] },
    faixa_horario: { inicio: '09:00', fim: '12:00' }, voltou_em_dias: { dias: 20 }, sem_vir_dias: { dias: 60 },
    compra_produto: { quantidade: 2 }, servicos_juntos: { quantidade: 2 }, data_especial: { de: '12-01', ate: '12-31' }, horario_vago: { horas: 2 },
  };
  return { tipo, ...extra[tipo] };
}

export function premioPadrao(tipo: string): Regra['premio'] {
  const extra: Record<string, Partial<Regra['premio']>> = {
    desconto_pct: { pct: 10, alvo: 'servico' }, desconto_valor: { valor: 10, alvo: 'comanda' }, cashback: { pct: 5 }, brinde: { categoria: 'bebida', qtd: 1 },
  };
  return { tipo, ...extra[tipo] };
}

// O banco só aceita "vale na hora" nestes casos.
export function podeSerNaHora(r: Regra): boolean {
  const g = r.gatilho;
  if (r.premio.tipo === 'cashback') return false;
  return !(g.tipo === 'valor_gasto' || g.tipo === 'indicacao' || (g.tipo === 'a_cada_n_servicos' && g.n !== 1));
}
export function quandoVale(r: Regra): 'na_hora' | 'proxima' {
  const q = r.premio.quando ?? (['a_cada_n_servicos', 'valor_gasto', 'indicacao'].includes(r.gatilho.tipo) ? 'proxima' : 'na_hora');
  return q === 'na_hora' && podeSerNaHora(r) ? 'na_hora' : 'proxima';
}

// Tira o que não se aplica e o que ficou vazio antes de mandar ao banco.
export function normalizar(r: Regra): Regra {
  const limpo = <T extends object>(o: T): T =>
    Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))) as T;
  const premio = limpo(r.premio);
  if (r.gatilho.tipo !== 'indicacao') delete premio.para;
  if (premio.quando === 'na_hora' && !podeSerNaHora(r)) delete premio.quando;
  const novo: Regra = { gatilho: limpo(r.gatilho), premio };
  for (const chave of ['condicoes', 'aviso', 'limite'] as const) {
    const parte = limpo(r[chave] ?? {});
    if (Object.keys(parte).length) novo[chave] = parte as never;
  }
  return novo;
}

const num = (n: number | undefined) => (n === undefined ? '?' : String(n).replace('.', ','));
const reais = (n: number | undefined) => (n === undefined ? '?' : formatarDinheiro(n));
const lista = (itens: string[]) => (itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`);
const nomesDe = (ids: string[] | undefined, de: Opcao[]) => lista((ids ?? []).map((i) => de.find((x) => x.id === i)?.nome ?? 'item apagado'));
const nosDias = (dias: number[]) => lista(dias.map((d) => DIAS[d]));
const diaMes = (md: string | undefined) => (md ? md.split('-').reverse().join('/') : '?');
const data = (ymd: string) => ymd.split('-').reverse().join('/');
const plural = (n: number | undefined, um: string, varios: string) => `${num(n)} ${n === 1 ? um : varios}`;

function quandoAcontece(r: Regra, nomes: Nomes): string {
  const g = r.gatilho;
  const dias = Array.isArray(g.dias) ? g.dias : [];
  switch (g.tipo) {
    case 'a_cada_n_servicos': {
      const quais = g.servicos?.length ? ` (${nomesDe(g.servicos, nomes.servicos)})` : '';
      return g.n === 1 ? `Em todo serviço${quais}` : `A cada ${num(g.n)} serviços${quais}`;
    }
    case 'valor_gasto': return `A cada ${reais(g.valor)} gastos`;
    case 'indicacao': return 'Quando um cliente indicado faz o primeiro atendimento';
    case 'aniversario': return `${g.periodo === 'dia' ? 'No dia' : g.periodo === 'semana' ? 'Na semana' : 'No mês'} do aniversário`;
    case 'dia_semana': return `Nos dias: ${nosDias(dias)}`;
    case 'faixa_horario': return `Das ${g.inicio} às ${g.fim}`;
    case 'primeira_visita': return 'Na primeira visita';
    case 'voltou_em_dias': return `Para quem volta em até ${plural(g.dias as number, 'dia', 'dias')}`;
    case 'sem_vir_dias': return `Para quem ficou ${plural(g.dias as number, 'dia', 'dias')} ou mais sem vir`;
    case 'compra_produto': {
      const o = g.produtos?.length ? nomesDe(g.produtos, nomes.produtos)
        : g.categoria === 'bebida' ? 'bebidas' : g.categoria === 'cosmetico' ? 'cosméticos' : g.categoria === 'outro' ? 'outros produtos' : 'produtos';
      return `Levando ${num(g.quantidade ?? 1)} ou mais de ${o}`;
    }
    case 'servicos_juntos':
      return g.servicos?.length ? `Fazendo ${nomesDe(g.servicos, nomes.servicos)} juntos` : `Fazendo ${num(g.quantidade)} serviços ou mais na mesma visita`;
    case 'data_especial': return `De ${diaMes(g.de)} a ${diaMes(g.ate)}`;
    case 'horario_vago': return `Em horário marcado com até ${plural(g.horas ?? 2, 'hora', 'horas')} de antecedência`;
    case 'assinante_clube': return 'Para assinante do clube';
    default: return 'Regra que esta tela não conhece';
  }
}

function oQueGanha(r: Regra, nomes: Nomes): string {
  const p = r.premio;
  const no = p.alvo === 'servico' ? ' nos serviços' : p.alvo === 'produto' ? ' nos produtos' : ' na comanda';
  const servico = p.servico_id ? nomesDe([p.servico_id], nomes.servicos) : null;
  switch (p.tipo) {
    case 'servico_gratis': return servico ? `ganha 1 ${servico} grátis` : 'ganha 1 serviço grátis';
    case 'servico_extra': return servico ? `ganha ${servico} de brinde` : 'ganha o serviço mais barato da comanda';
    case 'desconto_pct':
      return p.escala ? `ganha desconto${no}: ${lista(p.escala.map((e) => `${num(e.pct)}% com ${num(e.servicos)} serviços`))}` : `ganha ${num(p.pct)}% de desconto${no}`;
    case 'desconto_valor': return `ganha ${reais(p.valor)} de desconto${no}`;
    case 'cashback': return `recebe ${p.pct !== undefined ? `${num(p.pct)}% de volta` : `${reais(p.valor)}`} em cashback`;
    case 'brinde': {
      const o = p.produto_id ? nomesDe([p.produto_id], nomes.produtos) : p.categoria === 'bebida' ? 'bebida' : 'produto';
      return `ganha ${num(p.qtd ?? 1)} ${o} de brinde`;
    }
    case 'pontos': return `ganha ${plural(p.pontos, 'ponto', 'pontos')}`;
    default: return 'ganha um prêmio que esta tela não conhece';
  }
}

// Frase que explica a promoção, montada só a partir da regra.
export function frase(r: Regra, nomes: Nomes): string {
  const p = r.premio;
  const para = r.gatilho.tipo === 'indicacao'
    ? { indicador: 'quem indicou', indicado: 'o indicado', os_dois: 'cada um dos dois' }[p.para ?? 'os_dois'] ?? 'o cliente'
    : 'o cliente';
  const frases = [`${quandoAcontece(r, nomes)}, ${para} ${oQueGanha(r, nomes)}${p.tipo === 'cashback' ? '' : quandoVale(r) === 'na_hora' ? ' na mesma comanda' : ' para usar em uma próxima visita'}.`];
  const c = r.condicoes ?? {};
  const so: string[] = [];
  if (c.servicos?.length) so.push(`com ${nomesDe(c.servicos, nomes.servicos)}`);
  if (c.barbeiros?.length) so.push(`com o barbeiro ${nomesDe(c.barbeiros, nomes.barbeiros)}`);
  if (c.unidades?.length) so.push('em certas unidades');
  if (c.dias_semana?.length) so.push(`nos dias ${nosDias(c.dias_semana)}`);
  if (c.horario) so.push(`das ${c.horario.inicio} às ${c.horario.fim}`);
  if (c.valor_minimo) so.push(`a partir de ${reais(c.valor_minimo)}`);
  if (c.formas_pagamento?.length) so.push(`pagando com ${lista(c.formas_pagamento.map((f) => FORMAS.find((x) => x[0] === f)?.[1] ?? f))}`);
  if (c.tipo_cliente) so.push(`para cliente ${c.tipo_cliente}`);
  if (so.length) frases.push(`Só vale ${so.join(', ')}.`);
  const l = r.limite ?? {};
  const lim: string[] = [];
  if (l.validade_dias) lim.push(`o prêmio vale por ${plural(l.validade_dias, 'dia', 'dias')}`);
  if (l.por_cliente) lim.push(`no máximo ${plural(l.por_cliente, 'vez', 'vezes')} por cliente`);
  if (l.total) lim.push(`no máximo ${plural(l.total, 'prêmio', 'prêmios')} no total`);
  if (l.inicio) lim.push(`começa em ${data(l.inicio)}`);
  if (l.fim) lim.push(`termina em ${data(l.fim)}`);
  lim.push(l.acumula ? 'pode somar com outras promoções' : 'não soma com outras promoções');
  const t = lim.join('; ');
  frases.push(`${t[0].toUpperCase()}${t.slice(1)}.`);
  return frases.join(' ');
}
