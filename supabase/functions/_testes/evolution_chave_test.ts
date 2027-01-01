import { I, igual, mundo } from "./apoio.ts";
import { nomeDeCliente } from "../atendente/ferramentas.ts";
import { receberChave } from "../evolution-chave/logica.ts";
import { tratar } from "../atendente/index.ts";

Deno.test("chave da Evolution: só guarda a que o servidor aceita", async () => {
  const guardadas: unknown[] = [];
  let status = 200;
  const urls: string[] = [];
  const deps = {
    // deno-lint-ignore no-explicit-any
    banco: { rpc: (f: string, a: any) => { if (f === "srv_guardar_chave_evolution") guardadas.push(a.p_chave); return Promise.resolve(null); } } as any,
    urlEvolution: "https://wa.test/",
    buscar: ((u: string) => { urls.push(u); return Promise.resolve(new Response("[]", { status })); }) as typeof fetch,
  };
  const pedir = async (chave: unknown) => (await receberChave(new Request("https://x", { method: "POST", body: JSON.stringify({ chave }) }), deps)).status;
  igual(await pedir("curta"), 400);
  igual(await pedir({ a: 1 }), 400);
  igual(await pedir("com espaço no meio da chave"), 400);
  igual(urls.length, 0, "pedido ruim não chega ao servidor");
  status = 401;
  igual(await pedir("x".repeat(32)), 401);
  status = 302;
  igual(await pedir("x".repeat(32)), 502);
  igual(guardadas, []);
  status = 200;
  igual(await pedir("y".repeat(32)), 200);
  igual([guardadas, urls[0]], [["y".repeat(32)], "https://wa.test/instance/fetchInstances"]);
});

Deno.test({ name: "simulação interna exige o segredo da rotina", sanitizeOps: false, sanitizeResources: false, fn: async () => {
  const m = await mundo();
  try {
    const pedir = (segredo: string) => tratar(new Request("https://x", {
      method: "POST", headers: { "x-rotina-segredo": segredo, "x-fran-simular": "1" },
      body: JSON.stringify({ barbearia_id: I.A, mensagens: [{ de: "cliente", texto: "oi" }] }),
    }), m.deps);
    igual((await pedir("errado")).status, 401);
    igual((await pedir("rotina-de-teste")).status === 401, false);
  } finally { await m.db.close(); }
} });

Deno.test("saudação não vira nome de cliente", () => {
  igual(["bom dia", "Boa Noite!", "oi", "Oii", "cliente", "1", " "].map(nomeDeCliente), Array(7).fill(null));
  igual(["Pedro", "José da Silva", "Olavo", "Oiticica"].map(nomeDeCliente), ["Pedro", "José da Silva", "Olavo", "Oiticica"]);
});
