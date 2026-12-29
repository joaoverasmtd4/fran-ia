// Agendamento pelo link público. Sem login: a barbearia vem do slug, resolvida aqui,
// e as regras (horário, limites, lista negra) ficam no banco.
import { type Banco, ErroBanco, type Linha, um } from "../_comum/banco.ts";
import { registrarErro } from "../_comum/erros.ts";
import { CORS, erro, json, lerJson } from "../_comum/respostas.ts";
import { segredoDaInstancia as resumir } from "../_comum/segredo.ts";

export interface DepsPublico {
  banco: Banco;
  chaveResumo: string; // chave do HMAC de IP e telefone; só no servidor
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODIGO = /^[0-9a-f]{32}$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const INSTANTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

const MUITAS = "Muitas tentativas. Espere um pouco e tente de novo, ou fale com a barbearia.";
const SEM_CODIGO = "Não encontramos um horário com esse código.";

const sha256 = async (t: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");

const texto = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const ip = (req: Request) =>
  req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "desconhecido";

export async function publico(req: Request, deps: DepsPublico): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return erro("Use POST", 405);
  const corpo = await lerJson(req, 5000);
  if (!corpo) return erro("Pedido inválido");
  const acao = texto(corpo.acao, 20);
  if (!["dados", "horarios", "agendar", "consultar", "cancelar"].includes(acao)) return erro("Pedido inválido");
  const { banco } = deps;
  let barbearia: Linha | null = null;
  try {
    const slug = texto(corpo.slug, 100).trim().toLowerCase();
    barbearia = slug
      ? await um(banco, "barbearias", [["slug", "eq", slug]], { colunas: "id,nome,slug,fuso,logo,cor,cidade,uf,bairro" })
      : null;
    if (!barbearia) return erro("Não encontramos essa barbearia. Confira o endereço do link.", 404);
    const b = barbearia.id as string;

    const limite = acao === "agendar" ? "agendar" : acao === "consultar" || acao === "cancelar" ? "codigo" : "ver";
    let telHash: string | null = null;
    if (acao === "agendar") {
      const tel = await banco.rpc<string | null>("normalizar_telefone", { telefone: texto(corpo.telefone, 30) });
      if (tel) telHash = await resumir(deps.chaveResumo, `tel:${tel}`);
    }
    const pode = await banco.rpc<boolean>("srv_link_tentar", {
      p_barbearia: b,
      p_acao: limite,
      p_ip_hash: await resumir(deps.chaveResumo, `ip:${ip(req)}`),
      p_tel_hash: telHash,
    });
    if (!pode) return erro(MUITAS, 429);

    if (acao === "consultar" || acao === "cancelar") {
      const codigo = texto(corpo.codigo, 64);
      if (!CODIGO.test(codigo)) return erro(SEM_CODIGO, 404);
      const r = await banco.rpc(acao === "consultar" ? "srv_link_consultar" : "srv_link_cancelar", {
        p_barbearia: b,
        p_codigo_hash: await sha256(codigo),
      });
      return r ? json({ agendamento: r, barbearia: publica(barbearia) }) : erro(SEM_CODIGO, 404);
    }

    if (acao === "dados") {
      const dados = await banco.rpc<Linha>("agenda_publica", { p_slug: barbearia.slug });
      const unidades = await banco.listar("unidades", [["barbearia_id", "eq", b]], { colunas: "id,endereco" });
      const excecoes = await banco.listar("servico_barbeiro", [["barbearia_id", "eq", b]], {
        colunas: "servico_id,barbeiro_id,preco,duracao_min,faz",
      });
      const dias = await banco.rpc<number>("config_numero", { p_barbearia: b, p_chave: "link_dias_max", p_padrao: 30 });
      return json({
        barbearia: publica(barbearia),
        unidades: (dados.unidades as Linha[]).map((u) => ({ ...u, endereco: unidades.find((x) => x.id === u.id)?.endereco ?? null })),
        servicos: dados.servicos,
        barbeiros: dados.barbeiros,
        excecoes,
        dias_max: Number(dias),
      });
    }

    const unidade = texto(corpo.unidade, 40);
    const servicos = Array.isArray(corpo.servicos) ? corpo.servicos.map((s) => texto(s, 40)) : [];
    const barbeiro = corpo.barbeiro ? texto(corpo.barbeiro, 40) : null;
    if (!UUID.test(unidade) || (barbeiro && !UUID.test(barbeiro))) return erro("Pedido inválido");
    if (!servicos.length || servicos.length > 8 || !servicos.every((s) => UUID.test(s))) return erro("Escolha pelo menos um serviço");

    if (acao === "horarios") {
      const dia = texto(corpo.dia, 10);
      if (!DIA.test(dia) || Number.isNaN(Date.parse(dia))) return erro("Dia inválido");
      const linhas = await banco.rpc<{ inicio: string }[]>("srv_horarios_livres", {
        p_barbearia: b, p_unidade: unidade, p_servicos: servicos, p_barbeiro: barbeiro, p_dia: dia,
      });
      return json({ horarios: [...new Set(linhas.map((l) => new Date(l.inicio).toISOString()))].sort() });
    }

    const inicio = texto(corpo.inicio, 40);
    const codigo = texto(corpo.codigo, 64);
    if (!INSTANTE.test(inicio) || Number.isNaN(Date.parse(inicio)) || !CODIGO.test(codigo)) return erro("Pedido inválido");
    const r = await banco.rpc("srv_link_agendar", {
      p_barbearia: b, p_unidade: unidade, p_servicos: servicos, p_barbeiro: barbeiro, p_inicio: inicio,
      p_nome: texto(corpo.nome, 80), p_telefone: texto(corpo.telefone, 30), p_codigo_hash: await sha256(codigo),
    });
    return json({ agendamento: r, barbearia: publica(barbearia) });
  } catch (e) {
    // P0001 = frase nossa, escrita para quem está usando
    if (e instanceof ErroBanco && e.codigo === "P0001") return erro(e.message, 409);
    await registrarErro(banco, barbearia?.id, "agendar-publico", e, { acao });
    return erro("Algo deu errado do nosso lado. Tente de novo.", 500);
  }
}

// o id interno não precisa sair
const publica = ({ id: _id, ...resto }: Linha) => resto;
