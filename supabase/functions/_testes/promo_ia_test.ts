// promo-ia, simulador e rotina de resumos. IA e WhatsApp simulados.
import { chama, I, id, igual, linhas, mundo, type Mundo, ok } from "./apoio.ts";
import { type DepsPromo, promoIa } from "../promo-ia/logica.ts";
import { simular } from "../atendente/simulacao.ts";
import { rotina } from "../rotina/logica.ts";
import { isoLocal } from "../atendente/ferramentas.ts";

const teste = (name: string, fn: (m: Mundo) => Promise<void>) =>
  Deno.test({ name, sanitizeOps: false, sanitizeResources: false, fn: async () => {
    const m = await mundo();
    try { await fn(m); } finally { await m.db.close(); }
  } });

const total = async (m: Mundo, t: string) => Number((await linhas(m, `select count(*) n from ${t}`))[0].n);

// registrar_peca_pedida precisa do usuário logado
function depsPromo(m: Mundo): DepsPromo {
  return {
    ...m.deps,
    bancoDoUsuario: (t) => ({
      ...m.deps.banco,
      rpc: async <T>(f: string, a?: Record<string, unknown>) => {
        const usuario = await m.deps.usuarioDoToken(t);
        await m.db.query("select set_config('request.jwt.claim.sub', $1, false)", [usuario]);
        try {
          return await m.deps.banco.rpc<T>(f, a);
        } finally {
          await m.db.query("select set_config('request.jwt.claim.sub', '', false)");
        }
      },
    }),
  };
}
const outra = async (m: Mundo) => {
  await m.db.exec(`insert into barbearias (id, nome, slug) values ('${id(90)}', 'B', 'barbearia-b');
    insert into servicos (id, barbearia_id, nome, duracao_min, preco) values ('${id(91)}', '${id(90)}', 'Corte B', 30, 50);`);
};
const pedir = async (m: Mundo, corpo: unknown, token = "dono") => {
  const r = await promoIa(
    new Request("https://x/promo-ia", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) }),
    depsPromo(m),
  );
  return { status: r.status, corpo: await r.json() };
};
const fala = (t: string, barbearia = I.A) => ({ barbearia_id: barbearia, conversa: [{ de: "dono", texto: t }] });
const regra = { gatilho: { tipo: "a_cada_n_servicos", n: 5 }, premio: { tipo: "servico_gratis", servico_id: I.corte } };

teste("promo-ia: devolve a regra válida e não grava promoção", async (m) => {
  m.roteiro = [chama("responder", { situacao: "pronta", nome: "Fidelidade", regra, resumo: "A cada 5, 1 grátis" })];
  const r = await pedir(m, fala("a cada 5 cortes um grátis"));
  igual([r.status, r.corpo.situacao, r.corpo.regra, r.corpo.nome], [200, "pronta", regra, "Fidelidade"]);
  igual([await total(m, "promocoes"), await total(m, "promo_pecas_pedidas")], [0, 0]);
});

teste("promo-ia: no máximo 2 perguntas", async (m) => {
  m.roteiro = [chama("responder", { situacao: "perguntar", perguntas: ["a?", "b?", "c?"] })];
  igual((await pedir(m, fala("quero uma promoção"))).corpo.perguntas, ["a?", "b?"]);
});

teste("promo-ia: id de outra barbearia é recusado e a IA tenta de novo", async (m) => {
  await outra(m);
  const ruim = { ...regra, premio: { tipo: "servico_gratis", servico_id: id(91) } };
  m.roteiro = [chama("responder", { situacao: "pronta", regra: ruim }), chama("responder", { situacao: "pronta", regra })];
  const r = await pedir(m, fala("a cada 5 cortes"));
  igual(r.corpo.regra, regra);
  igual(m.pedidosIA.length, 2);
  ok(!m.pedidosIA[0].sistema.includes("Corte B"), "dados de outra barbearia não vão para a IA");
});

teste("promo-ia: quem não é da barbearia ou não é dono/gerente não usa a IA", async (m) => {
  await outra(m);
  for (const [t, b, s] of [["caixa", I.A, 403], ["estranho", I.A, 403], ["dono", id(90), 403], ["ninguem", I.A, 401]] as const) {
    igual((await pedir(m, fala("oi", b), t)).status, s, t);
  }
  igual((await pedir(m, { barbearia_id: I.A, conversa: [] })).status, 400);
  igual(m.pedidosIA.length, 0);
});

teste("promo-ia: peça que falta é registrada uma vez", async (m) => {
  const resposta = chama("responder", { situacao: "sem_peca", explicacao: "Não tenho clima. O mais perto é dia da semana.", peca: "gatilho de chuva" });
  m.roteiro = [resposta, resposta];
  const a = await pedir(m, fala("desconto quando chover"));
  const b = await pedir(m, fala("desconto quando chover"));
  igual([a.corpo.situacao, a.corpo.peca_registrada, b.corpo.peca_registrada], ["sem_peca", true, true]);
  igual(await linhas(m, "select texto_do_dono t, peca_sugerida p from promo_pecas_pedidas"), [{ t: "desconto quando chover", p: "gatilho de chuva" }]);
  igual(await total(m, "promocoes"), 0);
});

