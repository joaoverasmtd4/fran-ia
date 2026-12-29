import type { Banco } from "./banco.ts";

// tira chaves e telefones antes de gravar
const limpar = (t: string) =>
  t.replace(/(sk-[\w-]{6,}|Bearer\s+[\w.-]+|apikey["':\s]+[\w-]+)/gi, "[oculto]").replace(/\b55\d{10,11}\b/g, "[telefone]").slice(0, 500);

// logs_erro exige barbearia_id: sem barbearia conhecida fica só no log da função
export async function registrarErro(
  banco: Banco,
  barbearia: string | null | undefined,
  funcao: string,
  e: unknown,
  contexto: Record<string, unknown> = {},
) {
  const mensagem = limpar(e instanceof Error ? e.message : String(e));
  console.error(`[${funcao}] ${mensagem}`);
  if (!barbearia) return;
  try {
    await banco.inserir("logs_erro", { barbearia_id: barbearia, funcao, mensagem, contexto });
  } catch (falha) {
    console.error(`[${funcao}] não gravou logs_erro: ${limpar(String(falha))}`);
  }
}
