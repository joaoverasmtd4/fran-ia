// WhatsApp: conexão (função whatsapp-conexao), atendente e conversas. Regras no banco (0010 e 0052).
import { chamar, cliente, ErroDados, executarSemRetorno } from './util';

export type Conexao = {
  id: string;
  barbeiro_id: string | null;
  numero: string | null;
  status: string;
  modo_ia: string;
  limite_proativo_dia: number;
  conectada_em: string | null;
};

export const listarConexoes = (barbeariaId: string) =>
  chamar(
    cliente()
      .from('conexoes_whatsapp')
      .select('id,barbeiro_id,numero,status,modo_ia,limite_proativo_dia,conectada_em')
      .eq('barbearia_id', barbeariaId)
      .order('criado_em'),
  ) as Promise<Conexao[]>;

export async function alterarConexao(id: string, campos: { modo_ia?: string; limite_proativo_dia?: number }) {
  const linhas = await chamar(cliente().from('conexoes_whatsapp').update(campos).eq('id', id).select('id'));
  if (!linhas.length) throw new ErroDados('Seu perfil não permite esta ação.');
}

export type RespostaConexao = { conexao_id: string; status: string; qr_base64?: string | null };

export class SemServidor extends ErroDados {
  constructor() {
    super('O servidor do WhatsApp ainda não foi ligado');
  }
}

// jaConectou: se algum número já conectou, um 502 é falha passageira e não falta de servidor.
export async function funcaoConexao(corpo: Record<string, string | boolean | null>, jaConectou: boolean): Promise<RespostaConexao> {
  const { data, error } = await cliente().functions.invoke('whatsapp-conexao', { body: corpo });
  if (!error) return data as RespostaConexao;
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new ErroDados('Sem internet. Tente de novo.');
  const resposta = (error as { context?: unknown }).context;
  if (!(resposta instanceof Response)) throw new SemServidor();
  let texto = '';
  try {
    texto = String(((await resposta.json()) as { erro?: unknown; error?: unknown }).erro ?? '');
  } catch {
    // corpo vazio ou não é JSON
  }
  if ([404, 501, 503].includes(resposta.status) && !/conex|barbeiro/i.test(texto)) throw new SemServidor();
  if (/configur/i.test(texto) || (resposta.status === 502 && !jaConectou)) throw new SemServidor();
  throw new ErroDados(texto || 'Não foi possível falar com o WhatsApp agora. Tente de novo.');
}

export type Atendente = { nome_atendente: string; tom: string; silencio_inicio: string; silencio_fim: string };

export async function buscarAtendente(barbeariaId: string): Promise<Atendente> {
  const resposta = await cliente()
    .from('ia_config')
    .select('nome_atendente,tom,silencio_inicio,silencio_fim')
    .eq('barbearia_id', barbeariaId)
    .maybeSingle();
  if (resposta.error) throw new ErroDados('Não foi possível ler a atendente.');
  // sem linha: valem os padrões do banco
  return resposta.data ?? { nome_atendente: 'Fran', tom: 'descontraido', silencio_inicio: '21:00', silencio_fim: '08:00' };
}

export const gravarAtendente = (barbeariaId: string, a: Atendente) =>
  executarSemRetorno(cliente().from('ia_config').upsert({ barbearia_id: barbeariaId, ...a }, { onConflict: 'barbearia_id' }));

// ---------- conversas ----------

export type Conversa = {
  id: string;
  nome: string;
  telefone: string;
  cliente_id: string | null;
  classificacao: string;
  contato_pessoal: boolean;
  aguardando: boolean;
  pausada_ate: string | null;
  modo_ia: string;
  barbeiro_do_numero: string | null;
  ultima_texto: string | null;
  ultima_autor: string | null;
  ultima_em: string;
};

export const listarConversas = (barbeariaId: string) =>
  chamar(cliente().rpc('conversas_da_tela', { p_barbearia: barbeariaId })) as Promise<Conversa[]>;

export async function lerConversa(id: string) {
  const [mensagens, fila] = await Promise.all([
    chamar(
      cliente()
        .from('mensagens')
        .select('id,autor,tipo,texto,criado_em')
        .eq('conversa_id', id)
        .order('criado_em', { ascending: false })
        .limit(100),
    ),
    chamar(cliente().rpc('respostas_na_fila', { p_conversa: id })),
  ]);
  return { mensagens: mensagens.reverse(), fila };
}

export const assumirConversa = (id: string) => executarSemRetorno(cliente().rpc('assumir_conversa', { p_conversa: id }));
export const devolverConversa = (id: string) => executarSemRetorno(cliente().rpc('devolver_conversa', { p_conversa: id }));
export const classificarConversa = (id: string, classe: 'barbearia' | 'pessoal') =>
  executarSemRetorno(cliente().rpc('classificar_conversa', { p_conversa: id, p_classe: classe }));
export const marcarPessoal = (id: string, pessoal: boolean) =>
  executarSemRetorno(cliente().rpc('marcar_contato_pessoal', { p_conversa: id, p_pessoal: pessoal }));
export const responderConversa = (id: string, texto: string, chave: string) =>
  chamar(cliente().rpc('responder_conversa', { p_conversa: id, p_texto: texto, p_chave: chave }));
