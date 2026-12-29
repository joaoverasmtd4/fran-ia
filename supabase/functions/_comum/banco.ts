// Cliente do banco com service_role (PostgREST), sem dependências. A chave só existe no servidor.
export type Filtro = [coluna: string, op: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "is", valor: unknown];
export interface Opcoes {
  colunas?: string;
  ordem?: { coluna: string; desc?: boolean };
  limite?: number;
}
export interface Banco {
  // função que devolve tabela vem como lista; escalar vem como o próprio valor
  rpc<T = unknown>(funcao: string, args?: Record<string, unknown>): Promise<T>;
  listar<T = Linha>(tabela: string, filtros: Filtro[], opcoes?: Opcoes): Promise<T[]>;
  inserir<T = Linha>(tabela: string, linha: Record<string, unknown>): Promise<T>;
  atualizar<T = Linha>(tabela: string, filtros: Filtro[], dados: Record<string, unknown>): Promise<T[]>;
  apagar(tabela: string, filtros: Filtro[]): Promise<void>;
}
// deno-lint-ignore no-explicit-any
export type Linha = Record<string, any>;

export class ErroBanco extends Error {
  // codigo P0001 = "raise exception" das nossas funções: a mensagem é feita para o usuário
  constructor(mensagem: string, public codigo?: string) {
    super(mensagem);
  }
}

export async function um<T = Linha>(b: Banco, tabela: string, filtros: Filtro[], opcoes: Opcoes = {}): Promise<T | null> {
  return (await b.listar<T>(tabela, filtros, { ...opcoes, limite: 1 }))[0] ?? null;
}

export function bancoRest(url: string, chave: string, buscar: typeof fetch = fetch): Banco {
  const cab = { apikey: chave, Authorization: `Bearer ${chave}`, "Content-Type": "application/json" };
  async function pedir(caminho: string, init: RequestInit) {
    const r = await buscar(`${url}/rest/v1/${caminho}`, { ...init, signal: AbortSignal.timeout(15000) });
    const txt = await r.text();
    if (!r.ok) {
      let e: Linha = {};
      try { e = JSON.parse(txt); } catch { /* corpo não é JSON */ }
      throw new ErroBanco(e.message ?? `banco respondeu ${r.status}`, e.code);
    }
    return txt ? JSON.parse(txt) : null;
  }
  function consulta(filtros: Filtro[], o: Opcoes = {}) {
    const q = new URLSearchParams();
    for (const [c, op, v] of filtros) {
      q.append(c, op === "in" ? `in.(${(v as unknown[]).map((x) => `"${String(x).replace(/["\\]/g, "")}"`).join(",")})` : `${op}.${v}`);
    }
    if (o.colunas) q.set("select", o.colunas);
    if (o.ordem) q.set("order", `${o.ordem.coluna}.${o.ordem.desc ? "desc" : "asc"}`);
    if (o.limite) q.set("limit", String(o.limite));
    return q.toString();
  }
  const devolver = { Prefer: "return=representation" };
  return {
    rpc: (f, args = {}) => pedir(`rpc/${f}`, { method: "POST", headers: cab, body: JSON.stringify(args) }),
    listar: (t, f, o) => pedir(`${t}?${consulta(f, o)}`, { headers: cab }),
    inserir: async (t, linha) =>
      (await pedir(t, { method: "POST", headers: { ...cab, ...devolver }, body: JSON.stringify(linha) }))[0],
    atualizar: (t, f, d) =>
      pedir(`${t}?${consulta(f)}`, { method: "PATCH", headers: { ...cab, ...devolver }, body: JSON.stringify(d) }),
    apagar: async (t, f) => {
      await pedir(`${t}?${consulta(f)}`, { method: "DELETE", headers: cab });
    },
  };
}
