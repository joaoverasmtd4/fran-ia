import {
  Consulta,
  ErroDados,
  chamar,
  chamarOpcional,
  cliente,
  executarSemRetorno,
  useAcao,
  useConsulta,
} from './util';

export type ModeloBarbeiro = 'comissao' | 'aluguel' | 'salario';
export type PapelMembro = 'dono' | 'gerente' | 'barbeiro' | 'recepcao';

// Colunas de barbeiros liberadas para leitura. Comissões não entram aqui.
const COLUNAS_BARBEIRO =
  'id, barbearia_id, nome, foto, telefone, cor, modelo, ordem_rodizio, aparencia, ativo, criado_em' as const;

export type DadosBarbeiro = {
  nome: string;
  telefone?: string | null;
  cor?: string | null;
  foto?: string | null;
  modelo?: ModeloBarbeiro;
  ordem_rodizio?: number;
  ativo?: boolean;
  comissao_servico_pct?: number;
  comissao_produto_pct?: number;
};

export type DiaJornada = {
  dia_semana: number; // 0 = domingo ... 6 = sábado
  inicio: string; // "HH:mm"
  fim: string;
  pausa_inicio?: string | null;
  pausa_fim?: string | null;
};

const COLUNAS_JORNADA =
  'id, barbearia_id, unidade_id, barbeiro_id, dia_semana, inicio, fim, pausa_inicio, pausa_fim' as const;

const COLUNAS_CONVITE =
  'id, barbearia_id, papel, barbeiro_id, criado_por, expira_em, usado_em, usado_por, revogado_em, criado_em' as const;

// ---------- barbearia ----------

export function buscarBarbearia(barbeariaId: string) {
  return chamarOpcional(
    cliente()
      .from('barbearias')
      .select('id, nome, slug, cidade, uf, bairro, fuso, logo, cor, status, teste_ate, vence_em')
      .eq('id', barbeariaId)
      .maybeSingle(),
  );
}

// ---------- barbeiros ----------

export function listarBarbeiros(barbeariaId: string, incluirInativos = true) {
  let consulta = cliente().from('barbeiros').select(COLUNAS_BARBEIRO).eq('barbearia_id', barbeariaId).order('ordem_rodizio');
  if (!incluirInativos) consulta = consulta.eq('ativo', true);
  return chamar(consulta);
}

// Comissões por barbeiro: só pela função do banco (dono/gerente ou o próprio barbeiro).
export function listarComissoesBarbeiros(barbeariaId: string) {
  return chamar(cliente().rpc('ver_comissoes_barbeiros', { p_barbearia: barbeariaId }));
}

export async function criarBarbeiro(barbeariaId: string, dados: DadosBarbeiro): Promise<string> {
  const criados = await chamar(
    cliente()
      .from('barbeiros')
      .insert({
        barbearia_id: barbeariaId,
        nome: dados.nome.trim(),
        telefone: dados.telefone ?? null,
        cor: dados.cor ?? null,
        foto: dados.foto ?? null,
        modelo: dados.modelo ?? 'comissao',
        ordem_rodizio: dados.ordem_rodizio ?? 0,
        ativo: dados.ativo ?? true,
        comissao_servico_pct: dados.comissao_servico_pct ?? 0,
        comissao_produto_pct: dados.comissao_produto_pct ?? 0,
      })
      .select('id'),
  );
  const criado = criados[0];
  if (!criado) throw new ErroDados('Não foi possível cadastrar o barbeiro. Tente de novo.');
  return criado.id;
}

export function editarBarbeiro(barbeiroId: string, campos: Partial<DadosBarbeiro>): Promise<void> {
  const { nome, ...resto } = campos;
  const atualizacao = nome === undefined ? resto : { ...resto, nome: nome.trim() };
  return executarSemRetorno(cliente().from('barbeiros').update(atualizacao).eq('id', barbeiroId));
}

// ---------- unidades ----------

