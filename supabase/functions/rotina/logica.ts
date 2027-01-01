// Tarefas do cron. A proteção contra execução dupla mora no banco (skip locked e chave única).
import type { Deps } from "../_comum/ambiente.ts";
import { type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { erro, json, lerJson } from "../_comum/respostas.ts";
import { segredoConfere } from "../_comum/segredo.ts";
import { lerConversas } from "./leituras.ts";

export async function enviarFila(deps: Deps) {
  const itens = await deps.banco.rpc<Linha[]>("pegar_lote_envio", { p_limite: 10 });
  let enviados = 0, falhas = 0;
  await Promise.all(itens.map(async (i) => {
    let waId: string | null;
    try {
      waId = await deps.evo.enviarTexto(i.instancia, i.telefone, i.texto, 1200 + Math.floor(Math.random() * 2300));
    } catch (e) {
      falhas++;
      await registrarErro(deps.banco, i.barbearia_id, "rotina", e, { fila_id: i.id });
      await deps.banco.rpc("marcar_falha", { p_id: i.id, p_erro: e instanceof Error ? e.message.slice(0, 200) : "falha" })
        .catch((f) => registrarErro(deps.banco, i.barbearia_id, "rotina", f, { fila_id: i.id }));
      return;
    }
    enviados++;
    // já saiu: falha ao marcar nunca vira marcar_falha (reenviaria na hora)
    for (let t = 1; t <= 2; t++) {
      try {
        await deps.banco.rpc("marcar_enviado", { p_id: i.id, p_wa_id: waId });
        return;
      } catch (e) {
        if (t === 2) await registrarErro(deps.banco, i.barbearia_id, "rotina", e, { fila_id: i.id, etapa: "marcar_enviado" });
      }
    }
  }));
  return { enviados, falhas };
}

// "indefinido" no modo só barbearia: 3 minutos sem nada novo vira "aguardando você"
export async function indefinidos(deps: Deps) {
  const agora = deps.agora().getTime();
  const conversas = await deps.banco.listar("conversas", [
    ["classificacao", "eq", "indefinido"], ["aguardando_humano", "eq", false], ["contato_pessoal", "eq", false],
    ["ultima_mensagem_em", "lt", new Date(agora - 180_000).toISOString()],
    ["ultima_mensagem_em", "gt", new Date(agora - 86_400_000).toISOString()],
  ], { limite: 100 });
  let marcadas = 0;
  for (const c of conversas) {
    if (c.ia_pausada_ate && new Date(c.ia_pausada_ate).getTime() > agora) continue;
    const x = await um(deps.banco, "conexoes_whatsapp", [["id", "eq", c.conexao_id]]);
    if (x?.modo_ia !== "so_barbearia") continue;
    const m = await um(deps.banco, "mensagens", [["conversa_id", "eq", c.id]], { ordem: { coluna: "criado_em", desc: true } });
    if (m?.direcao !== "entrada") continue;
    await deps.banco.atualizar("conversas", [["id", "eq", c.id], ["classificacao", "eq", "indefinido"]], { aguardando_humano: true });
    marcadas++;
  }
  return { marcadas };
}

const RPC: Record<string, string> = {
  tapa_furo: "processar_tapa_furos",
  lembretes: "enfileirar_lembretes",
  pos_corte: "enfileirar_pos_corte",
  retornos: "enfileirar_retornos",
  ciclos: "recalcular_ciclos",
  resumos: "enfileirar_resumos",
  promocoes: "enfileirar_promocoes",
  leituras_dia: "srv_leituras_do_dia",
};

export async function rotina(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== "POST") return erro("Use POST", 405);
  if (!await segredoConfere(req.headers.get("x-rotina-segredo"), deps.segredoRotina)) return erro("Não autorizado", 401);
  const tarefa = String((await lerJson(req, 1000))?.tarefa ?? "");
  const conhecida = tarefa === "enviar_fila" || tarefa === "indefinidos" || tarefa === "leituras" || Object.hasOwn(RPC, tarefa);
  if (!conhecida) return erro("Tarefa desconhecida");
  try {
    if (tarefa === "enviar_fila") return json({ tarefa, ...await enviarFila(deps) });
    if (tarefa === "indefinidos") return json({ tarefa, ...await indefinidos(deps) });
    if (tarefa === "leituras") return json({ tarefa, ...await lerConversas(deps) });
    return json({ tarefa, quantidade: await deps.banco.rpc<number>(RPC[tarefa]) });
  } catch (e) {
    // erro da tarefa inteira não tem barbearia: fica no log da função
    await registrarErro(deps.banco, null, "rotina", e, { tarefa });
    return erro("Falha na tarefa", 500);
  }
}
