// /leituras: conversas antigas entram pelo webhook, a rotina lê (IA de mentira) e a tela decide.
import { receber } from '../../../supabase/functions/whatsapp-entrada/logica.ts';
import { rotina } from '../../../supabase/functions/rotina/logica.ts';
import { segredoDaInstancia } from '../../../supabase/functions/_comum/segredo.ts';

const raiz = document.getElementById('root');
raiz.innerHTML = '<h1 style="font:600 20px system-ui;margin:12px">Leitura das conversas</h1><pre id="r" style="margin:12px;font:13px monospace;white-space:pre-wrap"></pre>';
const r = document.getElementById('r');
let bons = 0, ruins = 0;
const diz = (t) => { r.textContent += t + '\n'; };
const ok = (c, t) => { c ? bons++ : ruins++; diz(`${c ? 'ok   ' : 'FALHA'} ${t}`); };
const deps = window.copiaDeps, { banco } = deps;
deps.segredoWebhook ??= 'copia';
const sql = window.copiaSql;
const um = async (q) => (await sql(q))[0];
const seg = (d) => Math.floor(Date.now() / 1000 - d * 86400);
const m = (id, tel, nossa, texto, d, pushName = '') => ({ key: { id, remoteJid: `${tel}@s.whatsapp.net`, fromMe: nossa }, message: { conversation: texto }, messageTimestamp: seg(d), pushName });
const roda = async (tarefa) => (await rotina(new Request('https://x', { method: 'POST', headers: { 'x-rotina-segredo': 'copia' }, body: JSON.stringify({ tarefa }) }), deps)).json();
try {
  const b = (await um("select id from barbearias where slug='teste'")).id;
  const nova = await banco.inserir('conexoes_whatsapp', { barbearia_id: b, instancia: 'copia_' + Date.now(), status: 'conectada', barbeiro_id: (await um("select id from barbeiros where nome like 'T%' limit 1")).id });
  const cabec = { 'x-fran-segredo': await segredoDaInstancia(deps.segredoWebhook, nova.instancia) };
  const mandar = async (data, h = cabec) => receber(new Request(`https://x/w?i=${nova.instancia}`, { method: 'POST', headers: h, body: JSON.stringify({ event: 'messages.set', instance: nova.instancia, data }) }), deps, () => {});
  const lote = [], tel = (i) => `55479777${String(i).padStart(5, '0')}`;
  for (let i = 0; i < 40; i++) {
    lote.push(m(`${nova.id}e${i}`, tel(i), false, i % 4 === 0 ? 'mãe, chego já' : `quanto é o corte? sou o cliente ${i}`, 3, `Contato ${i}`));
    lote.push(m(`${nova.id}s${i}`, tel(i), true, 'Fala chefe, bora marcar?', 2.9));
  }
  ok((await mandar(lote, {})).status === 401, 'sem segredo não entra');
  ok((await (await mandar(lote)).json()).guardadas === 0, 'sem a pessoa pedir, nada é guardado');
  await banco.rpc('srv_leitura_esperar', { p_conexao: nova.id, p_quer: true });
  ok((await (await mandar(lote)).json()).guardadas === 80, '80 mensagens guardadas');
  ok((await (await mandar(lote)).json()).guardadas === 0, 'repetidas não entram');
  await banco.atualizar('leituras', [['conexao_id', 'eq', nova.id]], { recebida_em: new Date(Date.now() - 300000).toISOString() });
  let pedidos = 0;
  deps.ia = { completar: async (p) => {
    pedidos++;
    if (p.uso === 'conversa') return { texto: '{"resumo":"Curto","saudacao":"Fala chefe"}', chamadas: [] };
    if (pedidos === 2) throw new Error('IA fora do ar'); // um pedaço falha e volta depois
    const c = [...p.turnos[0].texto.matchAll(/<conversa n="(\d)" contato="([^"]*)">\n([^<]*)/g)];
    return { texto: 'Aqui: ' + JSON.stringify({ conversas: c.map(([, n, nome, t]) => /mãe/.test(t) ? { n: +n, assunto: 'pessoal', nome } : { n: +n, assunto: 'cliente', nome, oportunidade: { tipo: 'nao_fechou', motivo: 'Perguntou o corte', mensagem: 'Bora?', servico: 'corte' }, amostra: { saudacao: 'Fala chefe' } }) }), chamadas: [] };
  } };
  const v = await roda('leituras');
  ok(v.lidas === 40 && v.resumidas === 1 && v.falhas === 1, `rotina: ${JSON.stringify(v)} em ${pedidos} pedidos à IA`);
  const l = await um(`select * from leituras where conexao_id='${nova.id}'`);
  ok(l.status === 'pronta' && l.pessoais === 10 && l.oportunidades === 30 && l.clientes_novos === 30 && l.rascunho?.saudacao === 'Fala chefe', `leitura: ${l.status}, ${l.pessoais} pessoais, ${l.oportunidades} para recuperar, ${l.clientes_novos} clientes`);
  ok((await um(`select count(*)::int n from leitura_mensagens where leitura_id='${l.id}'`)).n === 0, 'texto apagado');
  const d = await roda('leituras_dia');
  ok(d.quantidade === 0, `rotina do dia: ${JSON.stringify(d)}`);
} catch (e) { ruins++; diz('FALHA ' + (e.stack ?? e)); }
diz(`\n${bons} certas, ${ruins} erradas`);
