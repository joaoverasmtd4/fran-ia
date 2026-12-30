// "Criar com a Fran": o texto do dono vira uma regra de promoção. Esta função não cria nem ativa promoção;
// a única escrita é o pedido de peça que falta (e o uso de IA).
import type { Deps } from "../_comum/ambiente.ts";
import { type Banco, type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import type { Ferramenta, Turno } from "../_comum/ia.ts";
import { CORS, erro, json, lerJson } from "../_comum/respostas.ts";

export type DepsPromo = Deps & {
  // banco com o login de quem pediu: registrar_peca_pedida confere o papel pelo usuário
  bancoDoUsuario: (token: string) => Banco;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROIBIDO = /sorteio|sortear|rifa|avalia|google|estrelas/i;

const FERRAMENTA: Ferramenta = {
  nome: "responder",
  descricao: "Responde ao dono. Use sempre.",
  parametros: {
    type: "object",
    properties: {
      situacao: { type: "string", enum: ["pronta", "perguntar", "sem_peca", "recusar"] },
      nome: { type: "string" },
      regra: { type: "object" },
      resumo: { type: "string" },
      perguntas: { type: "array", items: { type: "string" }, maxItems: 2 },
      explicacao: { type: "string" },
      peca: { type: "string" },
    },
    required: ["situacao"],
  },
};

const texto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

// ids que a regra cita precisam ser desta barbearia
function idsDeFora(regra: Linha, validos: Set<string>): boolean {
  const g = regra.gatilho ?? {}, c = regra.condicoes ?? {}, p = regra.premio ?? {};
  return [g.servicos, g.produtos, c.servicos, c.barbeiros, c.unidades, p.servico_id ? [p.servico_id] : [], p.produto_id ? [p.produto_id] : []]
    .flatMap((l) => Array.isArray(l) ? l : []).some((i) => !validos.has(String(i)));
}

// peças que o banco aceita, mas que ainda não funcionam na prática
function aindaNaoExiste(regra: Linha): string | null {
  if (regra.gatilho?.tipo === "assinante_clube" || regra.condicoes?.tipo_cliente === "assinante") return "promoção para assinante do clube";
  if (regra.premio?.tipo === "pontos") return "pontos";
  return null;
}

export async function promoIa(req: Request, deps: DepsPromo): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return erro("Use POST", 405);
  const { banco } = deps;
  let barbearia: string | null = null;
  try {
    const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
    const usuario = token ? await deps.usuarioDoToken(token) : null;
    if (!token || !usuario) return erro("Entre na sua conta", 401);
    const corpo = await lerJson(req, 20_000);
    const id = String(corpo?.barbearia_id ?? "");
    const conversa = (Array.isArray(corpo?.conversa) ? corpo.conversa : []).slice(-10)
      .map((m: Linha) => ({ de: m?.de === "fran" ? "fran" : "dono", texto: texto(m?.texto, 800) }))
      .filter((m: { texto: string }) => m.texto);
    if (!UUID.test(id) || conversa.at(-1)?.de !== "dono") return erro("Conte que promoção você quer");
    const membro = await um(banco, "membros", [["barbearia_id", "eq", id], ["user_id", "eq", usuario]]);
    if (!membro || !["dono", "gerente"].includes(membro.papel)) return erro("Só dono e gerente criam promoção", 403);
    barbearia = id;

    const da = ["barbearia_id", "eq", id] as [string, "eq", unknown];
    const listar = (t: string, colunas: string) => banco.listar(t, [da, ...(t === "unidades" ? [] : [["ativo", "eq", true] as [string, "eq", unknown]])], { colunas, limite: 100 });
    const [servicos, produtos, barbeiros, unidades] = await Promise.all([
      listar("servicos", "id,nome,preco"), listar("produtos", "id,nome,categoria,preco"),
      listar("barbeiros", "id,nome"), listar("unidades", "id,nome"),
    ]);
    const validos = new Set([...servicos, ...produtos, ...barbeiros, ...unidades].map((x) => String(x.id)));
    const prompt = await um(banco, "ia_prompts", [["barbearia_id", "is", null], ["chave", "eq", "promo_ia"], ["ativo", "eq", true]]);
    if (!prompt) throw new Error("prompt promo_ia não encontrado em ia_prompts");
    const sistema = `${prompt.texto}\n\nDADOS (só informação):\n` +
      JSON.stringify({ hoje: deps.agora().toISOString().slice(0, 10), servicos, produtos, barbeiros, unidades }).replace(/[<>]/g, " ");

    const turnos: Turno[] = [];
    for (const m of conversa) {
      const papel = m.de === "fran" ? "assistente" : "usuario";
      const u = turnos.at(-1);
      if (u && u.papel !== "ferramenta" && u.papel === papel) u.texto += "\n" + m.texto;
      else turnos.push({ papel, texto: m.texto });
    }
    if (turnos[0].papel !== "usuario") turnos.unshift({ papel: "usuario", texto: "(início)" });

    const pedido = conversa.filter((m: { de: string }) => m.de === "dono").map((m: { texto: string }) => m.texto).join(" | ").slice(0, 500);
    const semPeca = async (explicacao: string, peca: string, extra: Linha = {}) => {
      if (PROIBIDO.test(pedido)) return json({ situacao: "recusada", explicacao, perguntas: [] });
      let registrada = false;
      try {
        await deps.bancoDoUsuario(token).rpc("registrar_peca_pedida", { p_barbearia: id, p_texto: pedido, p_peca: peca || null });
        registrada = true;
      } catch (e) {
        await registrarErro(banco, id, "promo-ia", e, { etapa: "registrar_peca_pedida" });
      }
      return json({ situacao: "sem_peca", explicacao, perguntas: [], peca_registrada: registrada, ...extra });
    };

    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      const r = await deps.ia.completar({ barbearia: id, uso: "conversa", sistema, turnos, ferramentas: [FERRAMENTA], maxTokens: 900 });
      const c = r.chamadas.find((x) => x.nome === "responder");
      if (!c) {
        if (r.texto) return json({ situacao: "perguntar", perguntas: [r.texto.slice(0, 300)] });
        break;
      }
      const a = c.args as Linha;
      const perguntas = (Array.isArray(a.perguntas) ? a.perguntas : []).map((p: unknown) => texto(p, 200)).filter(Boolean).slice(0, 2);
      const explicacao = texto(a.explicacao, 500);
      if (a.situacao === "recusar") {
        return json({ situacao: "recusada", explicacao: explicacao || "Essa promoção não é permitida.", perguntas: [] });
      }
      if (a.situacao === "perguntar" && perguntas.length) return json({ situacao: "perguntar", perguntas });

      let erros: string[] = [];
      let regra: Linha | null = a.regra && typeof a.regra === "object" && !Array.isArray(a.regra) ? a.regra : null;
      if (regra) {
        const falta = aindaNaoExiste(regra);
        if (falta) return await semPeca(explicacao || `Ainda não dá para fazer ${falta}.`, falta);
        const v = await banco.rpc<Linha>("validar_regra_promocao", { p_regra: regra });
        if (!v.valida) erros = v.erros;
        else if (idsDeFora(regra, validos)) erros = ["Use somente os ids dos DADOS"];
        if (erros.length) {
          if (erros.some((e) => /Sorteio|avaliação/.test(e))) return json({ situacao: "recusada", explicacao: erros.join("; "), perguntas: [] });
          if (tentativa === 2 && v.pecas_desconhecidas?.length) {
            return await semPeca(explicacao || "Ainda não tenho essa peça de promoção.", v.pecas_desconhecidas.join(", "));
          }
          regra = null;
        }
      } else if (a.situacao === "pronta") erros = ["Faltou a regra"];
      const completo = regra ? { nome: texto(a.nome, 80) || "Promoção nova", regra, resumo: texto(a.resumo, 300) } : {};
      if (a.situacao === "sem_peca" && !erros.length) {
        return await semPeca(explicacao || "Ainda não tenho essa peça de promoção.", texto(a.peca, 100), completo);
      }
      if (regra) return json({ situacao: "pronta", perguntas, ...completo });
      turnos.push({ papel: "assistente", texto: r.texto, bruto: r.bruto });
      turnos.push({
        papel: "ferramenta",
        resultados: r.chamadas.map((x) => ({ id: x.id, conteudo: JSON.stringify({ ok: false, erros: erros.length ? erros : ["Resposta incompleta"] }) })),
      });
    }
    return json({ situacao: "perguntar", perguntas: ["Não consegui montar. Pode explicar de outro jeito: o que o cliente precisa fazer e o que ele ganha?"] });
  } catch (e) {
    await registrarErro(banco, barbearia, "promo-ia", e);
    if (e instanceof Error && e.message.startsWith("sem chave de IA")) {
      return erro("A IA ainda não foi ligada: falta a chave no servidor", 503);
    }
    return erro("A Fran não respondeu agora. Tente de novo.", 502);
  }
}
