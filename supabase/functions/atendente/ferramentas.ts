// Ferramentas da Fran. Barbearia, unidade e cliente vêm SEMPRE do contexto do servidor:
// qualquer campo desses que a IA escrever é ignorado. A agenda só muda pelas funções srv_ e de tapa-furo.
import type { Deps } from "../_comum/ambiente.ts";
import { ErroBanco, type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import type { Ferramenta } from "../_comum/ia.ts";

export type Acao = "marcar" | "remarcar" | "cancelar" | "confirmar";
export interface Contexto {
  barbearia: string;
  unidade: string;
  fuso: string;
  telefone: string;
  cliente: Linha | null;
  servicos: Linha[];
  barbeiros: Linha[];
  convites: { tapa_furo_id: string; inicio: string }[];
  feitas: Set<Acao>;
  falhas: number;
  viuHorarios: boolean;
  chamarHumano: boolean;
}

const texto = (d: string) => ({ type: "string", description: d });
const obj = (propriedades: Record<string, unknown>, obrigatorios: string[] = []) => ({
  type: "object", properties: propriedades, required: obrigatorios,
});
const servicos = { type: "array", items: { type: "string" }, description: "ids dos serviços" };

export const FERRAMENTAS: Ferramenta[] = [
  { nome: "ver_horarios", descricao: "Horários livres de um dia. Devolve até 3 sugestões, não a agenda toda: se o cliente pediu uma hora, mande em hora e veja hora_pedida.",
    parametros: obj({ servico_ids: servicos, dia: texto("AAAA-MM-DD"), barbeiro_id: texto("opcional"),
      periodo: { type: "string", enum: ["manha", "tarde", "noite"] }, hora: texto("HH:MM que o cliente pediu, se pediu") }, ["servico_ids", "dia"]) },
  { nome: "marcar", descricao: "Marca o horário. Só depois de o cliente confirmar serviço, barbeiro, dia e hora. Se ele disse sim ao horário que você ofereceu, marque direto, sem consultar de novo: a ferramenta recusa se a vaga já saiu.",
    parametros: obj({ servico_ids: servicos, inicio: texto("ISO 8601 com fuso, como veio de ver_horarios"),
      barbeiro_id: texto("opcional") }, ["servico_ids", "inicio"]) },
  { nome: "meus_horarios", descricao: "Próximos horários deste cliente.", parametros: obj({}) },
  { nome: "remarcar", descricao: "Muda o dia/hora de um horário deste cliente. Antes, veja a vaga em ver_horarios com os servico_ids de meus_horarios.",
    parametros: obj({ agendamento_id: texto("de meus_horarios"), inicio: texto("ISO 8601 com fuso"),
      barbeiro_id: texto("opcional") }, ["agendamento_id", "inicio"]) },
  { nome: "cancelar", descricao: "Cancela um horário deste cliente.",
    parametros: obj({ agendamento_id: texto("de meus_horarios"), motivo: texto("opcional") }, ["agendamento_id"]) },
  { nome: "confirmar", descricao: "Confirma presença em um horário deste cliente.",
    parametros: obj({ agendamento_id: texto("de meus_horarios") }, ["agendamento_id"]) },
  { nome: "precos", descricao: "Tabela de serviços: preço cheio e duração. Não inclui promoção: para isso use quanto_fica.", parametros: obj({}) },
  { nome: "quanto_fica", descricao: "Quanto este cliente vai pagar em um horário, já com promoção e com o preço do barbeiro. Use antes de dizer o valor de um horário que não veio de ver_horarios ou de meus_horarios.",
    parametros: obj({ servico_ids: servicos, inicio: texto("ISO 8601 com fuso"), barbeiro_id: texto("opcional") }, ["servico_ids", "inicio"]) },
  { nome: "usar_premio", descricao: "Separa um prêmio que o cliente já ganhou para um horário dele. Só quando ele disser que quer usar.",
    parametros: obj({ agendamento_id: texto("de marcar ou meus_horarios"), premio_id: texto("de premios_do_cliente") }, ["agendamento_id", "premio_id"]) },
  { nome: "endereco_e_horario", descricao: "Endereço e horário de funcionamento.", parametros: obj({}) },
  { nome: "cadastrar_cliente", descricao: "Cadastra o cliente novo com o nome que ele informou. Se ele ainda não disse o nome, não use: pergunte. Saudação não é nome.",
    parametros: obj({ nome: texto("nome informado pelo cliente") }, ["nome"]) },
  { nome: "aceitar_encaixe", descricao: "O cliente disse sim ao convite de encaixe.",
    parametros: obj({ tapa_furo_id: texto("do convite em aberto") }, ["tapa_furo_id"]) },
  { nome: "recusar_encaixe", descricao: "O cliente disse não ao convite de encaixe.",
    parametros: obj({ tapa_furo_id: texto("do convite em aberto") }, ["tapa_furo_id"]) },
  { nome: "chamar_humano", descricao: "Passa a conversa para o barbeiro: pedido do cliente, reclamação, desconto fora das promoções ou algo que você não resolve.",
    parametros: obj({ motivo: texto("curto") }) },
];

export function formatar(quando: string | Date, fuso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso, weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(quando));
}

