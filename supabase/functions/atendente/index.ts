// Reprocessa uma conversa (chamada interna, com o segredo da rotina) e atende o simulador da tela.
// O caminho normal de atendimento é via whatsapp-entrada.
import { type Deps, depsDoAmbiente } from "../_comum/ambiente.ts";
import { um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { erro, json, lerJson } from "../_comum/respostas.ts";
import { segredoConfere } from "../_comum/segredo.ts";
import { atender } from "./logica.ts";
import { simular } from "./simulacao.ts";

export async function tratar(req: Request, deps: Deps): Promise<Response> {
  // sem o segredo da rotina só existe o simulador da tela, que exige login de dono ou gerente
  if (req.method === "OPTIONS" || (req.method === "POST" && !req.headers.has("x-rotina-segredo") && req.headers.has("authorization"))) {
    return await simular(req, deps);
  }
  if (req.method !== "POST") return erro("Use POST", 405);
  if (!await segredoConfere(req.headers.get("x-rotina-segredo"), deps.segredoRotina)) return erro("Não autorizado", 401);
  if (req.headers.get("x-fran-simular") === "1") return await simular(req, deps, true);
  const corpo = await lerJson(req, 10_000);
  const barbearia = String(corpo?.barbearia_id ?? ""), conversa = String(corpo?.conversa_id ?? "");
  if (!barbearia || !conversa) return erro("Informe barbearia_id e conversa_id");
  try {
    const m = await um(deps.banco, "mensagens", [["barbearia_id", "eq", barbearia], ["conversa_id", "eq", conversa], ["direcao", "eq", "entrada"]], {
      ordem: { coluna: "criado_em", desc: true },
    });
    if (!m) return erro("Conversa sem mensagem", 404);
    return json({ resultado: await atender(deps, barbearia, conversa, m.id) });
  } catch (e) {
    await registrarErro(deps.banco, barbearia, "atendente", e);
    return erro("Falha ao atender", 500);
  }
}

Deno.serve(async (req) => tratar(req, await depsDoAmbiente()));
