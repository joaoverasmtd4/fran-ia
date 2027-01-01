// Webhook da Evolution: confere o segredo, registra uma vez, responde rápido e processa depois.
import type { Deps } from "../_comum/ambiente.ts";
import { ErroBanco, type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { estadoEvolution } from "../_comum/evolution.ts";
import { erro, json, lerJson } from "../_comum/respostas.ts";
import { segredoConfere, segredoDaInstancia } from "../_comum/segredo.ts";
import { atender } from "../atendente/logica.ts";
import { guardarAntigas, type MensagemAntiga } from "../rotina/leituras.ts";

export const ESPERA_JUNTAR_MS = 8000;
const ESPERA_ECO_MS = 4000;
const MAX_AUDIO_B64 = 27_000_000;
const MAX_IMAGEM_B64 = 7_000_000;
// o histórico chega em lotes grandes; só aceito depois de conferir o segredo pela instância do endereço
const MAX_HISTORICO = 60_000_000;

export function lerMensagem(m: Linha): { tipo: "texto" | "audio" | "imagem" | "outro"; texto: string | null } | null {
  let c = m.message ?? {};
  c = c.ephemeralMessage?.message ?? c.viewOnceMessageV2?.message ?? c.viewOnceMessage?.message ?? c;
  if (c.reactionMessage || c.protocolMessage || c.pollUpdateMessage) return null;
  const t = c.conversation ?? c.extendedTextMessage?.text ?? c.buttonsResponseMessage?.selectedDisplayText ??
    c.listResponseMessage?.title ?? c.templateButtonReplyMessage?.selectedDisplayText ?? null;
  if (t) return { tipo: "texto", texto: String(t).slice(0, 4000) };
  if (c.audioMessage) return { tipo: "audio", texto: null };
  if (c.imageMessage) return { tipo: "imagem", texto: c.imageMessage.caption?.slice(0, 1000) ?? null };
  if (c.videoMessage || c.documentMessage || c.documentWithCaptionMessage || c.stickerMessage || c.locationMessage || c.contactMessage) {
    return { tipo: "outro", texto: c.videoMessage?.caption?.slice(0, 1000) ?? null };
  }
  return null;
}

// só conversa individual; grupos, status e canais ficam de fora
export function telefoneDaChave(k: Linha): string | null {
  let jid = String(k?.remoteJid ?? "");
  if (jid.endsWith("@lid")) jid = String(k.senderPn ?? k.remoteJidAlt ?? k.participantPn ?? "");
  if (!jid.endsWith("@s.whatsapp.net")) return null;
  return jid.split("@")[0].split(":")[0].replace(/\D/g, "") || null;
}

// conversas antigas: só texto, só conversa individual, com o número visível
export function lerAntigas(lote: Linha[]): { mensagens: MensagemAntiga[]; semNumero: number } {
  const mensagens: MensagemAntiga[] = [], ocultos = new Set<string>();
  for (const m of lote) {
    const k = m?.key;
    const q = Number(m?.messageTimestamp?.low ?? m?.messageTimestamp ?? 0);
    if (!k?.id || !q) continue;
    const t = telefoneDaChave(k);
    if (!t) {
      if (String(k.remoteJid ?? "").endsWith("@lid")) ocultos.add(String(k.remoteJid));
      continue;
    }
    const lida = lerMensagem(m);
    if (!lida) continue;
    const nome = k.fromMe || /^\d+$/.test(String(m.pushName ?? "")) ? null : m.pushName;
    mensagens.push({ i: String(k.id), t: `+${t}`, b: !!k.fromMe, x: (lida.texto ?? `[${lida.tipo}]`).slice(0, 500), q, n: nome ? String(nome).slice(0, 80) : null });
  }
  return { mensagens, semNumero: ocultos.size };
}

export async function receber(
  req: Request,
  deps: Deps,
  adiar: (p: Promise<unknown>) => void,
): Promise<Response> {
  if (req.method !== "POST") return erro("Use POST", 405);
  const confere = async (i: string) =>
    !!i && await segredoConfere(req.headers.get("x-fran-segredo"), await segredoDaInstancia(deps.segredoWebhook, i));
  const noEndereco = new URL(req.url).searchParams.get("i") ?? "";
  if (noEndereco && !await confere(noEndereco)) return erro("Não autorizado", 401);
  const corpo = await lerJson(req, noEndereco ? MAX_HISTORICO : 2_000_000) as Linha | null;
  const instancia = typeof corpo?.instance === "string" ? corpo.instance : "";
  if (noEndereco ? instancia !== noEndereco : !await confere(instancia)) return erro("Não autorizado", 401);

  const { banco } = deps;
  let barbearia: string | null = null;
  try {
    const conexao = await um(banco, "conexoes_whatsapp", [["instancia", "eq", instancia]]);
    if (!conexao) return json({ ok: true, ignorado: "instancia" });
    barbearia = conexao.barbearia_id;
    const evento = String(corpo!.event ?? "").toLowerCase().replaceAll("_", ".");

    if (evento === "connection.update") {
      const status = estadoEvolution(corpo!.data?.state);
      const dados: Linha = { status };
      const numero = String(corpo!.data?.wuid ?? corpo!.sender ?? "").split("@")[0].split(":")[0].replace(/\D/g, "");
      if (status === "conectada" && /^55\d{10,11}$/.test(numero)) dados.numero = numero;
      if (status === "desconectada") dados.conectada_em = null;
      await banco.atualizar("conexoes_whatsapp", [["id", "eq", conexao.id]], dados);
      if (status === "conectada") adiar(deps.evo.ausente(instancia).catch((e) => registrarErro(banco, barbearia, "whatsapp-entrada", e)));
      return json({ ok: true });
    }
    if (evento === "messages.set") {
      const { mensagens, semNumero } = lerAntigas(([] as Linha[]).concat(corpo!.data ?? []));
      return json({ ok: true, guardadas: await guardarAntigas(deps, conexao.id, mensagens, semNumero) });
    }
    if (evento !== "messages.upsert") return json({ ok: true, ignorado: "evento" });

    for (const m of ([] as Linha[]).concat(corpo!.data ?? [])) {
      const chave = m?.key;
      const telefone = chave ? telefoneDaChave(chave) : null;
      const lida = telefone && chave.id ? lerMensagem(m) : null;
      if (!telefone || !lida) continue;
      const eventoId = `${instancia}:${chave.id}`;
      const novo = await banco.rpc<boolean>("registrar_evento_webhook", {
        p_barbearia: barbearia, p_origem: "evolution", p_evento_id: eventoId,
      });
      if (!novo) continue;

      const registrar = () =>
        banco.rpc<Linha>("registrar_mensagem", {
          p_barbearia: barbearia, p_conexao: conexao.id, p_telefone: telefone,
          p_direcao: chave.fromMe ? "saida" : "entrada", p_autor: chave.fromMe ? "humano" : "cliente",
          p_tipo: lida.tipo, p_texto: lida.texto, p_wa_id: chave.id,
          p_nome_contato: chave.fromMe ? null : (m.pushName ? String(m.pushName).slice(0, 80) : null),
        });

      // o eco de uma mensagem da Fran precisa chegar depois do registro dela
      if (chave.fromMe) {
        adiar((async () => {
          try {
            await deps.esperar(ESPERA_ECO_MS);
            const r = await registrar();
            await esconderSePessoal(deps, barbearia!, r);
          } catch (e) {
            await falhaDeRegistro(deps, barbearia!, eventoId, e);
          }
        })());
        continue;
      }

      let r: Linha;
      try {
        r = await registrar();
      } catch (e) {
        if (await falhaDeRegistro(deps, barbearia!, eventoId, e)) continue;
        throw e; // a Evolution reenvia
      }
      const atraso = deps.agora().getTime() / 1000 - Number(m.messageTimestamp ?? 0);
      const antiga = !!m.messageTimestamp && atraso > 900;
      adiar(processar(deps, conexao, r, lida, chave, antiga));
    }
    return json({ ok: true });
  } catch (e) {
    await registrarErro(banco, barbearia, "whatsapp-entrada", e);
    return erro("Falha ao processar", 500);
  }
}

// true = erro definitivo (telefone de fora do Brasil); senão libera o evento para reenvio
async function falhaDeRegistro(deps: Deps, barbearia: string, eventoId: string, e: unknown) {
  if (e instanceof ErroBanco && e.message === "Telefone inválido") return true;
  await deps.banco.apagar("eventos_webhook", [["origem", "eq", "evolution"], ["evento_id", "eq", eventoId]]).catch(() => {});
  await registrarErro(deps.banco, barbearia, "whatsapp-entrada", e);
  return false;
}

// conversa pessoal não guarda texto (LGPD)
async function esconderSePessoal(deps: Deps, barbearia: string, r: Linha) {
  const c = await um(deps.banco, "conversas", [["id", "eq", r.conversa_id], ["barbearia_id", "eq", barbearia]]);
  const k = c?.cliente_id ? await um(deps.banco, "clientes", [["id", "eq", c.cliente_id], ["barbearia_id", "eq", barbearia]]) : null;
  const pessoal = !!(c?.contato_pessoal || k?.contato_pessoal);
  if (pessoal || c?.classificacao === "pessoal") {
    // em conversa só classificada como pessoal, a entrada ainda passa pela triagem (o assunto pode mudar)
    const filtros: [string, "eq", unknown][] = [["id", "eq", r.mensagem_id], ["barbearia_id", "eq", barbearia]];
    if (!pessoal) filtros.push(["direcao", "eq", "saida"]);
    await deps.banco.atualizar("mensagens", filtros, { texto: null });
  }
  return pessoal;
}

async function processar(
  deps: Deps,
  conexao: Linha,
  r: Linha,
  lida: NonNullable<ReturnType<typeof lerMensagem>>,
  chave: Linha,
  antiga: boolean,
) {
  const barbearia = conexao.barbearia_id;
  try {
    if (r.duplicada || await esconderSePessoal(deps, barbearia, r) || conexao.modo_ia === "desligada" || antiga) return;

    if (lida.tipo === "audio" || lida.tipo === "imagem") {
      try {
        const midia = await deps.evo.baixarMidia(conexao.instancia, chave);
        let texto = "";
        if (lida.tipo === "audio" && midia.base64.length <= MAX_AUDIO_B64) {
          texto = await deps.ia.transcrever(barbearia, midia.base64, midia.mimetype);
        } else if (lida.tipo === "imagem" && midia.base64.length <= MAX_IMAGEM_B64) {
          const d = await deps.ia.descrever(barbearia, midia.base64, midia.mimetype);
          texto = d ? `[imagem: ${d}]${lida.texto ? " " + lida.texto : ""}` : "";
        }
        if (texto) {
          await deps.banco.atualizar("mensagens", [["id", "eq", r.mensagem_id], ["barbearia_id", "eq", barbearia]], {
            texto: texto.slice(0, 4000),
          });
        }
      } catch (e) {
        await registrarErro(deps.banco, barbearia, "whatsapp-entrada", e, { etapa: lida.tipo });
      }
    }

    await deps.esperar(ESPERA_JUNTAR_MS);
    const ultima = await um(deps.banco, "mensagens", [
      ["conversa_id", "eq", r.conversa_id], ["barbearia_id", "eq", barbearia], ["direcao", "eq", "entrada"],
    ], { ordem: { coluna: "criado_em", desc: true } });
    if (ultima?.id !== r.mensagem_id) return; // a mais nova cuida de todas
    await atender(deps, barbearia, r.conversa_id, r.mensagem_id);
  } catch (e) {
    await registrarErro(deps.banco, barbearia, "whatsapp-entrada", e);
  }
}
