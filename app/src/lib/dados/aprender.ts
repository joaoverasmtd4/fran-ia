// Leitura das conversas do WhatsApp: clientes para recuperar e jeito de falar. Regras no banco (0082).
import { chamar, cliente, ErroDados, executarSemRetorno } from './util';

export type Jeito = {
  resumo?: string;
  saudacao?: string;
  despedida?: string;
  tamanho?: string;
  emojis?: string;
  expressoes?: string[];
  exemplos?: string[];
  respostas?: { pergunta: string; resposta: string }[];
};

export type Leitura = {
  id: string;
  conexao_id: string;
  origem: string;
  status: string;
  mensagens: number;
  total: number;
  lidas: number;
  pessoais: number;
  clientes_novos: number;
  oportunidades: number;
  sem_numero: number;
  rascunho: Jeito | null;
  decisao: string | null;
  criado_em: string;
};

export const ABERTAS = ['esperando', 'recebendo', 'lendo', 'resumindo'];

/** A leitura mais recente de cada número (as do dia a dia ficam de fora). */
export async function ultimasLeituras(barbeariaId: string): Promise<Leitura[]> {
  const linhas = await chamar(
    cliente()
      .from('leituras')
      .select('id,conexao_id,origem,status,mensagens,total,lidas,pessoais,clientes_novos,oportunidades,sem_numero,rascunho,decisao,criado_em')
      .eq('barbearia_id', barbeariaId)
      .in('origem', ['historico', 'guardadas'])
      .neq('status', 'cancelada')
      .order('criado_em', { ascending: false })
      .limit(40),
  );
  const vistas = new Set<string>();
  return (linhas as unknown as Leitura[]).filter((l) => !vistas.has(l.conexao_id) && vistas.add(l.conexao_id));
}

export const pedirLeitura = (conexaoId: string) => chamar(cliente().rpc('leitura_pedir', { p_conexao: conexaoId }));
export const cancelarLeitura = (id: string) => executarSemRetorno(cliente().rpc('leitura_cancelar', { p_leitura: id }));
export const decidirJeito = (id: string, aplicar: boolean) =>
  executarSemRetorno(cliente().rpc('leitura_decidir', { p_leitura: id, p_aplicar: aplicar }));
export const esquecerJeito = (conexaoId: string) => executarSemRetorno(cliente().rpc('jeito_esquecer', { p_conexao: conexaoId }));

/** Tem jeito aprendido valendo? Por número: o do barbeiro fica na conexão; o da barbearia, na atendente. */
export async function jeitosValendo(barbeariaId: string): Promise<{ barbearia: boolean; conexoes: string[] }> {
  const [conexoes, config] = await Promise.all([
    chamar(cliente().from('conexoes_whatsapp').select('id,jeito_de_falar').eq('barbearia_id', barbeariaId)),
    chamar(cliente().from('ia_config').select('jeito_de_falar').eq('barbearia_id', barbeariaId)),
  ]);
  const cheio = (j: unknown) => !!j && typeof j === 'object' && Object.keys(j).length > 0;
  return { barbearia: cheio(config[0]?.jeito_de_falar), conexoes: conexoes.filter((c) => cheio(c.jeito_de_falar)).map((c) => c.id) };
}

// ---------- clientes para recuperar ----------

export type Oportunidade = {
  id: string;
  cliente_id: string | null;
  telefone: string;
  nome: string | null;
  tipo: string;
  motivo: string;
  mensagem: string;
  conversa_em: string;
  status: string;
  enviada_em: string | null;
  servicos: { nome: string; preco: number } | null;
};

export async function listarOportunidades(barbeariaId: string) {
  const base = () =>
    cliente()
      .from('oportunidades')
      .select('id,cliente_id,telefone,nome,tipo,motivo,mensagem,conversa_em,status,enviada_em,servicos(nome,preco)')
      .eq('barbearia_id', barbeariaId);
  const [novas, mandadas] = await Promise.all([
    chamar(base().eq('status', 'nova').order('conversa_em', { ascending: false }).limit(200)),
    chamar(base().in('status', ['enviada', 'respondeu', 'recuperada']).order('enviada_em', { ascending: false }).limit(50)),
  ]);
  return { novas: novas as unknown as Oportunidade[], mandadas: mandadas as unknown as Oportunidade[] };
}

const RECUSAS: Record<string, string> = {
  teto_7_dias: 'Este cliente já recebeu uma mensagem da Fran nos últimos 7 dias. Espere um pouco.',
  limite_diario: 'O limite de mensagens de hoje acabou. Amanhã dá para mandar.',
  nao_aceita_mensagens: 'Este cliente pediu para não receber mensagens.',
  contato_pessoal: 'Este contato está marcado como pessoal.',
};

export async function mandarOportunidade(id: string, texto: string) {
  const r = (await chamar(cliente().rpc('oportunidade_enviar', { p_id: id, p_texto: texto }))) as { recusa?: string | null };
  if (r.recusa) throw new ErroDados(RECUSAS[r.recusa] ?? 'Não deu para mandar agora.');
}

export const dispensarOportunidade = (id: string) => executarSemRetorno(cliente().rpc('oportunidade_dispensar', { p_id: id }));