teste("promo-ia: sorteio é recusado sem registrar peça; sem chave avisa", async (m) => {
  m.roteiro = [chama("responder", { situacao: "sem_peca", explicacao: "Sorteio não pode." })];
  igual((await pedir(m, fala("sorteio de um corte"))).corpo.situacao, "recusada");
  igual(await total(m, "promo_pecas_pedidas"), 0);
  m.roteiro = [new Error("sem chave de IA para conversa")];
  const r = await pedir(m, fala("a cada 5"));
  igual(r.status, 503);
  ok(r.corpo.erro.includes("chave"), r.corpo.erro);
});

const sim = async (m: Mundo, corpo: unknown, token = "dono") => {
  const r = await simular(
    new Request("https://x/atendente", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) }),
    m.deps,
  );
  return { status: r.status, corpo: await r.json() };
};
const amanha = () => `${isoLocal(new Date(Date.now() + 86_400_000), "America/Sao_Paulo").slice(0, 10)}T10:00:00-03:00`;

teste("simulador: marca de mentira, sem WhatsApp e sem gravar nada", async (m) => {
  const retrato = async () => [await total(m, "agendamentos"), await total(m, "clientes"), await total(m, "conversas"),
    await total(m, "mensagens"), await total(m, "fila_envio"), await total(m, "eventos_webhook")];
  const antes = await retrato();
  m.roteiro = [
    chama("cadastrar_cliente", { nome: "Teste" }),
    chama("marcar", { servico_ids: [I.corte], inicio: amanha() }),
    { texto: "Marcado para amanhã às 10:00." },
  ];
  const r = await sim(m, { barbearia_id: I.A, mensagens: [{ de: "voce", texto: "marca amanhã 10h" }] });
  igual([r.status, r.corpo.simulacao, r.corpo.texto], [200, true, "Marcado para amanhã às 10:00."]);
  igual(r.corpo.estado.horarios.length, 1);
  ok(r.corpo.acoes.some((a: string) => a.startsWith("Marcaria")), "mostra o que faria");
  igual(await retrato(), antes);
  igual(m.enviadas.length, 0);

  // continua a conversa: o mesmo horário já não está livre, e cancelar também é de mentira
  m.roteiro = [chama("marcar", { servico_ids: [I.corte], inicio: amanha() }), chama("cancelar", { agendamento_id: "sim-1" }), { texto: "Cancelei." }];
  const s = await sim(m, { barbearia_id: I.A, estado: r.corpo.estado, mensagens: [{ de: "voce", texto: "cancela" }] });
  igual(s.corpo.estado.horarios, []);
  ok(JSON.stringify(m.pedidosIA.at(-1)!.turnos).includes("não está livre"));
  igual(await retrato(), antes);
});

teste("simulador: ferramenta de gravação desconhecida não chega ao banco; acesso conferido", async (m) => {
  await outra(m);
  m.roteiro = [chama("registrar_observacao", { texto: "x" }), { texto: "ok" }];
  igual((await sim(m, { barbearia_id: I.A, mensagens: [{ de: "voce", texto: "oi" }] })).status, 200);
  ok(JSON.stringify(m.pedidosIA.at(-1)!.turnos).includes("Não disponível na simulação"));
  const msg = { mensagens: [{ de: "voce", texto: "oi" }] };
  igual((await sim(m, { barbearia_id: id(90), ...msg })).status, 403);
  igual((await sim(m, { barbearia_id: I.A, ...msg }, "caixa")).status, 403);
  igual((await sim(m, { barbearia_id: I.A, ...msg }, "ninguem")).status, 401);
});

teste("rotina de resumos: aceita a tarefa e não repete no mesmo dia", async (m) => {
  await m.db.exec(`insert into avisos_dono (barbearia_id, telefone) values ('${I.A}', '5547999990000')`);
  const rodar = async () => {
    const r = await rotina(
      new Request("https://x", { method: "POST", headers: { "x-rotina-segredo": "rotina-de-teste" }, body: '{"tarefa":"resumos"}' }),
      m.deps,
    );
    igual(r.status, 200);
    await r.body?.cancel();
    // hora fixa: o teste não depende da hora em que roda
    await m.db.query("select enfileirar_resumos((current_date - 1 + time '21:00') at time zone 'America/Sao_Paulo')");
    return await total(m, "fila_envio where motivo = 'resumo_dono' and chave = 'resumo_dia:' || (current_date - 1)");
  };
  igual(await rodar(), 1);
  igual(await rodar(), 1);
});