export function listarUnidades(barbeariaId: string) {
  return chamar(
    cliente()
      .from('unidades')
      .select('id, barbearia_id, nome, endereco, telefone, horario_funcionamento, criado_em')
      .eq('barbearia_id', barbeariaId)
      .order('nome'),
  );
}

export async function criarUnidade(
  barbeariaId: string,
  dados: { nome: string; endereco?: string | null; telefone?: string | null },
): Promise<string> {
  const criadas = await chamar(
    cliente()
      .from('unidades')
      .insert({
        barbearia_id: barbeariaId,
        nome: dados.nome.trim(),
        endereco: dados.endereco ?? null,
        telefone: dados.telefone ?? null,
      })
      .select('id'),
  );
  const criada = criadas[0];
  if (!criada) throw new ErroDados('Não foi possível criar a unidade. Tente de novo.');
  return criada.id;
}

export function editarUnidade(
  unidadeId: string,
  campos: { nome?: string; endereco?: string | null; telefone?: string | null },
): Promise<void> {
  return executarSemRetorno(cliente().from('unidades').update(campos).eq('id', unidadeId));
}

// ---------- jornada (horarios_trabalho) ----------

export function listarJornada(unidadeId: string, barbeiroId?: string) {
  let consulta = cliente().from('horarios_trabalho').select(COLUNAS_JORNADA).eq('unidade_id', unidadeId);
  if (barbeiroId) consulta = consulta.eq('barbeiro_id', barbeiroId);
  return chamar(consulta.order('dia_semana'));
}

// Grava a semana inteira do barbeiro na unidade: dias listados viram/ficam com
// jornada e os demais dias são apagados (folga). Não é atômico: se algo falhar no
// meio, a semana fica parcial. Ver relatório (falta função no banco).
export async function gravarJornada(
  barbeariaId: string,
  unidadeId: string,
  barbeiroId: string,
  dias: DiaJornada[],
): Promise<void> {
  const db = cliente();
  const diasSemana = dias.map((d) => d.dia_semana);
  if (new Set(diasSemana).size !== diasSemana.length) {
    throw new ErroDados('Um dia da semana aparece mais de uma vez.');
  }
  if (dias.length > 0) {
    await chamar(
      db
        .from('horarios_trabalho')
        .upsert(
          dias.map((d) => ({
            barbearia_id: barbeariaId,
            unidade_id: unidadeId,
            barbeiro_id: barbeiroId,
            dia_semana: d.dia_semana,
            inicio: d.inicio,
            fim: d.fim,
            pausa_inicio: d.pausa_inicio ?? null,
            pausa_fim: d.pausa_fim ?? null,
          })),
          { onConflict: 'unidade_id,barbeiro_id,dia_semana' },
        )
        .select('id'),
    );
  }
  let apagar = db.from('horarios_trabalho').delete().eq('unidade_id', unidadeId).eq('barbeiro_id', barbeiroId);
  if (diasSemana.length > 0) apagar = apagar.not('dia_semana', 'in', `(${diasSemana.join(',')})`);
  await executarSemRetorno(apagar);
}

// ---------- bloqueios ----------

export function listarBloqueios(barbeariaId: string, intervalo: { inicio: string; fim: string }) {
  return chamar(
    cliente()
      .from('bloqueios')
      .select('id, barbearia_id, unidade_id, barbeiro_id, inicio, fim, motivo, criado_em')
      .eq('barbearia_id', barbeariaId)
      .lt('inicio', intervalo.fim)
      .gt('fim', intervalo.inicio)
      .order('inicio'),
  );
}

export async function criarBloqueio(
  barbeariaId: string,
  dados: { barbeiro_id: string; unidade_id?: string | null; inicio: string; fim: string; motivo?: string | null },
): Promise<string> {
  if (Date.parse(dados.fim) <= Date.parse(dados.inicio)) {
    throw new ErroDados('O fim do bloqueio precisa ser depois do início.');
  }
  const criados = await chamar(
    cliente()
      .from('bloqueios')
      .insert({
        barbearia_id: barbeariaId,
        barbeiro_id: dados.barbeiro_id,
        unidade_id: dados.unidade_id ?? null,
        inicio: dados.inicio,
        fim: dados.fim,
        motivo: dados.motivo ?? null,
      })
      .select('id'),
  );
  const criado = criados[0];
  if (!criado) throw new ErroDados('Não foi possível criar o bloqueio. Tente de novo.');
  return criado.id;
}

