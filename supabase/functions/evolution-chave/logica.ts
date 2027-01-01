// O servidor de WhatsApp da Fran entrega a própria chave; ela vai direto para o Vault e ninguém a vê.
// Não precisa de senha: só entra a chave que o endereço fixo do nosso servidor aceitar, e quem a tem já manda nele.
import type { Banco } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { erro, json, lerJson } from "../_comum/respostas.ts";

export interface DepsChave { banco: Banco; urlEvolution: string; buscar?: typeof fetch }

export async function receberChave(req: Request, { banco, urlEvolution, buscar = fetch }: DepsChave): Promise<Response> {
  if (req.method !== "POST") return erro("Use POST", 405);
  const chave = (await lerJson(req, 1000))?.chave;
  if (typeof chave !== "string" || !/^[\x21-\x7e]{16,200}$/.test(chave)) return erro("Pedido inválido");
  if (!urlEvolution.startsWith("https://")) return erro("Servidor do WhatsApp sem endereço", 503);
  try {
    const r = await buscar(`${urlEvolution.replace(/\/+$/, "")}/instance/fetchInstances`, {
      headers: { apikey: chave }, redirect: "manual", signal: AbortSignal.timeout(15000),
    });
    await r.body?.cancel();
    if (r.status === 401 || r.status === 403) return erro("Não autorizado", 401);
    if (r.status !== 200) return erro("O servidor do WhatsApp não respondeu", 502);
    await banco.rpc("srv_guardar_chave_evolution", { p_chave: chave });
    return json({ ok: true });
  } catch (e) {
    await registrarErro(banco, null, "evolution-chave", e);
    return erro("Não consegui guardar agora", 502);
  }
}
