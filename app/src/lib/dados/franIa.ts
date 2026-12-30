// Fran IA nas telas: criar promoção por conversa, simulador de atendimento e avisos (0061).
import type { Regra } from '../../paginas/promocoes/regra';
import { chamar, cliente, ErroDados, executarSemRetorno } from './util';

// Chama uma função do servidor e devolve a mensagem dela quando recusa.
async function funcao<T>(nome: string, corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await cliente().functions.invoke(nome, { body: corpo });
  if (!error) return data as T;
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new ErroDados('Sem internet. Tente de novo.');
  const resposta = (error as { context?: unknown }).context;
  let texto = '';
  if (resposta instanceof Response) {
    try {
      texto = String(((await resposta.json()) as { erro?: unknown }).erro ?? '');
    } catch {
      // corpo vazio ou não é JSON
    }
  }
  throw new ErroDados(texto || 'A inteligência artificial da Fran ainda não foi ligada no servidor.');
}

export type Fala = { de: 'dono' | 'fran'; texto: string };
export type RespostaPromo = {
  situacao: 'pronta' | 'perguntar' | 'sem_peca' | 'recusada';
  perguntas?: string[];
  nome?: string;
  regra?: Regra;
  resumo?: string;
  explicacao?: string;
  peca_registrada?: boolean;
};
export const criarComFran = (barbeariaId: string, conversa: Fala[]) =>
  funcao<RespostaPromo>('promo-ia', { barbearia_id: barbeariaId, conversa });

export type FalaSimulada = { de: 'voce' | 'fran'; texto: string; acoes?: string[] };
export type RespostaSimulador = { texto: string; acoes: string[]; estado: unknown };
export const simularAtendimento = (barbeariaId: string, mensagens: FalaSimulada[], estado: unknown) =>
  funcao<RespostaSimulador>('atendente', {
    simulacao: true,
    barbearia_id: barbeariaId,
    mensagens: mensagens.map(({ de, texto }) => ({ de, texto })),
    estado,
  });

export type Avisos = {
  pode_telefone: boolean;
  telefone: string | null;
  resumo_diario: boolean;
  resumo_mentor: boolean;
  link_google: string | null;
  conectado: boolean;
  ultimos: { motivo: string; status: string; erro: string | null; quando: string }[];
};
export const verAvisos = async (barbeariaId: string) =>
  (await chamar(cliente().rpc('ver_avisos_dono', { p_barbearia: barbeariaId }))) as unknown as Avisos;
export const salvarAvisos = (barbeariaId: string, telefone: string, diario: boolean, mentor: boolean) =>
  executarSemRetorno(
    cliente().rpc('salvar_avisos_dono', { p_barbearia: barbeariaId, p_telefone: telefone, p_diario: diario, p_mentor: mentor }),
  );
export const salvarLinkGoogle = (barbeariaId: string, link: string) =>
  executarSemRetorno(cliente().rpc('salvar_link_google', { p_barbearia: barbeariaId, p_link: link }));
