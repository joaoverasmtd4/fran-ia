import { lerConversas, lerJsonDaIA } from "../rotina/leituras.ts";
import { receber } from "../whatsapp-entrada/logica.ts";
import { segredoDaInstancia } from "../_comum/segredo.ts";
import { I, igual, mundo, ok } from "./apoio.ts";

const seg = (dias: number) => Math.floor(Date.now() / 1000) - Math.round(dias * 86400);
const msg = (id: string, jid: string, fromMe: boolean, texto: string, dias: number, pushName = "") =>
  ({ key: { id, remoteJid: jid, fromMe }, message: { conversation: texto }, messageTimestamp: seg(dias), pushName });

Deno.test("conversas antigas: só com pedido, com segredo, e viram oportunidade e jeito de falar", async () => {
  igual(lerJsonDaIA('claro!\n```json\n{"a":[1]}\n```'), { a: [1] }, "JSON no meio do texto");
  const m = await mundo();
  const lote = [
    msg("1", "5547990000001@s.whatsapp.net", false, "Quanto tá o corte?", 3, "Caio"),
    msg("2", "5547990000001@s.whatsapp.net", true, "Fala meu rei, tá 40", 2.9),
    msg("3", "5547990000002@s.whatsapp.net", false, "Mãe, chego já", 2, "Mãe"),
    msg("4", "120363@g.us", false, "grupo", 2), msg("5", "999@lid", false, "oi", 2),
  ];
  const mandar = async (i: string, segredo: string) =>
    await receber(new Request(`https://x/whatsapp-entrada?i=${i}`, {
      method: "POST", headers: { "x-fran-segredo": segredo }, body: JSON.stringify({ event: "messages.set", instance: "fran_a_1", data: lote }),
    }), m.deps, () => {});
  const certo = await segredoDaInstancia("mestre-de-teste", "fran_a_1");
  igual((await mandar("fran_a_1", "errado")).status, 401, "segredo errado");
  igual((await mandar("outra", certo)).status, 401, "instância trocada");
  igual((await (await mandar("fran_a_1", certo)).json()).guardadas, 0, "sem pedido");
  await m.deps.banco.rpc("srv_leitura_esperar", { p_conexao: I.cx, p_quer: true });
  igual((await (await mandar("fran_a_1", certo)).json()).guardadas, 3, "três mensagens de duas conversas");
  await m.db.exec("update leituras set recebida_em = now() - interval '5 minutes'");

  m.deps.ia.completar = (p) => {
    if (p.uso === "conversa") return Promise.resolve({ texto: '{"resumo":"Animado","saudacao":"Fala meu rei"}', chamadas: [] });
    const t = (p.turnos[0] as { texto: string }).texto;
    ok(t.includes("Serviços da barbearia: Corte"), "serviços no pedido");
    const n = (nome: string) => Number(new RegExp(`n="(\\d)" contato="${nome}"`).exec(t)![1]);
    return Promise.resolve({ texto: JSON.stringify({ conversas: [
      { n: n("Caio"), assunto: "cliente", nome: "Caio", oportunidade: { tipo: "nao_fechou", motivo: "Perguntou o preço do corte", mensagem: "Fala Caio, bora marcar?", servico: "Corte" }, amostra: { saudacao: "Fala meu rei" } },
      { n: n("Mãe"), assunto: "pessoal", nome: "Mãe" }, { n: 9, assunto: "cliente" }] }), chamadas: [] });
  };
  igual(await lerConversas(m.deps), { lidas: 2, falhas: 0, resumidas: 1 }, "leitura");
  const l = (await m.db.query("select status, pessoais, oportunidades, rascunho->>'saudacao' s from leituras where status = 'pronta'")).rows[0];
  igual(l, { status: "pronta", pessoais: 1, oportunidades: 1, s: "Fala meu rei" }, "fim");
  igual((await m.db.query("select count(*)::int n from leitura_mensagens")).rows[0].n, 0, "nada guardado");
});
