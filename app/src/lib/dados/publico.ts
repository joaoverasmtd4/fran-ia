// Páginas públicas: falam só com funções do servidor (sem login, sem acesso direto às tabelas).
import type { Previsao } from '../precoPromo';
import { ErroDados } from './util';

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const chave: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;

export type ServicoPublico = { id: string; nome: string; preco: number; duracao_min: number };
export type Excecao = { servico_id: string; barbeiro_id: string; preco: number | null; duracao_min: number | null; faz: boolean };
export type BarbeariaPublica = {
  nome: string; slug: string; fuso: string; logo: string | null; cor: string | null;
  cidade: string | null; uf: string | null; bairro: string | null;
};
export type DadosPublicos = {
  barbearia: BarbeariaPublica;
  unidades: { id: string; nome: string; endereco: string | null }[];
  servicos: ServicoPublico[];
  barbeiros: { id: string; nome: string }[];
  excecoes: Excecao[];
  dias_max: number;
  /** O que está valendo agora, em frase pronta. */
  promocoes?: { nome: string; como_funciona: string; ate: string | null }[];
  /** true quando a barbearia tem WhatsApp conectado. */
  exige_codigo: boolean;
};
export type HorarioMarcado = {
  inicio: string; fim: string; status: string; valor: number; barbeiro: string; unidade: string;
  endereco: string | null; servicos: string[]; pode_cancelar: boolean; promo?: Previsao | null;
};
export type ComHorario = { agendamento: HorarioMarcado; barbearia: BarbeariaPublica };

export type MeuHorario = Omit<HorarioMarcado, 'pode_cancelar'> & { id: string; pode_mudar: boolean };
export type MeusHorarios = { horarios: MeuHorario[]; barbearia: BarbeariaPublica; dias_max: number };

export class ErroPublico extends ErroDados {
  constructor(mensagem: string, public status: number) {
    super(mensagem);
  }
}

export async function pedirPublico<T>(corpo: Record<string, unknown>, funcao = 'agendar-publico'): Promise<T> {
  if (!url || !chave) throw new ErroPublico('Ambiente sem configuração do banco.', 0);
  let r: Response;
  try {
    r = await fetch(`${url}/functions/v1/${funcao}`, {
      method: 'POST',
      headers: { apikey: chave, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ErroPublico('Sem conexão. Confira a internet e tente de novo.', 0);
  }
  const dados = await r.json().catch(() => null);
  if (!r.ok || !dados) throw new ErroPublico(dados?.erro ?? 'Não deu para falar com a barbearia. Tente de novo.', r.status);
  return dados as T;
}

// Segredo do horário: nasce no celular do cliente; o banco guarda só o hash.
export function novoCodigo(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Telefone confirmado: fica só enquanto a aba estiver aberta (o servidor vale 30 minutos).
export type Sessao = { token: string; telefone: string };
const chaveSessao = (slug: string) => `fran.sessao.${slug}`;
export const digitosTelefone = (t: string) => t.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');

export function lerSessao(slug: string): Sessao | null {
  try {
    return JSON.parse(sessionStorage.getItem(chaveSessao(slug)) ?? 'null');
  } catch {
    return null;
  }
}
export function gravarSessao(slug: string, s: Sessao | null) {
  try {
    if (s) sessionStorage.setItem(chaveSessao(slug), JSON.stringify(s));
    else sessionStorage.removeItem(chaveSessao(slug));
  } catch {
    /* navegador sem armazenamento: pede o código de novo */
  }
}
