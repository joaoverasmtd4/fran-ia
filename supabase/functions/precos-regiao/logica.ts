// Pesquisa de preços da cidade com busca na web: OpenAI (Responses API, web_search) ou Anthropic.
// OpenAI conferida em developers.openai.com/api/docs/guides/tools-web-search (30/12/2026), US$ 10 por 1.000 buscas.
// Ferramenta conferida em platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool (30/12/2026):
// web_search_20250305 (busca direta, resultados com url e page_age), pause_turn, US$ 10 por 1.000 buscas.
// O que vem das páginas é só dado: o modelo não tem ferramenta que aja, e cada item é conferido aqui.
import { type Banco, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { PRECOS_OPENAI } from "../_comum/ia.ts";
import { CORS, erro, json, lerJson } from "../_comum/respostas.ts";

export interface DepsPrecos {
  banco: Banco;
  usuarioDoToken: (token: string) => Promise<string | null>;
  chaveAnthropic: string;
  chaveOpenAI?: string;
  modelo?: string;
  precos?: Record<string, { entrada: number; saida: number }>;
  segundoPlano: (p: Promise<unknown>) => void;
  buscar?: typeof fetch;
  agora?: () => number;
}

const MODELO = "claude-haiku-5-5";
const MODELO_OPENAI = "gpt-6-luna";
const CUSTO_BUSCA = 10 / 1000; // US$ por busca (documentação oficial, 30/12/2026)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Só trava de absurdo (erro de leitura ou página forjada). Não é preço de mercado e nunca aparece na tela.
const LIMITES: Record<string, [number, number]> = {
  corte: [15, 300], barba: [10, 250], corte_barba: [30, 500], sobrancelha: [5, 150], pezinho: [5, 100], pigmentacao: [10, 300],
};

export interface Item { barbearia: string; cidade: string; bairro: string | null; servico: string; preco: number; url: string }
type Paginas = Map<string, { url: string; data: number }>;

// deno-lint-ignore no-control-regex
const limpo = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
export const dobrar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

export function chaveUrl(u: unknown): string | null {
  try {
    const x = new URL(String(u));
    if (x.protocol !== "https:" && x.protocol !== "http:") return null;
    x.hash = "";
    if (x.searchParams.get("utm_source") === "openai") x.searchParams.delete("utm_source");
    return x.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}

// Um item só passa com página que a busca devolveu, cidade pedida e preço plausível.
export function filtrarItens(brutos: unknown[], paginas: Paginas, cidadeAceita: (c: string) => string | null): Item[] {
  const bons: Item[] = [];
  for (const b of brutos.slice(0, 200)) {
    if (!b || typeof b !== "object") continue;
    const x = b as Record<string, unknown>;
    const pagina = paginas.get(chaveUrl(x.url) ?? "");
    const servico = String(x.servico);
    const faixa = LIMITES[servico];
    const preco = typeof x.preco === "number" ? Math.round(x.preco * 100) / 100 : NaN;
    const barbearia = limpo(x.barbearia, 80);
    const cidade = cidadeAceita(limpo(x.cidade, 60));
    if (!pagina || !faixa || !(preco >= faixa[0] && preco <= faixa[1]) || barbearia.length < 2 || /https?:|www\./i.test(barbearia) || !cidade) continue;
    bons.push({ barbearia, cidade, bairro: limpo(x.bairro, 60) || null, servico, preco, url: pagina.url });
  }
  return bons;
}

// Uma linha por barbearia e serviço (a página mais recente); tira o que destoa demais do meio e limita cada página.
export function consolidar(itens: Item[], paginas: Paginas): Item[] {
  const data = (i: Item) => paginas.get(chaveUrl(i.url)!)?.data ?? 0;
  const unicos = new Map<string, Item>();
  for (const i of itens) {
    const k = `${dobrar(i.barbearia)}|${dobrar(i.cidade)}|${i.servico}`;
    const antes = unicos.get(k);
    if (!antes || data(i) > data(antes)) unicos.set(k, antes ? { ...i, barbearia: antes.barbearia } : i);
  }
  let lista = [...unicos.values()];
  for (const s of Object.keys(LIMITES)) {
    const v = lista.filter((i) => i.servico === s).map((i) => i.preco).sort((a, b) => a - b);
    if (v.length < 5) continue;
    const meio = v[Math.floor(v.length / 2)];
    lista = lista.filter((i) => i.servico !== s || (i.preco <= meio * 3 && i.preco >= meio / 3));
  }
  const porPagina = new Map<string, number>();
  return lista.filter((i) => {
    const n = (porPagina.get(`${i.url}|${i.servico}`) ?? 0) + 1;
    porPagina.set(`${i.url}|${i.servico}`, n);
    return n <= 15;
  });
}

const contarCasas = (itens: Item[], servico?: string) =>
  new Set(itens.filter((i) => !servico || i.servico === servico).map((i) => `${dobrar(i.barbearia)}|${dobrar(i.cidade)}`)).size;

const REGISTRAR = {
  name: "registrar_precos",
  description: "Entrega os preços encontrados nas páginas da busca.",
  input_schema: {
    type: "object",
    properties: {
      itens: {
        type: "array",
        items: {
          type: "object",
          properties: {
            barbearia: { type: "string" }, cidade: { type: "string" }, bairro: { type: "string" },
            servico: { type: "string", enum: Object.keys(LIMITES) }, preco: { type: "number" }, url: { type: "string" },
          },
          required: ["barbearia", "cidade", "servico", "preco", "url"],
        },
      },
    },
    required: ["itens"],
  },
};

interface Coleta { coleta_id: string; cidade: string; uf: string; bairro?: string | null; fuso?: string }
type Bloco = Record<string, unknown>;

export async function executarColeta(deps: DepsPrecos, barbearia: string, c: Coleta, sistema: string): Promise<void> {
  const { banco } = deps;
  const buscar = deps.buscar ?? fetch;
  const agora = deps.agora ?? Date.now;
  const openai = !deps.chaveAnthropic && !!deps.chaveOpenAI;
  const modelo = deps.modelo ?? (openai ? MODELO_OPENAI : MODELO);
  const limite = agora() + 135_000; // a função pode ser encerrada aos 150 s
  const paginas: Paginas = new Map();
  let itens: Item[] = [];
  let buscas = 0;
  let falhas = 0;
  const vizinhas = new Map<string, string>();
  const cidade = limpo(c.cidade, 60);
  const andar = (etapa: string) =>
    banco.rpc<boolean>("srv_andamento_coleta", {
      p_id: c.coleta_id, p_etapa: etapa, p_paginas: paginas.size, p_encontradas: contarCasas(itens), p_buscas: buscas,
    });

  async function chamar(messages: unknown[]) {
    const sobra = limite - agora();
    if (sobra < 5000) throw new Error("tempo da pesquisa esgotado");
    const r = await buscar("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": deps.chaveAnthropic, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelo, max_tokens: 6000, system: sistema, messages,
        tools: [{
          type: "web_search_20250305", name: "web_search", max_uses: 3,
          user_location: { type: "approximate", city: cidade, region: c.uf, country: "BR", timezone: c.fuso ?? "America/Sao_Paulo" },
        }, REGISTRAR],
      }),
      signal: AbortSignal.timeout(Math.min(sobra, 60_000)),
    });
    if (!r.ok) {
      await r.body?.cancel().catch(() => {});
      throw new Error(`busca respondeu ${r.status}`);
    }
    const j = await r.json();
    const u = j.usage ?? {};
    const entrada = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    const saida = u.output_tokens ?? 0;
    const n = u.server_tool_use?.web_search_requests ?? 0;
    buscas += n;
    const p = deps.precos?.[modelo];
    try {
      await banco.rpc("registrar_uso_ia", {
        p_barbearia: barbearia, p_tipo: "busca_precos", p_entrada: entrada, p_saida: saida,
        p_custo: Number(((p ? (entrada * p.entrada + saida * p.saida) / 1e6 : 0) + n * CUSTO_BUSCA).toFixed(6)),
      });
    } catch (e) {
      await registrarErro(banco, barbearia, "ia_uso", e);
    }
    return j;
  }

  async function chamarOpenAI(extra: Record<string, unknown>) {
    const sobra = limite - agora();
    if (sobra < 5000) throw new Error("tempo da pesquisa esgotado");
    const r = await buscar("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${deps.chaveOpenAI}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelo, instructions: sistema, max_output_tokens: 8000, reasoning: { effort: "low" }, max_tool_calls: 6,
        include: ["web_search_call.action.sources"],
        tools: [
          { type: "web_search", user_location: { type: "approximate", country: "BR", region: c.uf, city: cidade, timezone: c.fuso ?? "America/Sao_Paulo" } },
          { type: "function", name: REGISTRAR.name, description: REGISTRAR.description, parameters: REGISTRAR.input_schema },
        ],
        ...extra,
      }),
      signal: AbortSignal.timeout(Math.min(sobra, 90_000)),
    });
    if (!r.ok) {
      await r.body?.cancel().catch(() => {});
      throw new Error(`busca respondeu ${r.status}`);
    }
    const j = await r.json();
    const saidas = (j.output ?? []) as Bloco[];
    // só a ação "search" é cobrada; abrir página não é
    const n = saidas.filter((b) => b.type === "web_search_call" && (b.action as Bloco)?.type === "search").length;
    buscas += n;
    const entrada = j.usage?.input_tokens ?? 0, saida = j.usage?.output_tokens ?? 0;
    const p = deps.precos?.[modelo] ?? PRECOS_OPENAI[modelo];
    try {
      await banco.rpc("registrar_uso_ia", {
        p_barbearia: barbearia, p_tipo: "busca_precos", p_entrada: entrada, p_saida: saida,
        p_custo: Number(((p ? (entrada * p.entrada + saida * p.saida) / 1e6 : 0) + n * CUSTO_BUSCA).toFixed(6)),
      });
    } catch (e) {
      await registrarErro(banco, barbearia, "ia_uso", e);
    }
    return { id: String(j.id ?? ""), saidas };
  }

  async function rodadaOpenAI(pedido: string): Promise<unknown[]> {
    const guardar = (u: unknown) => {
      const k = chaveUrl(u);
      if (k && !paginas.has(k)) paginas.set(k, { url: k, data: 0 }); // esta busca não informa a data da página
    };
    let r = await chamarOpenAI({ input: pedido });
    for (let volta = 0; volta < 2; volta++) {
      for (const b of r.saidas) {
        if (b.type !== "web_search_call") continue;
        const a = (b.action ?? {}) as Bloco;
        for (const s of (Array.isArray(a.sources) ? a.sources : []) as Bloco[]) guardar(s.url);
        if (a.type === "open_page") guardar(a.url);
      }
      const registro = r.saidas.find((b) => b.type === "function_call" && b.name === REGISTRAR.name);
      if (registro) {
        try {
          const lista = JSON.parse(String(registro.arguments || "{}")).itens;
          return Array.isArray(lista) ? lista : [];
        } catch {
          throw new Error("o modelo devolveu um resultado quebrado");
        }
      }
      if (volta || !r.id) break;
      r = await chamarOpenAI({
        previous_response_id: r.id, input: "Chame agora registrar_precos com o que encontrou.",
        tool_choice: { type: "function", name: REGISTRAR.name },
      });
    }
    throw new Error("o modelo não entregou o resultado");
  }

  // Uma rodada de busca; devolve o que o modelo registrou.
  async function rodada(pedido: string): Promise<unknown[]> {
    const messages: unknown[] = [{ role: "user", content: pedido }];
    let cobrado = false;
    for (let volta = 0; volta < 4; volta++) {
      const j = await chamar(messages);
      const blocos = (j.content ?? []) as Bloco[];
      for (const b of blocos) {
        if (b.type !== "web_search_tool_result") continue;
        if (!Array.isArray(b.content)) {
          await registrarErro(banco, barbearia, "precos-regiao", `busca: ${(b.content as Bloco)?.error_code ?? "erro"}`);
          continue;
        }
        for (const r of b.content as Bloco[]) {
          const k = chaveUrl(r.url);
          if (k) paginas.set(k, { url: String(r.url), data: Date.parse(String(r.page_age ?? "")) || 0 });
        }
      }
      const registro = blocos.find((b) => b.type === "tool_use" && b.name === "registrar_precos");
      if (registro) {
        const lista = (registro.input as Bloco)?.itens;
        return Array.isArray(lista) ? lista : [];
      }
      if (j.stop_reason === "pause_turn") messages.push({ role: "assistant", content: blocos });
      else if (!cobrado && j.stop_reason === "end_turn") {
        cobrado = true;
        messages.push({ role: "assistant", content: blocos }, { role: "user", content: "Chame agora registrar_precos com o que encontrou." });
      } else break;
    }
    throw new Error("o modelo não entregou o resultado");
  }

  const local = `${cidade} - ${c.uf}${c.bairro ? ` (a barbearia fica no bairro ${limpo(c.bairro, 60)})` : ""}`;
  const naCidade = (x: string) => (dobrar(x) === dobrar(cidade) ? cidade : null);
  const vizinha = (x: string) => {
    if (x.length < 2) return null;
    if (naCidade(x)) return cidade;
    const nome = vizinhas.get(dobrar(x)) ?? x;
    vizinhas.set(dobrar(x), nome);
    return nome;
  };

  async function tentar(etapa: string, pedido: string, aceita: (c: string) => string | null) {
    if (limite - agora() < 20_000) return;
    if (!await andar(etapa)) throw new Error("coleta encerrada por fora");
    try {
      itens = consolidar([...itens, ...filtrarItens(await (openai ? rodadaOpenAI(pedido) : rodada(pedido)), paginas, aceita)], paginas);
    } catch (e) {
      falhas++;
      await registrarErro(banco, barbearia, "precos-regiao", e, { etapa });
    }
  }

  try {
    await tentar("cidade", `Cidade: ${local}. Busque tabelas de preços publicadas por barbearias da cidade (sites, páginas de agendamento).`, naCidade);
    // falhou logo de saída: não insiste gastando
    if (falhas) throw new Error("a primeira busca falhou");
    await tentar("servicos", `Cidade: ${local}. Busque outras barbearias da cidade com preço de corte, barba, corte e barba e sobrancelha em páginas de agendamento on-line.`, naCidade);
    if (contarCasas(itens, "corte") < 5) {
      await tentar("vizinhas", `Cidade: ${local}. Há poucas barbearias com preço nela. Busque preços em barbearias das cidades que fazem divisa ou ficam bem próximas, no mesmo estado. Em "cidade", informe onde cada uma fica.`, vizinha);
    }
    await andar("calculando");
    if (!itens.length && falhas) throw new Error("pesquisa sem resultado por falha");
    // só conta como vizinha a cidade que sobrou depois da limpeza
    const usadas = [...new Set(itens.map((i) => i.cidade).filter((x) => dobrar(x) !== dobrar(cidade)))];
    await banco.rpc("srv_concluir_coleta", {
      p_id: c.coleta_id, p_itens: itens, p_vizinhas: usadas,
      p_mensagem: itens.length ? null : "Não achei tabela de preço publicada nesta cidade.",
    });
  } catch (e) {
    await registrarErro(banco, barbearia, "precos-regiao", e);
    await andar("calculando").catch(() => {});
    await banco.rpc("srv_falhar_coleta", { p_id: c.coleta_id, p_mensagem: "Não consegui pesquisar agora. Tente de novo mais tarde." });
  }
}

