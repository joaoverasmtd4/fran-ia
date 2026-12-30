import { I, igual, linhas, mundo, type Mundo, ok } from "./apoio.ts";
import { publico } from "../agendar-publico/logica.ts";

const COD = "a".repeat(32), COD2 = "b".repeat(32);
const amanha = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const hora = (h: string) => `${amanha()}T${h}:00-03:00`;

async function pedir(m: Mundo, corpo: Record<string, unknown>, ip = "200.1.1.1") {
  const r = await publico(
    new Request("https://x", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ slug: "barbearia-a", ...corpo }) }),
    { banco: m.deps.banco, chaveResumo: "resumo-de-teste" },
  );
  return { status: r.status, corpo: await r.json() };
}
const marcar = (m: Mundo, extra: Record<string, unknown> = {}, ip?: string) =>
  pedir(m, { acao: "agendar", unidade: I.uA, servicos: [I.corte], barbeiro: null, inicio: hora("10:00"),
    nome: "Carlos", telefone: "(47) 99111-2222", codigo: COD, ...extra }, ip);
const total = async (m: Mundo, t: string) => Number((await linhas(m, `select count(*) n from ${t}`))[0].n);
const teste = (name: string, fn: (m: Mundo) => Promise<void>) =>
  Deno.test({ name, sanitizeOps: false, sanitizeResources: false, fn: async () => {
    const m = await mundo();
    // sem WhatsApp conectado o link não pede código (o caminho com código está em link_codigo_test.ts)
    await m.db.exec("update conexoes_whatsapp set status = 'desconectada'");
    try { await fn(m); } finally { await m.db.close(); }
  } });

teste("dados públicos e slug inexistente", async (m) => {
  const r = await pedir(m, { acao: "dados" });
  igual([r.status, r.corpo.barbearia.nome, r.corpo.unidades[0].endereco, r.corpo.servicos.length], [200, "Barbearia A", "Rua 1", 1]);
  ok(!JSON.stringify(r.corpo).includes("João Silva") && !("id" in r.corpo.barbearia), "nada de cliente nem id");
  igual((await pedir(m, { acao: "dados", slug: "nao-existe" })).status, 404);
});

teste("horários, marcar, toque duplo, consultar, cancelar", async (m) => {
  const h = await pedir(m, { acao: "horarios", unidade: I.uA, servicos: [I.corte], dia: amanha() });
  ok(h.corpo.horarios.includes(new Date(hora("10:00")).toISOString()), "10:00 livre");
  const [a, b] = await Promise.all([marcar(m), marcar(m)]);
  igual([a.status, b.status, await total(m, "agendamentos"), await total(m, "link_codigos")], [200, 200, 1, 1]);
  igual([a.corpo.agendamento.barbeiro, a.corpo.agendamento.valor], ["Beto", 40]);
  igual((await linhas(m, "select origem, c.telefone from agendamentos a join clientes c on c.id = a.cliente_id"))[0],
    { origem: "link", telefone: "5547991112222" });
  ok(!(await linhas(m, "select codigo_hash from link_codigos"))[0].codigo_hash.includes(COD), "só o hash");
  ok(!JSON.stringify(await linhas(m, "select chave from link_tentativas")).match(/200\.1\.1\.1|99111/), "só resumo");
  const c = await pedir(m, { acao: "consultar", codigo: COD });
  igual([c.status, c.corpo.agendamento.pode_cancelar, JSON.stringify(c.corpo).includes("Carlos")], [200, true, false]);
  igual((await pedir(m, { acao: "cancelar", codigo: COD })).corpo.agendamento.status, "cancelado");
  igual((await pedir(m, { acao: "cancelar", codigo: COD })).status, 200);
});

teste("recusas usam a mesma frase e não deixam cadastro", async (m) => {
  igual((await marcar(m)).status, 200);
  const tomado = await marcar(m, { telefone: "47933334444", codigo: COD2 });
  const repetido = await marcar(m, { codigo: COD2 });
  await m.db.exec(`insert into config (barbearia_id, chave, valor) values ('${I.A}', 'lista_negra_efeito', '"nao_marcar"');
    update clientes set lista_negra = true where id = '${I.joao}'`);
  const negra = await marcar(m, { telefone: "47992201622", codigo: COD2, inicio: hora("11:00") });
  igual([tomado.status, repetido.corpo, negra.corpo], [409, tomado.corpo, tomado.corpo]);
  igual(await total(m, "clientes where telefone = '5547933334444'"), 0);
  igual(await total(m, "link_codigos"), 1);
});

teste("limite de horários futuros por telefone", async (m) => {
  for (let i = 0; i < 3; i++) {
    igual((await marcar(m, { inicio: hora(`1${i}:00`), codigo: String(i).repeat(32) })).status, 200);
  }
  igual((await marcar(m, { inicio: hora("15:00"), codigo: "f".repeat(32) })).status, 409);
  igual(await total(m, "agendamentos"), 3);
});

teste("dados inválidos", async (m) => {
  const tel = await marcar(m, { telefone: "1234" });
  igual([tel.status, tel.corpo.erro], [409, "Telefone inválido: informe um celular com DDD"]);
  igual((await marcar(m, { nome: " " })).status, 409);
  igual((await marcar(m, { inicio: "amanhã" })).status, 400);
  igual((await marcar(m, { servicos: [] })).status, 400);
  igual((await marcar(m, { codigo: "abc" })).status, 400);
  igual(await total(m, "agendamentos"), 0);
});

teste("excesso de tentativas e código errado", async (m) => {
  for (let i = 0; i < 30; i++) igual((await pedir(m, { acao: "consultar", codigo: COD2 })).status, 404);
  igual((await pedir(m, { acao: "consultar", codigo: COD2 })).status, 429);
  igual((await pedir(m, { acao: "cancelar", codigo: COD2 }, "200.9.9.9")).status, 404);
  for (let i = 0; i < 6; i++) await marcar(m, { codigo: COD, inicio: hora("10:00") }, `10.0.0.${i}`);
  igual((await marcar(m, {}, "10.0.1.1")).status, 429); // mesmo telefone, outro endereço
});

teste("anon e usuário logado não chamam as funções do servidor", async (m) => {
  const r = await linhas(m, `select p.proname from pg_proc p where proname like 'srv_link%'
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`);
  igual(r, []);
});
