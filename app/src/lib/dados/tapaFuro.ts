// Tapa-furo, retorno e dinheiro recuperado. Regras no banco (0011 e 0052).
import { chamar, cliente, executarSemRetorno } from './util';

export type Convite = {
  id: string;
  onda: number;
  resposta: string;
  enviado_em: string | null;
  clientes: { nome: string } | null;
};

export type TapaFuro = {
  id: string;
  inicio: string;
  status: string;
  onda_atual: number;
  proxima_onda_em: string | null;
  desconto_pct: number;
  barbeiros: { nome: string } | null;
  tapa_furo_convites: Convite[];
  novo: { clientes: { nome: string } | null } | null;
};

const CAMPOS =
  'id,inicio,status,onda_atual,proxima_onda_em,desconto_pct,barbeiros(nome),' +
  'tapa_furo_convites(id,onda,resposta,enviado_em,clientes(nome)),' +
  'novo:agendamentos!tapa_furos_barbearia_id_agendamento_novo_id_fkey(clientes(nome))';

export async function listarTapaFuros(barbeariaId: string) {
  const base = () => cliente().from('tapa_furos').select(CAMPOS).eq('barbearia_id', barbeariaId);
  const [abertos, encerrados] = await Promise.all([
    chamar(base().in('status', ['aguardando', 'buscando']).order('inicio')),
    chamar(base().in('status', ['preenchido', 'expirado', 'desistiu']).order('criado_em', { ascending: false }).limit(30)),
  ]);
  return { abertos: abertos as unknown as TapaFuro[], encerrados: encerrados as unknown as TapaFuro[] };
}

export const responderTapaFuro = (id: string, resposta: 'sim' | 'nao' | 'sempre' | 'parar') =>
  executarSemRetorno(cliente().rpc('responder_tapa_furo', { p_tapa_furo: id, p_resposta: resposta }));

export const naHoraDeVoltar = (barbeariaId: string) => chamar(cliente().rpc('na_hora_de_voltar', { p_barbearia: barbeariaId }));

export const dinheiroRecuperado = (barbeariaId: string) =>
  chamar(cliente().rpc('dinheiro_recuperado_mes', { p_barbearia: barbeariaId }));

export type Regras = { ligado: boolean; sozinha: boolean; desconto: number };

export async function buscarRegras(barbeariaId: string): Promise<Regras> {
  const linhas = await chamar(
    cliente()
      .from('config')
      .select('chave,valor')
      .eq('barbearia_id', barbeariaId)
      .in('chave', ['tapa_furo_ligado', 'tapa_furo_sempre', 'tapa_furo_desconto_max_pct']),
  );
  const v = new Map(linhas.map((l) => [l.chave, String(l.valor)]));
  return {
    ligado: v.get('tapa_furo_ligado') !== 'false',
    sozinha: v.get('tapa_furo_sempre') === 'true',
    desconto: Number(v.get('tapa_furo_desconto_max_pct') ?? 0),
  };
}

export const gravarRegras = (barbeariaId: string, r: Regras) =>
  executarSemRetorno(
    cliente().rpc('gravar_regras_tapa_furo', {
      p_barbearia: barbeariaId,
      p_ligado: r.ligado,
      p_sozinha: r.sozinha,
      p_desconto_max: r.desconto,
    }),
  );

export async function temNumeroConectado(barbeariaId: string) {
  const linhas = await chamar(
    cliente().from('conexoes_whatsapp').select('id').eq('barbearia_id', barbeariaId).eq('status', 'conectada').limit(1),
  );
  return linhas.length > 0;
}