export function excluirBloqueio(bloqueioId: string): Promise<void> {
  return executarSemRetorno(cliente().from('bloqueios').delete().eq('id', bloqueioId));
}

// ---------- equipe: membros e convites ----------

export function listarMembros(barbeariaId: string) {
  return chamar(
    cliente()
      .from('membros')
      .select('id, barbearia_id, user_id, barbeiro_id, papel, criado_em')
      .eq('barbearia_id', barbeariaId)
      .order('criado_em'),
  );
}

export function alterarPapelMembro(membroId: string, papel: PapelMembro, barbeiroId?: string | null): Promise<void> {
  return executarSemRetorno(
    cliente().rpc('alterar_papel_membro', {
      p_membro: membroId,
      p_papel: papel,
      p_barbeiro: barbeiroId ?? undefined,
    }),
  );
}

export function removerMembro(membroId: string): Promise<void> {
  return executarSemRetorno(cliente().from('membros').delete().eq('id', membroId));
}

export function listarConvites(barbeariaId: string) {
  return chamar(
    cliente().from('convites').select(COLUNAS_CONVITE).eq('barbearia_id', barbeariaId).order('criado_em', { ascending: false }),
  );
}

// Devolve o token do convite uma vez: a tela monta o link. O banco guarda só o hash.
export async function criarConvite(
  barbeariaId: string,
  dados: { papel: PapelMembro; barbeiroId?: string | null; dias?: number },
): Promise<string> {
  const token = await chamar(
    cliente().rpc('criar_convite', {
      p_barbearia: barbeariaId,
      p_papel: dados.papel,
      p_barbeiro: dados.barbeiroId ?? undefined,
      p_dias: dados.dias ?? undefined,
    }),
  );
  return token;
}

export function revogarConvite(conviteId: string): Promise<void> {
  return executarSemRetorno(cliente().rpc('revogar_convite', { p_convite: conviteId }));
}

// ---------- hooks ----------

export function useBarbeiros(barbeariaId: string | null, incluirInativos = true) {
  return useConsulta(
    barbeariaId ? () => listarBarbeiros(barbeariaId, incluirInativos) : null,
    [barbeariaId, incluirInativos],
  );
}

export function useUnidades(barbeariaId: string | null) {
  return useConsulta(barbeariaId ? () => listarUnidades(barbeariaId) : null, [barbeariaId]);
}

export function useJornada(unidadeId: string | null, barbeiroId: string | null) {
  return useConsulta(
    unidadeId ? () => listarJornada(unidadeId, barbeiroId ?? undefined) : null,
    [unidadeId, barbeiroId],
  );
}

export function useBloqueios(barbeariaId: string | null, inicio: string, fim: string): Consulta<Awaited<ReturnType<typeof listarBloqueios>>> {
  return useConsulta(
    barbeariaId ? () => listarBloqueios(barbeariaId, { inicio, fim }) : null,
    [barbeariaId, inicio, fim],
  );
}

export function useConvites(barbeariaId: string | null) {
  return useConsulta(barbeariaId ? () => listarConvites(barbeariaId) : null, [barbeariaId]);
}

export function useMembros(barbeariaId: string | null) {
  return useConsulta(barbeariaId ? () => listarMembros(barbeariaId) : null, [barbeariaId]);
}

export function useGravarJornada(barbeariaId: string | null, unidadeId: string | null, barbeiroId: string | null) {
  return useAcao((dias: DiaJornada[]) => {
    if (!barbeariaId || !unidadeId || !barbeiroId) throw new ErroDados('Escolha a unidade e o barbeiro.');
    return gravarJornada(barbeariaId, unidadeId, barbeiroId, dias);
  });
}
