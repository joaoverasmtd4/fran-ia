import { I, igual, linhas, mundo, type Mundo, ok } from "./apoio.ts";
import { publico } from "../agendar-publico/logica.ts";
import { aparelho } from "../aparelho/logica.ts";

const SESSAO = "1".repeat(32), COD = "a".repeat(32);
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const hora = (h: string) => `${amanha()}T${h}:00-03:00`;

interface Envio { instancia: string; telefone: string; texto: string }
function cenario(m: Mundo, falha = false) {
  const enviados: Envio[] = [];
  const evo = {
    enviarTexto(instancia: string, telefone: string, texto: string) {
      if (falha) return Promise.reject(new Error("fora do ar"));
      enviados.push({ instancia, telefone, texto });
      return Promise.resolve(`wa${enviados.length}`);
    },
  } as unknown as typeof m.deps.evo;
  const pedir = async (corpo: Record<string, unknown>, ip = "200.1.1.1") => {
    const r = await publico(
      new Request("https://x", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ slug: "barbearia-a", ...corpo }) }),
      { banco: m.deps.banco, evo, chaveResumo: "resumo-de-teste" },
    );
    return { status: r.status, corpo: await r.json() };
  };
  return { pedir, enviados, codigo: () => enviados.at(-1)!.texto.match(/: (\d{4})\./)![1] };
}
const teste = (name: string, fn: (m: Mundo) => Promise<void>) =>
  Deno.test({ name, sanitizeOps: false, sanitizeResources: false, fn: async () => {
    const m = await mundo();
    try { await fn(m); } finally { await m.db.close(); }
  } });
const conectar = (m: Mundo) =>
  m.db.exec(`delete from conexoes_whatsapp; insert into conexoes_whatsapp (barbearia_id, unidade_id, instancia, status)
    values ('${I.A}', '${I.uA}', 'inst-teste', 'conectada')`);
const marcar = (c: ReturnType<typeof cenario>, extra: Record<string, unknown> = {}) =>
  c.pedir({ acao: "agendar", unidade: I.uA, servicos: [I.corte], barbeiro: null, inicio: hora("10:00"),
    nome: "Carlos", telefone: "(47) 99111-2222", codigo: COD, ...extra });

teste("sem WhatsApp conectado segue sem código", async (m) => {
  await m.db.exec("update conexoes_whatsapp set status = 'desconectada'");
  const c = cenario(m);
  igual((await c.pedir({ acao: "dados" })).corpo.exige_codigo, false);
  igual((await c.pedir({ acao: "codigo_pedir", telefone: "47991112222" })).status, 409);
  igual((await marcar(c)).status, 200);
  igual(c.enviados.length, 0);
});

teste("código, marcar, meus horários, remarcar e cancelar", async (m) => {
  await conectar(m);
  const c = cenario(m);
  igual((await c.pedir({ acao: "dados" })).corpo.exige_codigo, true);
  igual((await marcar(c)).status, 409);
  const conhecido = await c.pedir({ acao: "codigo_pedir", telefone: "47992201622" });
  const desconhecido = await c.pedir({ acao: "codigo_pedir", telefone: "(47) 99111-2222" });
  igual(conhecido, desconhecido);
  igual(c.enviados.map((e) => e.telefone), ["5547992201622", "5547991112222"]);
  const cod = c.codigo();
  ok(!JSON.stringify(await linhas(m, "select * from link_otp")).includes(`"${cod}"`), "só o resumo");
  ok(!JSON.stringify(await linhas(m, "select texto from mensagens")).includes(cod), "código fora das mensagens");
  ok(!JSON.stringify(await linhas(m, "select * from link_otp")).match(/99111|200\.1/), "sem telefone nem IP");

  const errado = cod === "0000" ? "0001" : "0000";
  igual((await c.pedir({ acao: "codigo_confirmar", telefone: "47991112222", digitos: errado, sessao: SESSAO })).status, 409);
  igual((await c.pedir({ acao: "meus", sessao: SESSAO })).status, 401);
  igual((await c.pedir({ acao: "codigo_confirmar", telefone: "47991112222", digitos: cod, sessao: SESSAO })).status, 200);
  igual((await c.pedir({ acao: "codigo_confirmar", telefone: "47991112222", digitos: cod, sessao: "2".repeat(32) })).status, 409);
  // a sessão é de um telefone só
  igual((await marcar(c, { telefone: "47992201622", sessao: SESSAO })).status, 409);
  igual((await marcar(c, { sessao: SESSAO })).status, 200);

  const meus = await c.pedir({ acao: "meus", sessao: SESSAO });
  igual([meus.status, meus.corpo.horarios.length], [200, 1]);
  ok(!JSON.stringify(meus.corpo).match(/Carlos|99111/), "sem cadastro");
  const id = meus.corpo.horarios[0].id;
  const livres = await c.pedir({ acao: "meu_livres", sessao: SESSAO, agendamento: id, dia: amanha() });
  ok(livres.corpo.horarios.includes(new Date(hora("11:00")).toISOString()), "11:00 livre");
  const r = await c.pedir({ acao: "meu_remarcar", sessao: SESSAO, agendamento: id, inicio: hora("11:00") });
  igual(new Date(r.corpo.horarios[0].inicio).toISOString(), new Date(hora("11:00")).toISOString());
  igual((await c.pedir({ acao: "meu_cancelar", sessao: SESSAO, agendamento: id })).corpo.horarios, []);
  igual((await c.pedir({ acao: "meu_cancelar", sessao: SESSAO, agendamento: id })).status, 200);
});

