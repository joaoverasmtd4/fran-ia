import { ErroDados, chamar, chamarOpcional, cliente, dobrarTexto, somenteDigitos, useConsulta, executarSemRetorno, useAcao } from './util';

// Colunas de clientes lidas pela tela. Totais e saldo mudam só pelas funções do banco.
const COLUNAS_CLIENTE =
  'id, barbearia_id, nome, telefone, nascimento, barbeiro_preferido_id, indicado_por_id, lista_negra, aceita_mensagens, contato_pessoal, total_atendimentos, total_gasto, faltas, marcadores, saldo_cashback, ultimo_atendimento_em, proxima_data_prevista, ciclo_dias, ciclo_confianca, criado_em' as const;

const LIMITE_BUSCA_NOME = 500;

export type DadosCliente = {
  nome: string;
  telefone?: string | null;
  nascimento?: string | null; // yyyy-mm-dd
  barbeiro_preferido_id?: string | null;
  indicado_por_id?: string | null;
  lista_negra?: boolean;
  aceita_mensagens?: boolean;
  contato_pessoal?: boolean;
  marcadores?: string[];
};

// Busca por nome (sem acento, sem maiúscula) ou por pedaço do telefone.
// Nome: o banco não tem função de busca exposta, então lê até 500 clientes em ordem
// de nome e filtra aqui. Acima disso, a busca por nome fica incompleta (ver relatório).
export async function buscarClientes(barbeariaId: string, termo: string, limite = 30) {
  const texto = termo.trim();
  if (texto === '') return [];
  const digitos = somenteDigitos(texto);
  const soTelefone = digitos.length >= 3 && /^[\d\s()+-]+$/.test(texto);

  if (soTelefone) {
    return chamar(
      cliente()
        .from('clientes')
        .select(COLUNAS_CLIENTE)
        .eq('barbearia_id', barbeariaId)
        .ilike('telefone', `%${digitos}%`)
        .order('nome')
        .limit(limite),
    );
  }

  const candidatos = await chamar(
    cliente()
      .from('clientes')
      .select(COLUNAS_CLIENTE)
      .eq('barbearia_id', barbeariaId)
      .order('nome')
      .limit(LIMITE_BUSCA_NOME),
  );
  const alvo = dobrarTexto(texto);
  return candidatos.filter((c) => dobrarTexto(c.nome).includes(alvo)).slice(0, limite);
}

export async function criarCliente(barbeariaId: string, dados: DadosCliente): Promise<string> {
  if (dados.nome.trim() === '') throw new ErroDados('Informe o nome do cliente.');
  const criados = await chamar(
    cliente()
      .from('clientes')
      .insert({
        barbearia_id: barbeariaId,
        nome: dados.nome.trim(),
        telefone: dados.telefone ?? null,
        nascimento: dados.nascimento ?? null,
        barbeiro_preferido_id: dados.barbeiro_preferido_id ?? null,
        indicado_por_id: dados.indicado_por_id ?? null,
        lista_negra: dados.lista_negra ?? false,
        aceita_mensagens: dados.aceita_mensagens ?? true,
        contato_pessoal: dados.contato_pessoal ?? false,
        marcadores: dados.marcadores ?? [],
      })
      .select('id'),
  );
  const criado = criados[0];
  if (!criado) throw new ErroDados('Não foi possível cadastrar o cliente. Tente de novo.');
  return criado.id;
}

export function editarCliente(clienteId: string, campos: Partial<DadosCliente>): Promise<void> {
  const { nome, ...resto } = campos;
  const atualizacao = nome === undefined ? resto : { ...resto, nome: nome.trim() };
  return executarSemRetorno(cliente().from('clientes').update(atualizacao).eq('id', clienteId));
}

// Ficha: dados do cliente, últimos 10 agendamentos e últimas 10 comandas.
export async function fichaCliente(barbeariaId: string, clienteId: string) {
  const db = cliente();
  const [dados, agendamentos, comandas] = await Promise.all([
    chamarOpcional(
      db.from('clientes').select(COLUNAS_CLIENTE).eq('barbearia_id', barbeariaId).eq('id', clienteId).maybeSingle(),
    ),
    chamar(
      db
        .from('agendamentos')
        .select('id, inicio, fim, status, origem, valor_previsto, barbeiro:barbeiros(id, nome)')
        .eq('barbearia_id', barbeariaId)
        .eq('cliente_id', clienteId)
        .order('inicio', { ascending: false })
        .limit(10),
    ),
    chamar(
      db
        .from('comandas')
        .select('id, numero, status, total, criado_em, fechada_em, barbeiro:barbeiros(id, nome)')
        .eq('barbearia_id', barbeariaId)
        .eq('cliente_id', clienteId)
        .order('criado_em', { ascending: false })
        .limit(10),
    ),
  ]);
  if (!dados) throw new ErroDados('Cliente não encontrado.');
  return { cliente: dados, agendamentos, comandas };
}

export function useBuscaClientes(barbeariaId: string | null, termo: string) {
  return useConsulta(
    barbeariaId && termo.trim() !== '' ? () => buscarClientes(barbeariaId, termo) : null,
    [barbeariaId, termo],
  );
}

export function useFichaCliente(barbeariaId: string | null, clienteId: string | null) {
  return useConsulta(
    barbeariaId && clienteId ? () => fichaCliente(barbeariaId, clienteId) : null,
    [barbeariaId, clienteId],
  );
}

export function useCriarCliente(barbeariaId: string | null) {
  return useAcao((dados: DadosCliente) => {
    if (!barbeariaId) throw new ErroDados('Escolha a barbearia.');
    return criarCliente(barbeariaId, dados);
  });
}
