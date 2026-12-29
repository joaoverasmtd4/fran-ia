// Banco: PostgreSQL de verdade (PGlite) com as migrações do projeto. Evolution e IA simuladas.
// Precisa de `npm i` em supabase/tests.
import { PGlite } from "../../tests/node_modules/@electric-sql/pglite/dist/index.js";
import { btree_gist } from "../../tests/node_modules/@electric-sql/pglite/dist/contrib/btree_gist.js";
import { pgcrypto } from "../../tests/node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.js";
import { unaccent } from "../../tests/node_modules/@electric-sql/pglite/dist/contrib/unaccent.js";
import { pg_trgm } from "../../tests/node_modules/@electric-sql/pglite/dist/contrib/pg_trgm.js";
import type { Deps } from "../_comum/ambiente.ts";
import { type Banco, ErroBanco, type Filtro, type Linha } from "../_comum/banco.ts";
import type { Pedido, Resposta } from "../_comum/ia.ts";
import { segredoDaInstancia } from "../_comum/segredo.ts";

export function igual(a: unknown, b: unknown, msg = "") {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`);
}
export function ok(v: unknown, msg = "condição falsa") {
  if (!v) throw new Error(msg);
}

const ler = (c: string) => Deno.readTextFileSync(new URL(c, import.meta.url));
const migracoes = [...Deno.readDirSync(new URL("../../migrations/", import.meta.url))].map((f) => f.name).sort();

// deno-lint-ignore no-explicit-any
type Pg = any;

async function novoBanco() {
  const db = new PGlite({ extensions: { btree_gist, pgcrypto, unaccent, pg_trgm } });
  await db.exec(ler("../../tests/_ambiente.sql"));
  for (let vez = 0; vez < 2; vez++) for (const f of migracoes) await db.exec(ler("../../migrations/" + f));
  return db;
}

function sql(db: Pg): Banco {
  const comoJson = <T>(v: T): T => JSON.parse(JSON.stringify(v));
  const rodar = async (q: string, p: unknown[] = []) => {
    try {
      return comoJson((await db.query(q, p)).rows) as Linha[];
    } catch (e) {
      const x = e as { message: string; code?: string };
      throw new ErroBanco(x.message, x.code);
    }
  };
  const onde = (f: Filtro[], p: unknown[]) => {
    const ops = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" } as const;
    const partes = f.map(([c, op, v]) => {
      if (op === "is") return `${c} is ${v === null ? "null" : v}`;
      if (op === "in") return `${c} in (${(v as unknown[]).map((x) => `$${p.push(x)}`).join(",")})`;
      return `${c} ${ops[op]} $${p.push(v)}`;
    });
    return partes.length ? ` where ${partes.join(" and ")}` : "";
  };
  return {
    async rpc<T>(f: string, args: Record<string, unknown> = {}) {
      const nomes = Object.keys(args);
      const meta = await rodar("select proretset from pg_proc where proname = $1", [f]);
      if (!meta.length) throw new ErroBanco(`função ${f} não existe`, "PGRST202");
      const chamada = `${f}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(", ")})`;
      const p = nomes.map((n) => args[n]);
      return (meta[0].proretset ? await rodar(`select * from ${chamada}`, p) : (await rodar(`select ${chamada} as r`, p))[0].r) as T;
    },
    async listar<T>(t: string, f: Filtro[], o: { colunas?: string; ordem?: { coluna: string; desc?: boolean }; limite?: number } = {}) {
      const p: unknown[] = [];
      const q = `select ${o.colunas ?? "*"} from ${t}${onde(f, p)}` +
        (o.ordem ? ` order by ${o.ordem.coluna} ${o.ordem.desc ? "desc" : "asc"}` : "") + (o.limite ? ` limit ${o.limite}` : "");
      return await rodar(q, p) as T[];
    },
    async inserir<T>(t: string, l: Record<string, unknown>) {
      const c = Object.keys(l);
      return (await rodar(`insert into ${t} (${c.join(",")}) values (${c.map((_, i) => `$${i + 1}`)}) returning *`, Object.values(l)))[0] as T;
    },
    async atualizar<T>(t: string, f: Filtro[], d: Record<string, unknown>) {
      const p: unknown[] = [];
      const set = Object.entries(d).map(([c, v]) => `${c} = $${p.push(v)}`).join(", ");
      return await rodar(`update ${t} set ${set}${onde(f, p)} returning *`, p) as T[];
    },
    async apagar(t, f) {
      const p: unknown[] = [];
      await rodar(`delete from ${t}${onde(f, p)}`, p);
    },
  };
}

export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const I = {
  A: id(1), uA: id(2), barbeiro: id(3), corte: id(4), joao: id(5), pedro: id(6), cx: id(7),
  dono: id(8), caixa: id(9), estranho: id(10), agPedro: id(11),
};

export interface Mundo {
  db: Pg;
  deps: Deps;
  enviadas: { instancia: string; telefone: string; texto: string }[];
  pedidosIA: Pedido[];
  classe: string;
  roteiro: (Partial<Resposta> | Error)[];
  falharEnvio: boolean;
  criadas: { instancia: string; segredo: string }[];
  estadoEvo: "conectada" | "desconectada";
}

export async function mundo(): Promise<Mundo> {
  const db = await novoBanco();
  const banco = sql(db);
  await db.exec(`
    insert into auth.users (id) values ('${I.dono}'), ('${I.caixa}'), ('${I.estranho}');
    insert into barbearias (id, nome, slug) values ('${I.A}', 'Barbearia A', 'barbearia-a');
    insert into unidades (id, barbearia_id, nome, endereco) values ('${I.uA}', '${I.A}', 'Centro', 'Rua 1');
    insert into barbeiros (id, barbearia_id, nome) values ('${I.barbeiro}', '${I.A}', 'Beto');
    insert into membros (barbearia_id, user_id, papel) values ('${I.A}', '${I.dono}', 'dono'), ('${I.A}', '${I.caixa}', 'recepcao');
    insert into horarios_trabalho (barbearia_id, unidade_id, barbeiro_id, dia_semana, inicio, fim)
      select '${I.A}', '${I.uA}', '${I.barbeiro}', d, '00:00', '23:55' from generate_series(0, 6) d;
    insert into servicos (id, barbearia_id, nome, duracao_min, preco) values ('${I.corte}', '${I.A}', 'Corte', 30, 40);
    insert into clientes (id, barbearia_id, nome, telefone) values
      ('${I.joao}', '${I.A}', 'João Silva', '5547992201622'), ('${I.pedro}', '${I.A}', 'Pedro', '5547988887777');
    insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values ('${I.A}', '00:00', '00:00');
    insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values ('${I.cx}', '${I.A}', 'fran_a_1', 'conectada');
  `);
  const m: Mundo = {
    db, enviadas: [], pedidosIA: [], classe: "barbearia", roteiro: [], falharEnvio: false, criadas: [], estadoEvo: "desconectada",
    deps: null as unknown as Deps,
  };
  let n = 0;
  m.deps = {
    banco,
    agora: () => new Date(),
    esperar: () => Promise.resolve(),
    segredoWebhook: "mestre-de-teste",
    segredoRotina: "rotina-de-teste",
    urlFuncoes: "https://exemplo.invalid/functions/v1",
    usuarioDoToken: (t) => Promise.resolve(({ dono: I.dono, caixa: I.caixa, estranho: I.estranho } as Record<string, string>)[t] ?? null),
    ia: {
      completar(p) {
        m.pedidosIA.push(structuredClone(p));
        if (p.uso === "triagem") return Promise.resolve({ texto: m.classe, chamadas: [] });
        const r = m.roteiro.shift() ?? { texto: "Oi! Como posso ajudar?" };
        if (r instanceof Error) return Promise.reject(r);
        return Promise.resolve({ texto: "", chamadas: [], ...r });
      },
      transcrever: () => Promise.resolve("quero cortar o cabelo"),
      descrever: () => Promise.resolve("foto de um corte degradê"),
    },
    evo: {
      criarInstancia(instancia, w) {
        m.criadas.push({ instancia, segredo: w.segredo });
        return Promise.resolve();
      },
      qrCode: () => Promise.resolve({ base64: "data:qr", codigo: "abc" }),
      estado: () => Promise.resolve(m.estadoEvo),
      desconectar: () => Promise.resolve(),
      apagarInstancia: () => Promise.resolve(),
      ausente: () => Promise.resolve(),
      enviarTexto(instancia, telefone, texto) {
        if (m.falharEnvio) return Promise.reject(new Error("Evolution 500"));
        m.enviadas.push({ instancia, telefone, texto });
        return Promise.resolve(`out-${++n}`);
      },
      baixarMidia: () => Promise.resolve({ base64: "AAAA", mimetype: "audio/ogg" }),
    },
  };
  return m;
}

let seq = 0;
export async function avisoEvolution(
  m: Mundo,
  texto: string,
  o: { fromMe?: boolean; jid?: string; wa?: string; segredo?: string; message?: Record<string, unknown> } = {},
) {
  const corpo = {
    event: "messages.upsert", instance: "fran_a_1",
    data: {
      key: { remoteJid: o.jid ?? "554792201622@s.whatsapp.net", fromMe: !!o.fromMe, id: o.wa ?? `in-${++seq}` },
      pushName: "João", message: o.message ?? { conversation: texto },
      messageTimestamp: Math.floor(Date.now() / 1000),
    },
  };
  return new Request("https://x/whatsapp-entrada", {
    method: "POST",
    headers: { "x-fran-segredo": o.segredo ?? await segredoDaInstancia("mestre-de-teste", "fran_a_1") },
    body: JSON.stringify(corpo),
  });
}

export const linhas = async (m: Mundo, q: string) => (await m.db.query(q)).rows as Linha[];
export const chama = (nome: string, args: Record<string, unknown> = {}) => ({ chamadas: [{ id: "t1", nome, args }] });
