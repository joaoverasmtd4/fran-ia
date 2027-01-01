// Evolution API v2. Rotas assumidas pela documentação; NÃO conferidas contra o servidor real.
export interface Evolution {
  criarInstancia(instancia: string, webhook: { url: string; segredo: string }): Promise<void>;
  qrCode(instancia: string): Promise<{ base64: string | null; codigo: string | null }>;
  estado(instancia: string): Promise<"conectada" | "conectando" | "desconectada">;
  desconectar(instancia: string): Promise<void>;
  apagarInstancia(instancia: string): Promise<void>;
  ausente(instancia: string): Promise<void>;
  enviarTexto(instancia: string, telefone: string, texto: string, digitandoMs: number): Promise<string | null>;
  baixarMidia(instancia: string, chave: unknown): Promise<{ base64: string; mimetype: string }>;
}

export const MENSAGEM_LIGACAO =
  "Por aqui não consigo atender ligação; me manda áudio ou texto que eu resolvo agora.";

export const estadoEvolution = (s: unknown) =>
  s === "open" ? "conectada" : s === "connecting" ? "conectando" : "desconectada";

export function evolutionHttp(url: string, chave: string, buscar: typeof fetch = fetch): Evolution {
  const base = url.replace(/\/+$/, "");
  // sem nova tentativa: repetir um envio pode duplicar mensagem (a fila cuida das tentativas)
  async function pedir(metodo: string, caminho: string, corpo?: unknown) {
    if (!base || !chave) throw new Error("Evolution não configurada");
    const r = await buscar(`${base}${caminho}`, {
      method: metodo,
      headers: { apikey: chave, "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(25000),
    });
    const txt = await r.text();
    if (!r.ok) throw new Error(`Evolution ${r.status} em ${caminho.split("/").slice(0, 3).join("/")}`);
    try { return txt ? JSON.parse(txt) : {}; } catch { return {}; }
  }
  const i = encodeURIComponent;
  return {
    async criarInstancia(instancia, webhook) {
      await pedir("POST", "/instance/create", {
        instanceName: instancia,
        integration: "WHATSAPP-BAILEYS",
        qrcode: true,
        groupsIgnore: true,
        alwaysOnline: false,
        readMessages: false,
        readStatus: false,
        syncFullHistory: false,
        rejectCall: true,
        msgCall: MENSAGEM_LIGACAO,
        webhook: {
          url: webhook.url,
          byEvents: false,
          base64: false,
          headers: { "x-fran-segredo": webhook.segredo },
          // MESSAGES_SET: as conversas antigas que o WhatsApp manda uma vez, ao conectar
          events: ["MESSAGES_UPSERT", "MESSAGES_SET", "CONNECTION_UPDATE"],
        },
      });
    },
    async qrCode(instancia) {
      const r = await pedir("GET", `/instance/connect/${i(instancia)}`);
      return { base64: r.base64 ?? r.qrcode?.base64 ?? null, codigo: r.code ?? r.qrcode?.code ?? null };
    },
    async estado(instancia) {
      const r = await pedir("GET", `/instance/connectionState/${i(instancia)}`);
      return estadoEvolution(r.instance?.state ?? r.state);
    },
    async desconectar(instancia) {
      await pedir("DELETE", `/instance/logout/${i(instancia)}`);
    },
    async apagarInstancia(instancia) {
      await pedir("DELETE", `/instance/delete/${i(instancia)}`);
    },
    async ausente(instancia) {
      await pedir("POST", `/instance/setPresence/${i(instancia)}`, { presence: "unavailable" });
    },
    async enviarTexto(instancia, telefone, texto, digitandoMs) {
      const r = await pedir("POST", `/message/sendText/${i(instancia)}`, { number: telefone, text: texto, delay: digitandoMs });
      return r.key?.id ?? null;
    },
    async baixarMidia(instancia, chaveMsg) {
      const r = await pedir("POST", `/chat/getBase64FromMediaMessage/${i(instancia)}`, {
        message: { key: chaveMsg },
        convertToMp4: false,
      });
      if (!r.base64) throw new Error("mídia sem conteúdo");
      return { base64: r.base64, mimetype: String(r.mimetype ?? "") };
    },
  };
}
