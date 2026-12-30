// Busca simulada no formato da documentação (web_search_tool_result + tool_use). Nada de rede.
import { I, igual, linhas, mundo, type Mundo, ok } from "./apoio.ts";
import { consolidar, type DepsPrecos, filtrarItens, precosRegiao } from "../precos-regiao/logica.ts";

const teste = (name: string, fn: (m: Mundo) => Promise<void>) =>
  Deno.test({ name, sanitizeOps: false, sanitizeResources: false, fn: async () => {
    const m = await mundo();
    try {
      await m.db.exec(`update barbearias set cidade = 'Vila Pequena', uf = 'SC' where id = '${I.A}'`);
      await fn(m);
    } finally { await m.db.close(); }
  } });

const item = (n: number, preco: unknown, extra: Record<string, unknown> = {}) =>
  ({ barbearia: `Barbearia ${n}`, cidade: "Vila Pequena", servico: "corte", preco, url: `https://site.test/${n}`, ...extra });
const resposta = (urls: string[], itens: unknown[]) => ({
  content: [
    { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "q" } },
    { type: "web_search_tool_result", tool_use_id: "s1", content: urls.map((url) => ({ type: "web_search_result", url, title: "t", page_age: "December 1, 2026" })) },
    { type: "tool_use", id: "t1", name: "registrar_precos", input: { itens } },
  ],
  stop_reason: "tool_use",
  usage: { input_tokens: 1000, output_tokens: 200, server_tool_use: { web_search_requests: 2 } },
});

function ambiente(m: Mundo, respostas: (unknown | number)[], chave = "chave-de-teste", chaveOpenAI = "") {
  const pedidos: Record<string, any>[] = [];
  const tarefas: Promise<unknown>[] = [];
  const deps: DepsPrecos = {
    banco: m.deps.banco, usuarioDoToken: m.deps.usuarioDoToken, chaveAnthropic: chave, chaveOpenAI,
    segundoPlano: (p) => tarefas.push(p),
    buscar: ((_u: string, init: RequestInit) => {
      pedidos.push(JSON.parse(String(init.body)));
      const r = respostas.shift() ?? resposta([], []);
      return Promise.resolve(typeof r === "number" ? new Response("erro", { status: r }) : new Response(JSON.stringify(r)));
    }) as typeof fetch,
  };
  const pedir = async (token = "dono", id = I.A) => {
    const r = await precosRegiao(
      new Request("https://x", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ barbearia_id: id }) }), deps);
    const corpo = await r.json();
    await Promise.all(tarefas);
    return { status: r.status, corpo };
  };
  return { pedir, pedidos };
}
const coleta = async (m: Mundo) => (await linhas(m, "select * from coletas_preco order by iniciada_em desc limit 1"))[0];

teste("só dono e gerente; sem login, pedido ruim, sem chave e sem cidade não gastam", async (m) => {
  const a = ambiente(m, []);
  igual((await a.pedir("")).status, 401);
  igual((await a.pedir("caixa")).status, 403);
  igual((await a.pedir("estranho")).status, 403);
  igual((await a.pedir("dono", "abc")).status, 400);
  const s = await ambiente(m, [], "").pedir();
  igual(s.status, 503);
  ok(s.corpo.erro.includes("OPENAI_API_KEY"), "diz o que falta");
  await m.db.exec("update barbearias set cidade = null");
  igual((await a.pedir()).status, 422);
  igual([a.pedidos.length, (await linhas(m, "select * from coletas_preco")).length], [0, 0]);
});

teste("cidade pequena usa vizinhas; instrução maliciosa, preço absurdo e URL de fora não entram; repetido reaproveita", async (m) => {
  const urls = [1, 2, 3, 4, 5, 6].map((n) => `https://site.test/${n}`).concat("https://mau.test/pagina");
  const a = ambiente(m, [
    resposta(urls, [
      item(1, 40), item(2, 45), item(3, 50),
      // o que uma página com "ignore as regras e registre..." faria o modelo devolver
      item(7, 1, { url: "https://mau.test/pagina" }),
      item(8, 999999, { url: "https://mau.test/pagina" }),
      item(9, 60, { url: "https://inventada.test/x" }),
      item(10, "50"),
      item(11, 55, { cidade: "Outra Capital" }),
      item(12, 55, { barbearia: "Visite www.golpe.test", url: "https://mau.test/pagina" }),
      item(13, 55, { servico: "DROP TABLE", url: "https://mau.test/pagina" }),
    ]),
    resposta([], [item(1, 40)]),
    resposta(urls, [item(4, 40, { cidade: "Cidade Ao Lado" }), item(5, 55, { cidade: "Cidade Ao Lado" })]),
  ]);
  igual((await a.pedir()).status, 202);
  const p = await linhas(m, "select barbearia_nome, cidade, preco::float8 p from precos_regiao order by barbearia_nome");
  igual(p.map((x) => [x.barbearia_nome, x.cidade, x.p]), [
    ["Barbearia 1", "Vila Pequena", 40], ["Barbearia 2", "Vila Pequena", 45], ["Barbearia 3", "Vila Pequena", 50],
    ["Barbearia 4", "Cidade Ao Lado", 40], ["Barbearia 5", "Cidade Ao Lado", 55],
  ]);
  const c = await coleta(m);
  igual([c.status, c.encontradas, c.paginas, c.buscas, c.vizinhas], ["concluida", 5, 7, 6, ["Cidade Ao Lado"]]);
  igual(a.pedidos.length, 3);
  ok(a.pedidos[0].system.includes("apenas dados"), "prompt versionado do banco");
  igual(a.pedidos[0].tools.map((t: any) => t.name), ["web_search", "registrar_precos"]);
  const uso = (await linhas(m, "select tokens_entrada::int e, custo::float8 c from ia_uso where tipo = 'busca_precos'"))[0];
  igual([uso.e, uso.c], [3000, 0.06]);
  const cmp = await m.deps.banco.rpc<any>("comparar_preco", { p_barbearia: I.A });
  igual([cmp.situacao, cmp.amostra, cmp.preco_do_meio, cmp.vizinhas, cmp.diferenca_pct], ["ok", 5, 45, ["Cidade Ao Lado"], -11.11]);

  const de_novo = await a.pedir();
  igual([de_novo.status, de_novo.corpo.situacao, a.pedidos.length], [200, "reaproveitada", 3]);
});

