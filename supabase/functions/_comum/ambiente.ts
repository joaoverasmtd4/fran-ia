// Monta as dependências reais a partir dos segredos. Os testes montam as próprias.
import { bancoRest, type Banco } from "./banco.ts";
import { evolutionHttp, type Evolution } from "./evolution.ts";
import { clienteIA, type IA } from "./ia.ts";

export interface Deps {
  banco: Banco;
  evo: Evolution;
  ia: IA;
  agora: () => Date;
  esperar: (ms: number) => Promise<void>;
  segredoWebhook: string;
  segredoRotina: string;
  urlFuncoes: string;
  usuarioDoToken: (token: string) => Promise<string | null>;
}

export const env = (nome: string) => Deno.env.get(nome) ?? "";

// Segredos internos vêm do Vault (migração 0070); a variável de ambiente, quando existe, vale mais.
let guardados: Record<string, string> | null = null;
async function segredosDoBanco(banco: Banco): Promise<Record<string, string>> {
  if (guardados) return guardados;
  try {
    const r = await banco.rpc<Record<string, string>>("srv_segredos", {});
    // só guarda na memória quando está completo, para a chave recém-entregue valer na hora
    if (r?.rotina_segredo && r?.evolution_chave) guardados = r;
    return r ?? {};
  } catch (e) {
    console.error(`[segredos] ${String(e)}`);
    return {};
  }
}

export const enderecoEvolution = async (banco: Banco) => env("EVOLUTION_URL") || ((await segredosDoBanco(banco)).evolution_url ?? "");

export async function depsDoAmbiente(): Promise<Deps> {
  const url = env("SUPABASE_URL");
  const banco = bancoRest(url, env("SUPABASE_SERVICE_ROLE_KEY"));
  const cofre = await segredosDoBanco(banco);
  let evoUrl = env("EVOLUTION_URL") || (cofre.evolution_url ?? "");
  // a chave da Evolution não viaja sem HTTPS, salvo liberação explícita durante a instalação
  if (evoUrl && !evoUrl.startsWith("https://") && env("EVOLUTION_PERMITIR_HTTP") !== "1") evoUrl = "";
  let precos;
  try { precos = JSON.parse(env("IA_PRECOS") || "{}"); } catch { console.error("IA_PRECOS inválido"); }
  return {
    banco,
    evo: evolutionHttp(evoUrl, env("EVOLUTION_CHAVE") || (cofre.evolution_chave ?? "")),
    ia: clienteIA(banco, { chaveAnthropic: env("ANTHROPIC_API_KEY"), chaveOpenAI: env("OPENAI_API_KEY"), precos }),
    agora: () => new Date(),
    esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)),
    segredoWebhook: env("WHATSAPP_WEBHOOK_SEGREDO") || (cofre.webhook_segredo ?? ""),
    segredoRotina: env("ROTINA_SEGREDO") || (cofre.rotina_segredo ?? ""),
    urlFuncoes: `${url}/functions/v1`,
    async usuarioDoToken(token) {
      const r = await fetch(`${url}/auth/v1/user`, {
        headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) { await r.body?.cancel(); return null; }
      return (await r.json()).id ?? null;
    },
  };
}

// roda depois da resposta
export function depois(p: Promise<unknown>) {
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  const seguro = p.catch((e) => console.error(`[segundo plano] ${String(e)}`));
  rt?.waitUntil?.(seguro);
}