export async function precosRegiao(req: Request, deps: DepsPrecos): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return erro("Use POST", 405);
  const { banco } = deps;
  const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  let barbearia: string | null = null;
  try {
    const usuario = token ? await deps.usuarioDoToken(token) : null;
    if (!usuario) return erro("Entre na sua conta", 401);
    const corpo = await lerJson(req, 2_000);
    const id = String(corpo?.barbearia_id ?? "");
    if (!UUID.test(id)) return erro("Pedido inválido");
    const membro = await um(banco, "membros", [["barbearia_id", "eq", id], ["user_id", "eq", usuario]]);
    if (!membro || !["dono", "gerente"].includes(membro.papel)) return erro("Seu perfil não permite esta ação", 403);
    barbearia = id;

    const prompt = await um(banco, "ia_prompts", [["barbearia_id", "is", null], ["chave", "eq", "precos_regiao"], ["ativo", "is", true]]);
    if (!prompt) throw new Error("prompt precos_regiao não encontrado");
    const r = await banco.rpc<Coleta & { situacao: string }>("srv_iniciar_coleta_preco", {
      p_barbearia: id, p_pode_buscar: !!(deps.chaveAnthropic || deps.chaveOpenAI),
    });
    if (r.situacao === "sem_cidade") return erro("Cadastre a cidade e o estado da barbearia para pesquisar", 422);
    if (r.situacao === "sem_chave") {
      return erro("A pesquisa de preços ainda não está ligada: falta a chave da IA (OPENAI_API_KEY) nos segredos do servidor.", 503);
    }
    if (r.situacao === "limite") return erro("Você já usou as pesquisas deste mês. Cadastre os preços que você conhece ou tente daqui a alguns dias.", 429);
    if (r.situacao === "nova") deps.segundoPlano(executarColeta(deps, id, r, prompt.texto));
    return json({ situacao: r.situacao, coleta_id: r.coleta_id }, r.situacao === "nova" ? 202 : 200);
  } catch (e) {
    await registrarErro(banco, barbearia, "precos-regiao", e);
    return erro("Não consegui começar a pesquisa agora. Tente de novo.", 500);
  }
}
