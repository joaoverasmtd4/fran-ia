// Tela de TV (/tv/<token>) e totem (/totem/<token>). Sem login: o token é a credencial
// e o banco decide o que cada um vê e faz.
import { type Banco, ErroBanco, type Linha } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { CORS, erro, json, lerJson } from "../_comum/respostas.ts";

const TOKEN = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVALIDO = "Este endereço não vale mais. Peça um novo na tela Fila.";
const texto = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

export async function aparelho(req: Request, deps: { banco: Banco }): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return erro("Use POST", 405);
  const corpo = await lerJson(req, 2000);
  if (!corpo) return erro("Pedido inválido");
  const acao = texto(corpo.acao, 20);
  if (!["tv", "totem", "fila", "checkin"].includes(acao)) return erro("Pedido inválido");
  const token = texto(corpo.token, 80);
  if (!TOKEN.test(token)) return erro(INVALIDO, 404);
  const { banco } = deps;
  try {
    if (acao === "tv" || acao === "totem") {
      const r = await banco.rpc<Linha | null>(acao === "tv" ? "srv_tv_painel" : "srv_totem_dados", { p_token: token });
      return r ? json(r) : erro(INVALIDO, 404);
    }
    const telefone = texto(corpo.telefone, 30);
    if (acao === "checkin") {
      const r = await banco.rpc<Linha>("totem_checkin", { p_token: token, p_telefone: telefone });
      // só sim ou não: horário e barbeiro de quem digitou o número não aparecem no aparelho da loja
      return json({ encontrado: !!r.encontrado });
    }
    const servico = texto(corpo.servico, 40);
    const barbeiro = corpo.barbeiro ? texto(corpo.barbeiro, 40) : null;
    if (!UUID.test(servico) || (barbeiro && !UUID.test(barbeiro))) return erro("Escolha o serviço");
    const r = await banco.rpc<Linha>("totem_entrar_fila", {
      p_token: token, p_nome: texto(corpo.nome, 80), p_telefone: telefone, p_servico: servico, p_barbeiro: barbeiro,
    });
    return json({ posicao: r.posicao, espera_min: r.espera_min });
  } catch (e) {
    if (e instanceof ErroBanco && e.codigo === "P0001") {
      return e.message === "Totem não autorizado" ? erro(INVALIDO, 404) : erro(e.message, 409);
    }
    // sem barbearia conhecida: fica só no log da função
    await registrarErro(banco, null, "aparelho", e, { acao });
    return erro("Algo deu errado do nosso lado. Tente de novo.", 500);
  }
}
