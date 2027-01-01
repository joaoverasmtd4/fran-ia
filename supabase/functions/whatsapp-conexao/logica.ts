// Tela "Conectar WhatsApp": só dono ou gerente da barbearia.
import type { Deps } from "../_comum/ambiente.ts";
import { type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { CORS, erro, json, lerJson } from "../_comum/respostas.ts";
import { aleatorioHex, segredoDaInstancia } from "../_comum/segredo.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function conexao(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return erro("Use POST", 405);
  const { banco, evo } = deps;
  const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  let barbearia: string | null = null;
  try {
    const usuario = token ? await deps.usuarioDoToken(token) : null;
    if (!usuario) return erro("Entre na sua conta", 401);
    const corpo = await lerJson(req, 10_000);
    const id = String(corpo?.barbearia_id ?? "");
    const acao = String(corpo?.acao ?? "");
    if (!UUID.test(id) || !["criar", "qrcode", "estado", "desconectar"].includes(acao)) return erro("Pedido inválido");
    const membro = await um(banco, "membros", [["barbearia_id", "eq", id], ["user_id", "eq", usuario]]);
    if (!membro || !["dono", "gerente"].includes(membro.papel)) return erro("Seu perfil não permite esta ação", 403);
    barbearia = id;
    const daBarbearia: [string, "eq", unknown] = ["barbearia_id", "eq", id];

    let linha: Linha | null = null;
    if (acao === "criar") {
      const barbeiro = corpo!.barbeiro_id ? String(corpo!.barbeiro_id) : null;
      if (barbeiro) {
        if (!UUID.test(barbeiro) || !await um(banco, "barbeiros", [daBarbearia, ["id", "eq", barbeiro]])) {
          return erro("Barbeiro não encontrado", 404);
        }
      }
      // repetir "criar" devolve a mesma conexão
      linha = await um(banco, "conexoes_whatsapp", [daBarbearia, barbeiro ? ["barbeiro_id", "eq", barbeiro] : ["barbeiro_id", "is", null]]);
      if (!linha) {
        const b = await um(banco, "barbearias", [["id", "eq", id]]);
        const slug = String(b?.slug ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 20) || "b";
        const instancia = `fran_${slug}_${aleatorioHex(8)}`;
        linha = await banco.inserir("conexoes_whatsapp", { barbearia_id: id, barbeiro_id: barbeiro, instancia });
        try {
          await evo.criarInstancia(instancia, {
            url: `${deps.urlFuncoes}/whatsapp-entrada?i=${instancia}`,
            segredo: await segredoDaInstancia(deps.segredoWebhook, instancia),
          });
        } catch (e) {
          await banco.apagar("conexoes_whatsapp", [daBarbearia, ["id", "eq", linha!.id]]);
          throw e;
        }
      }
    } else {
      const cid = String(corpo!.conexao_id ?? "");
      if (!UUID.test(cid)) return erro("Informe a conexão");
      linha = await um(banco, "conexoes_whatsapp", [daBarbearia, ["id", "eq", cid]]);
    }
    if (!linha) return erro("Conexão não encontrada", 404);
    const filtros: [string, "eq", unknown][] = [daBarbearia, ["id", "eq", linha.id]];
    const gravar = (status: string) =>
      banco.atualizar("conexoes_whatsapp", filtros, status === "desconectada" ? { status, conectada_em: null } : { status });

    if (acao === "desconectar") {
      try {
        await evo.desconectar(linha.instancia);
      } catch (e) {
        // já desconectada é sucesso; se continua ligada, avisa
        if (await evo.estado(linha.instancia) !== "desconectada") throw e;
      }
      await gravar("desconectada");
      return json({ conexao_id: linha.id, status: "desconectada" });
    }

    let status = await evo.estado(linha.instancia);
    let qr = null;
    if ((acao === "criar" || acao === "qrcode") && status !== "conectada") {
      qr = await evo.qrCode(linha.instancia);
      status = "conectando";
    }
    await gravar(status);
    // só lê as conversas antigas se a pessoa deixou ligado; quem já está conectado não recebe o histórico de novo
    if (qr && typeof corpo!.ler_antigas === "boolean") {
      await banco.rpc("srv_leitura_esperar", { p_conexao: linha.id, p_quer: corpo!.ler_antigas });
    }
    return json({ conexao_id: linha.id, status, qr_base64: qr?.base64 ?? null, codigo: qr?.codigo ?? null });
  } catch (e) {
    await registrarErro(banco, barbearia, "whatsapp-conexao", e);
    if (e instanceof Error && e.message === "Evolution não configurada") return erro("Servidor do WhatsApp sem configuração", 503);
    return erro("Não foi possível falar com o WhatsApp agora. Tente de novo.", 502);
  }
}