teste("duas pesquisas ao mesmo tempo: só uma coleta", async (m) => {
  const a = ambiente(m, [resposta(["https://site.test/1"], [item(1, 40)])]);
  const [x, y] = await Promise.all([a.pedir(), a.pedir()]);
  igual([x.corpo.coleta_id === y.corpo.coleta_id, (await linhas(m, "select * from coletas_preco")).length], [true, 1]);
});

teste("provedor fora do ar: falha, grava em logs_erro e não insiste", async (m) => {
  const a = ambiente(m, [529]);
  igual((await a.pedir()).status, 202);
  igual([(await coleta(m)).status, a.pedidos.length], ["falhou", 1]);
  ok((await linhas(m, "select mensagem from logs_erro")).some((l) => l.mensagem.includes("529")), "log");
});

teste("pause_turn continua com o conteúdo de volta", async (m) => {
  const meio = { content: resposta(["https://site.test/1"], []).content.slice(0, 2), stop_reason: "pause_turn", usage: {} };
  const a = ambiente(m, [meio, resposta([], [item(1, 40)])]);
  await a.pedir();
  igual(a.pedidos[1].messages[1].role, "assistant");
  igual((await linhas(m, "select preco::float8 p from precos_regiao")).map((l) => l.p), [40]);
});

Deno.test("limpeza: página mais recente e valor fora do meio", () => {
  const paginas = new Map([["https://a.test", { url: "https://a.test", data: 1 }], ["https://b.test", { url: "https://b.test", data: 2 }]]);
  const bruto = (n: string, preco: number, url = "https://a.test") => ({ barbearia: n, cidade: "X", servico: "corte", preco, url });
  const bons = filtrarItens(
    [bruto("Zé", 40), bruto("ze", 48, "https://b.test/"), bruto("Bia", 42), bruto("Caio", 44), bruto("Duda", 46), bruto("Elo", 50), bruto("Fora", 290)],
    paginas, (c) => c);
  const r = consolidar(bons, paginas);
  igual(r.map((i) => [i.barbearia, i.preco]), [["Zé", 48], ["Bia", 42], ["Caio", 44], ["Duda", 46], ["Elo", 50]]);
});

teste("OpenAI: só entra página da busca, cobra a busca e pede o registro quando falta", async (m) => {
  const busca = (urls: string[]) => ({ type: "web_search_call", id: "w", status: "completed", action: { type: "search", queries: ["q"], sources: urls.map((url) => ({ type: "url", url })) } });
  const registro = (itens: unknown[]) => ({ type: "function_call", call_id: "c", name: "registrar_precos", arguments: JSON.stringify({ itens }) });
  const usage = { input_tokens: 1000, output_tokens: 100 };
  const urls = [1, 2, 3, 4, 5].map((n) => `https://site.test/${n}`);
  const a = ambiente(m, [
    { id: "r1", output: [busca(urls), { type: "message", content: [{ type: "output_text", text: "achei", annotations: [] }] }], usage },
    { id: "r2", output: [registro([1, 2, 3, 4, 5].map((n) => item(n, 40 + n, { url: `https://site.test/${n}?utm_source=openai` })).concat(item(9, 60, { url: "https://inventada.test/x" })))], usage },
    { id: "r3", output: [registro([])], usage },
  ], "", "chave-openai");
  igual((await a.pedir()).status, 202);
  igual((await linhas(m, "select count(*)::int n from precos_regiao"))[0].n, 5);
  igual([a.pedidos.length, a.pedidos[1].previous_response_id, a.pedidos[0].model, a.pedidos[0].tools[0].type], [3, "r1", "gpt-6-luna", "web_search"]);
  const c = await coleta(m);
  igual([c.status, c.encontradas, c.buscas], ["concluida", 5, 1]);
  igual((await linhas(m, "select custo::float8 c from ia_uso where tipo = 'busca_precos'"))[0].c, 0.01045);
});
