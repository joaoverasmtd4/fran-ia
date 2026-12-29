const cod = new TextEncoder();

// compara os resumos: tempo igual para qualquer tamanho; segredo esperado vazio nunca passa
export async function segredoConfere(recebido: string | null | undefined, esperado: string | null | undefined) {
  if (!esperado || !recebido) return false;
  const [a, b] = await Promise.all(
    [recebido, esperado].map(async (v) => new Uint8Array(await crypto.subtle.digest("SHA-256", cod.encode(v)))),
  );
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a[i] ^ b[i];
  return diferenca === 0;
}

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

// segredo de webhook por instância: não precisa ser guardado no banco
export async function segredoDaInstancia(mestre: string, instancia: string): Promise<string> {
  if (!mestre) return "";
  const chave = await crypto.subtle.importKey("raw", cod.encode(mestre), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", chave, cod.encode(instancia))));
}

export const aleatorioHex = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
