// Consultas que a lib de dados ainda não oferece para estas telas.
import { chamar, cliente, ErroDados, formatarHora, limitesDoDia, paraCentavos, type FormaPagamento } from '../../lib/dados';

// Fechadas no dia pela data do fechamento (listarComandasDoDia filtra pela abertura).
export function listarFechadasDoDia(barbeariaId: string, unidadeId: string, dia: string, fuso: string) {
  const { inicio, fim } = limitesDoDia(dia, fuso);
  return chamar(
    cliente()
      .from('comandas')
      .select('id, numero, total, fechada_em, cliente:clientes(id, nome), barbeiro:barbeiros(id, nome)')
      .eq('barbearia_id', barbeariaId)
      .eq('unidade_id', unidadeId)
      .eq('status', 'fechada')
      .gte('fechada_em', inicio)
      .lt('fechada_em', fim)
      .order('fechada_em', { ascending: false }),
  );
}

export type ResultadoFechamento = { total: number; avisos: string[] };

export function lerResultado(bruto: unknown): ResultadoFechamento {
  const r = (bruto ?? {}) as { total?: number; avisos?: unknown };
  if (r.total === undefined) throw new ErroDados('O banco não confirmou o fechamento. Confira a comanda.');
  return { total: paraCentavos(r.total), avisos: Array.isArray(r.avisos) ? r.avisos.map(String) : [] };
}

export const ROTULO_FORMA: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  credito: 'Crédito',
  debito: 'Débito',
};

const OUTRAS: Record<string, string> = { cashback: 'Cashback', pacote: 'Pacote', assinatura: 'Clube', vale_presente: 'Vale-presente' };
export const rotuloForma = (forma: string) => ROTULO_FORMA[forma as FormaPagamento] ?? OUTRAS[forma] ?? forma;

export const reais = (valor: number | null | undefined) => paraCentavos(valor) / 100;

export const hora = (instante: string, fuso: string) => formatarHora(instante, fuso).replace(':', 'h');
