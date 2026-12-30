import { depois, depsDoAmbiente, env } from "../_comum/ambiente.ts";
import { precosRegiao } from "./logica.ts";

Deno.serve(async (req) => {
  const d = await depsDoAmbiente();
  let precos;
  try { precos = JSON.parse(env("IA_PRECOS") || "{}"); } catch { console.error("IA_PRECOS inválido"); }
  return precosRegiao(req, {
    banco: d.banco,
    usuarioDoToken: d.usuarioDoToken,
    chaveAnthropic: env("ANTHROPIC_API_KEY"),
    chaveOpenAI: env("OPENAI_API_KEY"),
    modelo: env("IA_MODELO_BUSCA") || undefined,
    precos,
    segundoPlano: depois,
  });
});
