// "Converse com a Fran": o mesmo prompt, as mesmas ferramentas e o mesmo laço, sem WhatsApp e sem gravar.
// Só as ferramentas de LEITURA chegam ao banco; todo o resto é respondido aqui.
import type { Deps } from "../_comum/ambiente.ts";
import { ErroBanco, type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { CORS, erro, json, lerJson } from "../_comum/respostas.ts";
import { type Contexto, executar, formatar, isoLocal, nomeDeCliente, quantoFica } from "./ferramentas.ts";
import { conversar, montarSistema, PASSAGEM, turnosDe } from "./logica.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEITURA = new Set(["ver_horarios", "precos", "quanto_fica", "endereco_e_horario"]);

interface Horario { agendamento_id: string; inicio: string; barbeiro_id: string | null; servico_ids: string[]; status: string }
interface Estado { nome: string | null; horarios: Horario[] }

// o estado volta do navegador: só entra o que tem a forma certa
function lerEstado(v: unknown): Estado {
  const e = (v ?? {}) as Linha;
  const horarios = (Array.isArray(e.horarios) ? e.horarios : []).slice(0, 10)
    .filter((h: Linha) => /^sim-\d+$/.test(h?.agendamento_id) && !isNaN(Date.parse(h?.inicio)))
    .map((h: Linha) => ({
      agendamento_id: String(h.agendamento_id), inicio: new Date(h.inicio).toISOString(),
      barbeiro_id: UUID.test(h.barbeiro_id) ? String(h.barbeiro_id) : null,
      servico_ids: (Array.isArray(h.servico_ids) ? h.servico_ids : []).filter((i: string) => UUID.test(i)),
      status: h.status === "confirmado" ? "confirmado" : "agendado",
    }));
  const nome = typeof e.nome === "string" ? e.nome.replace(/[<>\s]+/g, " ").trim().slice(0, 80) : "";
  return { nome: nome || null, horarios };
}

function ferramentas(estado: Estado, acoes: string[]): typeof executar {
  return async (deps, ctx, nome, args) => {
    if (LEITURA.has(nome)) return await executar(deps, ctx, nome, args);
    const nao = (mensagem: string) => ({ ok: false, erro: mensagem });
    const barbeiro = (id: unknown) => ctx.barbeiros.find((b) => b.id === id)?.nome ?? null;
    const achar = () => estado.horarios.find((h) => h.agendamento_id === args.agendamento_id);
    // confere no banco (só leitura) se o horário está mesmo livre
    const livre = async (servicos: string[], quando: unknown, quem: string | null) => {
      const t = Date.parse(String(quando));
      if (isNaN(t)) return null;
      const linhas = await deps.banco.rpc<Linha[]>("srv_horarios_livres", {
        p_barbearia: ctx.barbearia, p_unidade: ctx.unidade, p_servicos: servicos, p_barbeiro: quem,
        p_dia: isoLocal(new Date(t), ctx.fuso).slice(0, 10),
      });
      const ocupado = estado.horarios.some((h) => Date.parse(h.inicio) === t);
      return ocupado ? null : linhas.find((l) => Date.parse(l.inicio) === t) ?? null;
    };
    const servicosDe = () => {
      const ids = Array.isArray(args.servico_ids) ? args.servico_ids.map(String) : [];
      return ids.length && ids.every((i) => ctx.servicos.some((s) => s.id === i)) ? ids : null;
    };
    const quem = args.barbeiro_id ? String(args.barbeiro_id) : null;
    if (quem && !ctx.barbeiros.some((b) => b.id === quem)) return nao("Barbeiro inválido: use os ids da lista");
    try {
      switch (nome) {
        case "cadastrar_cliente": {
          const n = nomeDeCliente(args.nome);
          if (!n) return nao("Isso não é um nome. Pergunte o nome ao cliente");
          estado.nome = n;
          ctx.cliente = { id: "simulado", nome: n };
          acoes.push(`Cadastraria o cliente ${n}`);
          return { ok: true };
        }
        case "marcar": {
          if (!ctx.cliente) return nao("Cliente sem cadastro: pergunte o nome e use cadastrar_cliente");
          const servicos = servicosDe();
          if (!servicos) return nao("Serviço inválido: use os ids da lista");
          const vaga = await livre(servicos, args.inicio, quem);
          if (!vaga) return nao("Esse horário não está livre");
          const h = {
            agendamento_id: `sim-${estado.horarios.length + 1}`, inicio: new Date(vaga.inicio).toISOString(),
            barbeiro_id: vaga.barbeiro_id, servico_ids: servicos, status: "agendado",
          };
          estado.horarios.push(h);
          ctx.feitas.add("marcar");
          const quando = formatar(h.inicio, ctx.fuso);
          acoes.push(`Marcaria ${quando} com ${barbeiro(h.barbeiro_id) ?? "um barbeiro"}`);
          return {
            ok: true, agendamento_id: h.agendamento_id, quando, barbeiro: barbeiro(h.barbeiro_id),
            ...await quantoFica(deps, ctx, servicos, h.barbeiro_id, h.inicio),
          };
        }
        case "meus_horarios": {
          if (estado.horarios.length) ctx.viuHorarios = true;
          return {
            ok: true,
            horarios: await Promise.all(estado.horarios.map(async (h) => ({
              agendamento_id: h.agendamento_id, quando: formatar(h.inicio, ctx.fuso),
              servico_ids: h.servico_ids, inicio: isoLocal(h.inicio, ctx.fuso), status: h.status, barbeiro: barbeiro(h.barbeiro_id),
              ...await quantoFica(deps, ctx, h.servico_ids, h.barbeiro_id, h.inicio),
            }))),
          };
        }
        case "remarcar": {
          const h = achar();
          if (!h) return nao("Agendamento não encontrado para este cliente");
          const vaga = await livre(h.servico_ids, args.inicio, quem ?? h.barbeiro_id);
          if (!vaga) return nao("Esse horário não está livre");
          h.inicio = new Date(vaga.inicio).toISOString();
          h.barbeiro_id = vaga.barbeiro_id;
          ctx.feitas.add("remarcar");
          acoes.push(`Remarcaria para ${formatar(h.inicio, ctx.fuso)}`);
          return { ok: true, ...await quantoFica(deps, ctx, h.servico_ids, h.barbeiro_id, h.inicio) };
        }
        case "cancelar":
        case "confirmar": {
          const h = achar();
          if (!h) return nao("Agendamento não encontrado para este cliente");
          if (nome === "cancelar") estado.horarios.splice(estado.horarios.indexOf(h), 1);
          else h.status = "confirmado";
          ctx.feitas.add(nome);
          acoes.push(`${nome === "cancelar" ? "Cancelaria" : "Confirmaria"} o horário de ${formatar(h.inicio, ctx.fuso)}`);
          return { ok: true };
        }
        case "chamar_humano":
          ctx.chamarHumano = true;
          return { ok: true };
        default:
          return nao("Não disponível na simulação");
      }
    } catch (e) {
      ctx.falhas++;
      if (e instanceof ErroBanco && e.codigo === "P0001") return nao(e.message);
      await registrarErro(deps.banco, ctx.barbearia, "atendente-simulacao", e, { ferramenta: nome });
      return nao("Falha no sistema. Não foi feito.");
    }
  };
}

// interno: teste feito pelo banco, já autorizado pelo segredo da rotina
export async function simular(req: Request, deps: Deps, interno = false): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const { banco } = deps;
  let barbearia: string | null = null;
  try {
    const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
    const usuario = interno ? "interno" : token ? await deps.usuarioDoToken(token) : null;
    if (!usuario) return erro("Não autorizado", 401);
    const corpo = await lerJson(req, 30_000);
    const id = String(corpo?.barbearia_id ?? "");
    const msgs = (Array.isArray(corpo?.mensagens) ? corpo.mensagens : []).slice(-20)
      .map((m: Linha) => ({ direcao: m?.de === "fran" ? "saida" : "entrada", tipo: "texto", texto: String(m?.texto ?? "").slice(0, 1000) }));
    if (!UUID.test(id) || msgs.at(-1)?.direcao !== "entrada" || !msgs.at(-1)!.texto.trim()) return erro("Pedido inválido");
    if (!interno) {
      const membro = await um(banco, "membros", [["barbearia_id", "eq", id], ["user_id", "eq", usuario]]);
      if (!membro || !["dono", "gerente"].includes(membro.papel)) return erro("Seu perfil não permite esta ação", 403);
    }
    barbearia = id;

    const da = ["barbearia_id", "eq", id] as [string, "eq", unknown];
    const casa = (await um(banco, "barbearias", [["id", "eq", id]]))!;
    const unidade = await um(banco, "unidades", [da], { ordem: { coluna: "criado_em" } });
    if (!unidade) return erro("Cadastre a unidade antes de simular");
    const iaConfig = await um(banco, "ia_config", [da]);
    const servicos = await banco.listar("servicos", [da, ["ativo", "eq", true]], { ordem: { coluna: "ordem" }, limite: 60 });
    const barbeiros = await banco.listar("barbeiros", [da, ["ativo", "eq", true]], { limite: 30 });
    const estado = lerEstado(corpo!.estado);
    const fuso = casa.fuso;
    const ctx: Contexto = {
      barbearia: id, unidade: unidade.id, fuso, telefone: "", cliente: estado.nome ? { id: "simulado", nome: estado.nome } : null,
      servicos, barbeiros, convites: [], feitas: new Set(), falhas: 0, viuHorarios: false, chamarHumano: false,
    };
    const agora = deps.agora();
    const sistema = await montarSistema(deps, id, casa.nome, iaConfig, {
      barbearia: casa.nome, agora: formatar(agora, fuso), agora_iso: isoLocal(agora, fuso),
      tom: iaConfig?.tom, jeito_de_falar: iaConfig?.jeito_de_falar, regras_da_barbearia: iaConfig?.regras, assunto: "barbearia",
      cliente: estado.nome ? { nome: estado.nome } : "sem cadastro",
      promocoes: await banco.rpc<Linha>("srv_promocoes", { p_barbearia: id, p_cliente: null }),
      servicos: servicos.map((s) => ({ id: s.id, nome: s.nome, preco: Number(s.preco), minutos: s.duracao_min })),
      barbeiros: barbeiros.map((b) => ({ id: b.id, nome: b.nome })),
      convites_de_encaixe_em_aberto: [],
    });
    const acoes: string[] = [];
    let texto = await conversar(deps, ctx, sistema, turnosDe(msgs), ferramentas(estado, acoes));
    if (!texto) {
      ctx.chamarHumano = true;
      texto = PASSAGEM;
    }
    if (ctx.chamarHumano) acoes.push("Chamaria você na conversa");
    return json({ simulacao: true, texto: texto.slice(0, 1500), acoes, estado });
  } catch (e) {
    await registrarErro(banco, barbearia, "atendente-simulacao", e);
    if (e instanceof Error && e.message.startsWith("sem chave de IA")) {
      return erro("A IA ainda não foi ligada: falta a chave no servidor", 503);
    }
    return erro("A Fran não respondeu agora. Tente de novo.", 502);
  }
}