// AAAA-MM-DDTHH:MM:00-03:00 no fuso da barbearia
export function isoLocal(quando: string | Date, fuso: string): string {
  const d = new Date(quando);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZoneName: "longOffset",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  const desvio = p.timeZoneName.replace("GMT", "") || "+00:00";
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00${desvio}`;
}

class Recusa extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// a previsão do banco no formato que a IA lê; o total é o mesmo que a comanda cobra
export function resumoPreco(p: Linha | null): Linha {
  if (!p) return {};
  const ganhos = (p.itens ?? []) as Linha[], so = (p.condicionais ?? []) as Linha[], premios = (p.premios ?? []) as Linha[];
  return {
    preco_final: Number(p.total),
    ...(Number(p.desconto) > 0 ? { preco_cheio: Number(p.cheio), promocao_aplicada: ganhos.map((i) => i.nome).join(" + ") } : {}),
    ...(so.length ? { mais_barato_se_pagar_com: so.map((c) => ({ formas: c.formas, preco: Number(c.total), promocao: c.nome })) } : {}),
    ...(premios.length ? { premios_que_pode_usar: premios.map((x) => ({ premio_id: x.premio_id, ganha: x.ganha })) } : {}),
  };
}

export async function quantoFica(deps: Deps, ctx: Contexto, servicos: string[], barbeiro: string | null, inicio: string): Promise<Linha> {
  const cliente = UUID.test(String(ctx.cliente?.id)) ? ctx.cliente!.id : null;
  return resumoPreco(await deps.banco.rpc<Linha>("srv_prever_preco", {
    p_barbearia: ctx.barbearia, p_unidade: ctx.unidade, p_cliente: cliente, p_barbeiro: barbeiro, p_servicos: servicos,
    p_inicio: inicio, p_origem: "ia", p_novo: !cliente,
  }));
}

// o preço que ficou gravado no horário
export const precoDoHorario = (a: Linha): Linha =>
  a.promo_prevista ? resumoPreco(a.promo_prevista) : a.valor_previsto == null ? {} : { preco_final: Number(a.valor_previsto) };

const NAO_E_NOME = /^(oi+|ola|opa|e ?ai|bom dia|boa tarde|boa noite|tudo (bem|bom)|cliente|amigo|nome|sem nome|desconhecido|nao informado|sem cadastro|usuario|contato)$/;
// devolve o nome limpo ou null quando não serve para cadastro
export function nomeDeCliente(v: unknown): string | null {
  const n = String(v ?? "").replace(/\s+/g, " ").trim();
  const simples = n.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  return n.length < 2 || n.length > 80 || simples.length < 2 || NAO_E_NOME.test(simples) ? null : n;
}

export async function executar(deps: Deps, ctx: Contexto, nome: string, args: Linha): Promise<Linha> {
  const { banco } = deps;
  const idsServicos = () => {
    const ids = Array.isArray(args.servico_ids) ? args.servico_ids.map(String) : [];
    if (!ids.length || ids.some((i) => !ctx.servicos.some((s) => s.id === i))) throw new Recusa("Serviço inválido: use os ids da lista");
    return ids;
  };
  const barbeiro = () => {
    if (!args.barbeiro_id) return null;
    if (!ctx.barbeiros.some((b) => b.id === args.barbeiro_id)) throw new Recusa("Barbeiro inválido: use os ids da lista");
    return String(args.barbeiro_id);
  };
  const inicio = () => {
    const s = String(args.inicio ?? "");
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(s) || isNaN(Date.parse(s))) {
      throw new Recusa("Data e hora inválidas");
    }
    return new Date(s).toISOString();
  };
  const cliente = () => {
    if (!ctx.cliente) throw new Recusa("Cliente sem cadastro: pergunte o nome e use cadastrar_cliente");
    return ctx.cliente.id as string;
  };
  const meus = async () => {
    const linhas = await banco.listar("agendamentos", [
      ["barbearia_id", "eq", ctx.barbearia], ["cliente_id", "eq", cliente()],
      ["status", "in", ["agendado", "confirmado"]], ["inicio", "gt", deps.agora().toISOString()],
    ], { ordem: { coluna: "inicio" }, limite: 10 });
    const itens = linhas.length
      ? await banco.listar("agendamento_servicos", [["barbearia_id", "eq", ctx.barbearia], ["agendamento_id", "in", linhas.map((a) => a.id)]], { limite: 60 })
      : [];
    return linhas.map((a) => ({
      servico_ids: itens.filter((i) => i.agendamento_id === a.id).map((i) => i.servico_id as string),
      agendamento_id: a.id, quando: formatar(a.inicio, ctx.fuso), inicio: isoLocal(a.inicio, ctx.fuso), status: a.status,
      ...precoDoHorario(a),
      barbeiro: ctx.barbeiros.find((b) => b.id === a.barbeiro_id)?.nome ?? null,
    }));
  };
  const agendamento = async () => {
    const id = String(args.agendamento_id ?? "");
    if (!(await meus()).some((a) => a.agendamento_id === id)) throw new Recusa("Agendamento não encontrado para este cliente");
    return id;
  };
  const convite = () => {
    const c = ctx.convites.find((x) => x.tapa_furo_id === args.tapa_furo_id);
    if (!c) throw new Recusa("Não há convite de encaixe em aberto com esse id");
    return c.tapa_furo_id;
  };

  try {
    switch (nome) {
      case "ver_horarios": {
        const dia = String(args.dia ?? "");
        if (!/^\d{4}-\d\d-\d\d$/.test(dia)) throw new Recusa("Dia inválido");
        const ids = idsServicos();
        const linhas = await banco.rpc<Linha[]>("srv_horarios_livres", {
          p_barbearia: ctx.barbearia, p_unidade: ctx.unidade, p_servicos: ids, p_barbeiro: barbeiro(), p_dia: dia,
        });
        const noPeriodo = (l: Linha) => {
          if (!args.periodo) return true;
          const h = Number(isoLocal(l.inicio, ctx.fuso).slice(11, 13));
          return args.periodo === (h < 12 ? "manha" : h < 18 ? "tarde" : "noite");
        };
        const unicos = [...new Map(linhas.filter(noPeriodo).map((l) => [new Date(l.inicio).getTime(), l])).values()];
        const mostrar = async (l: Linha) => ({
          inicio: isoLocal(l.inicio, ctx.fuso), texto: formatar(l.inicio, ctx.fuso), barbeiro_id: l.barbeiro_id,
          barbeiro: ctx.barbeiros.find((b) => b.id === l.barbeiro_id)?.nome ?? null,
          ...await quantoFica(deps, ctx, ids, l.barbeiro_id, l.inicio),
        });
        // pediu uma hora: diz se ela está livre e sugere as 3 mais próximas (do dia todo, sem olhar o período)
        if (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(args.hora ?? ""))) {
          const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
          const quero = minutos(args.hora);
          const todos = [...new Map(linhas.map((l) => [new Date(l.inicio).getTime(), l])).values()]
            .map((l) => ({ l, longe: Math.abs(minutos(isoLocal(l.inicio, ctx.fuso).slice(11, 16)) - quero) }))
            .sort((a, b) => a.longe - b.longe);
          const exato = todos.find((x) => x.longe === 0);
          return {
            ok: true, hora_pedida: exato ? { livre: true, ...await mostrar(exato.l) } : { livre: false },
            horarios: await Promise.all(todos.filter((x) => x !== exato).slice(0, 3).map((x) => mostrar(x.l))),
          };
        }
        // começo, meio e fim do dia
        const escolhidos = unicos.length <= 3 ? unicos : [unicos[0], unicos[Math.floor(unicos.length / 2)], unicos[unicos.length - 1]];
        return {
          ok: true, horarios: await Promise.all(escolhidos.map(mostrar)),
          ...(unicos.length > 3 ? { aviso: `São só 3 sugestões de ${unicos.length} horários livres` } : {}),
        };
      }
      case "marcar": {
        const id = await banco.rpc<string>("srv_criar_agendamento", {
          p_barbearia: ctx.barbearia, p_unidade: ctx.unidade, p_cliente: cliente(), p_servicos: idsServicos(),
          p_barbeiro: barbeiro(), p_inicio: inicio(), p_barbeiro_escolhido: !!args.barbeiro_id, p_origem: "ia",
        });
        ctx.feitas.add("marcar");
        const a = await um(banco, "agendamentos", [["id", "eq", id], ["barbearia_id", "eq", ctx.barbearia]]);
        return {
          ok: true, agendamento_id: id, quando: a ? formatar(a.inicio, ctx.fuso) : null,
          barbeiro: ctx.barbeiros.find((b) => b.id === a?.barbeiro_id)?.nome ?? null,
          ...(a ? precoDoHorario(a) : {}),
        };
      }
      case "meus_horarios": {
        const lista = await meus();
        if (lista.length) ctx.viuHorarios = true;
        return { ok: true, horarios: lista };
      }
      case "remarcar":
        await banco.rpc("srv_remarcar_agendamento", {
          p_barbearia: ctx.barbearia, p_cliente: cliente(), p_agendamento: await agendamento(), p_inicio: inicio(), p_barbeiro: barbeiro(),
        });
        ctx.feitas.add("remarcar");
        // outro dia pode ter outro preço (promoção de terça, por exemplo)
        return { ok: true, ...(await meus()).find((a) => a.agendamento_id === String(args.agendamento_id)) };
      case "cancelar":
        await banco.rpc("srv_cancelar_agendamento", {
          p_barbearia: ctx.barbearia, p_cliente: cliente(), p_agendamento: await agendamento(),
          p_motivo: String(args.motivo ?? "cancelado pelo WhatsApp").slice(0, 200),
        });
        ctx.feitas.add("cancelar");
        return { ok: true };
      case "confirmar":
        await banco.rpc("srv_confirmar_agendamento", {
          p_barbearia: ctx.barbearia, p_cliente: cliente(), p_agendamento: await agendamento(),
        });
        ctx.feitas.add("confirmar");
        return { ok: true };
      case "precos":
        return { ok: true, servicos: ctx.servicos.map((s) => ({ id: s.id, nome: s.nome, preco: Number(s.preco), minutos: s.duracao_min })) };
      case "quanto_fica":
        return { ok: true, ...await quantoFica(deps, ctx, idsServicos(), barbeiro(), inicio()) };
      case "usar_premio": {
        const premio = String(args.premio_id ?? "");
        if (!UUID.test(premio)) throw new Recusa("Prêmio inválido: use o premio_id de premios_do_cliente");
        const id = await agendamento();
        await banco.rpc("srv_usar_premio", { p_barbearia: ctx.barbearia, p_cliente: cliente(), p_agendamento: id, p_premio: premio });
        return { ok: true, ...(await meus()).find((a) => a.agendamento_id === id) };
      }
      case "endereco_e_horario": {
        const u = await um(banco, "unidades", [["id", "eq", ctx.unidade], ["barbearia_id", "eq", ctx.barbearia]]);
        return { ok: true, endereco: u?.endereco ?? null, horario_funcionamento: u?.horario_funcionamento ?? null };
      }
      case "cadastrar_cliente": {
        const n = nomeDeCliente(args.nome);
        if (!n) throw new Recusa("Isso não é um nome. Pergunte o nome ao cliente");
        if (ctx.cliente) return { ok: true, ja_cadastrado: true };
        const id = await banco.rpc<string>("srv_criar_cliente", { p_barbearia: ctx.barbearia, p_nome: n, p_telefone: ctx.telefone });
        ctx.cliente = { id, nome: n };
        return { ok: true };
      }
      case "aceitar_encaixe": {
        const r = await banco.rpc<Linha>("reservar_tapa_furo", { p_barbearia: ctx.barbearia, p_tapa_furo: convite(), p_cliente: cliente() });
        if (r.resultado !== "reservado") return { ok: false, resultado: r.resultado, erro: "A vaga não foi reservada" };
        ctx.feitas.add("marcar");
        return { ok: true, resultado: "reservado" };
      }
      case "recusar_encaixe":
        await banco.rpc("recusar_tapa_furo", { p_barbearia: ctx.barbearia, p_tapa_furo: convite(), p_cliente: cliente() });
        return { ok: true };
      case "chamar_humano":
        ctx.chamarHumano = true;
        return { ok: true };
      default:
        throw new Recusa("Ferramenta desconhecida");
    }
  } catch (e) {
    if (e instanceof Recusa) return { ok: false, erro: e.message };
    // "raise exception" das nossas funções é mensagem de regra; o resto não vai para a IA
    if (e instanceof ErroBanco && e.codigo === "P0001") {
      ctx.falhas++;
      return { ok: false, erro: e.message };
    }
    ctx.falhas += 2;
    await registrarErro(banco, ctx.barbearia, "atendente", e, { ferramenta: nome });
    return { ok: false, erro: "Falha no sistema. Não foi feito. Use chamar_humano." };
  }
}