teste("força bruta e falha no envio", async (m) => {
  await conectar(m);
  const ruim = cenario(m, true);
  igual((await ruim.pedir({ acao: "codigo_pedir", telefone: "47991112222" })).status, 502);
  const c = cenario(m);
  igual((await c.pedir({ acao: "codigo_pedir", telefone: "47991112222" })).status, 200);
  igual(c.enviados.length, 1);
  const cod = c.codigo(), errado = cod === "0000" ? "0001" : "0000";
  const tentar = (digitos: string) => c.pedir({ acao: "codigo_confirmar", telefone: "47991112222", digitos, sessao: SESSAO });
  for (let i = 0; i < 4; i++) igual((await tentar(errado)).status, 409);
  igual((await tentar(errado)).status, 429);
  igual((await tentar(cod)).status, 429);
  igual((await c.pedir({ acao: "codigo_pedir", telefone: "47991112222" })).status, 409);
});

teste("TV e totem pela função", async (m) => {
  const criar = async (tipo: string) => {
    await m.db.exec(`select set_config('request.jwt.claim.sub', (select user_id::text from membros where papel = 'dono' and barbearia_id = '${I.A}'), false)`);
    return (await linhas(m, `select criar_aparelho('${I.uA}', 'x', '${tipo}') r`))[0].r.token as string;
  };
  const tv = await criar("tv"), totem = await criar("totem");
  const pedir = async (corpo: Record<string, unknown>) => {
    const r = await aparelho(new Request("https://x", { method: "POST", body: JSON.stringify(corpo) }), { banco: m.deps.banco });
    return { status: r.status, corpo: await r.json() };
  };
  igual((await pedir({ acao: "tv", token: "0".repeat(64) })).status, 404);
  igual((await pedir({ acao: "totem", token: tv })).status, 404);
  igual((await pedir({ acao: "fila", token: tv, nome: "Ana", telefone: "47933334444", servico: I.corte })).status, 404);
  igual((await pedir({ acao: "checkin", token: tv, telefone: "47933334444" })).status, 404);
  igual((await pedir({ acao: "totem", token: totem })).corpo.barbearia, "Barbearia A");
  const entrada = { acao: "fila", token: totem, nome: "Ana Lima", telefone: "47933334444", servico: I.corte };
  igual((await pedir(entrada)).status, 200);
  igual((await pedir(entrada)).status, 200);
  igual(Number((await linhas(m, "select count(*) n from fila"))[0].n), 1);
  const painel = await pedir({ acao: "tv", token: tv });
  igual(painel.corpo.fila.map((f: { nome: string }) => f.nome), ["Ana"]);
  igual((await pedir({ acao: "checkin", token: totem, telefone: "123" })).status, 409);
  igual((await pedir({ acao: "checkin", token: totem, telefone: "47988880000" })).corpo, { encontrado: false });
});
