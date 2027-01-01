// /conferir: o mesmo pedido pelos quatro caminhos (agenda, link, Fran, comanda) tem de dar o mesmo preço.
import { executar, resumoPreco } from '../../../supabase/functions/atendente/ferramentas.ts';
import { montarSistema } from '../../../supabase/functions/atendente/logica.ts';
import { rotina } from '../../../supabase/functions/rotina/logica.ts';
import { simular } from '../../../supabase/functions/atendente/simulacao.ts';

const raiz = document.getElementById('root');
raiz.innerHTML = '<h1 style="font:600 20px system-ui;margin:12px">Conferência de preço</h1><pre id="r" style="margin:12px;font:13px monospace;white-space:pre-wrap"></pre>';
const r = document.getElementById('r');
let bons = 0, ruins = 0;
const diz = (t) => { r.textContent += t + '\n'; };
const ok = (c, t) => { c ? bons++ : ruins++; diz(`${c ? 'ok   ' : 'FALHA'} ${t}`); };
const deps = window.copiaDeps, { banco } = deps;
const sql = window.copiaSql;
const um = async (q) => (await sql(q))[0];
const pub = async (corpo) => (await fetch('https://copia.invalid/functions/v1/agendar-publico', { method: 'POST', body: JSON.stringify({ slug: 'teste', ...corpo }) })).json();
const dono = '00000000-0000-4000-9000-000000000001';
const comoDono = (q) => sql(`with u as materialized (select set_config('request.jwt.claim.sub','${dono}',false)) select (select count(*) from u) n`).then(() => sql(q));

try {
  const b = (await um("select id from barbearias where slug='teste'")).id, u = (await um('select id from unidades limit 1')).id;
  const corte = (await um("select id from servicos where nome='Corte'")).id, barba = (await um("select id from servicos where nome='Barba'")).id;
  const dia = (await um("select to_char(current_date + 9,'YYYY-MM-DD') d")).d;
  // ---- link
  const dados = await pub({ acao: 'dados' });
  if (!dados.promocoes) diz(JSON.stringify(dados) + JSON.stringify(await sql('select * from logs_erro order by 1 desc limit 3').catch((e) => e.message)));
  ok(dados.promocoes?.length >= 4, `link conta as promoções: ${dados.promocoes?.map((p) => `${p.nome} (${p.como_funciona})`).join('; ')}`);
  for (let i = 0; i < 4; i++) {
    const h = (await pub({ acao: 'horarios', unidade: u, servicos: [corte], dia })).horarios[i * 2];
    const tel = `4798877100${i}`;
    const p = (await pub({ acao: 'preco', unidade: u, servicos: [corte], barbeiro: null, inicio: h, telefone: tel })).preco;
    const m = await pub({ acao: 'agendar', unidade: u, servicos: [corte], barbeiro: null, inicio: h, nome: `Link ${i}`, telefone: tel, codigo: crypto.randomUUID().replace(/-/g, '') });
    const a = await um(`select id, valor_previsto, promo_prevista from agendamentos where inicio='${h}' and cliente_id=(select id from clientes where nome='Link ${i}')`);
    const c = (await comoDono(`select iniciar_atendimento('${a.id}') c`))[0].c;
    const t = (await um(`select total from comandas where id='${c}'`)).total;
    ok(Number(p.total) === Number(m.agendamento.promo.total) && Number(p.total) === Number(t) && Number(p.desconto) > 0,
      `link ${i}, ${m.agendamento.barbeiro}: mostrou ${p.total} (de ${p.cheio}), horário ${m.agendamento.promo.total}, comanda ${t}`);
  }
  // ---- Fran de verdade (ferramentas que mexem na agenda)
  const ana = await um("select * from clientes where nome like 'Ana%'");
  const ctx = () => ({ barbearia: b, unidade: u, fuso: 'America/Sao_Paulo', telefone: ana.telefone, cliente: ana, servicos: [], barbeiros: [], convites: [], feitas: new Set(), falhas: 0, viuHorarios: false, chamarHumano: false });
  const x = ctx(); x.servicos = await sql('select * from servicos'); x.barbeiros = await sql('select * from barbeiros');
  const usa = (n, a) => executar(deps, x, n, a);
  const v = await usa('ver_horarios', { servico_ids: [corte, barba], dia, hora: '15:00' });
  const op = v.hora_pedida?.livre ? v.hora_pedida : v.horarios[0];
  ok(op?.preco_final > 0 && op.promocao_aplicada, `Fran vê o preço no horário: ${JSON.stringify(op)}`);
  const q = await usa('quanto_fica', { servico_ids: [corte, barba], inicio: op.inicio, barbeiro_id: op.barbeiro_id });
  const mk = await usa('marcar', { servico_ids: [corte, barba], inicio: op.inicio, barbeiro_id: op.barbeiro_id });
  ok(q.preco_final === op.preco_final && mk.preco_final === op.preco_final, `quanto_fica ${q.preco_final}, marcar ${mk.preco_final}`);
  ok(mk.premios_que_pode_usar?.length === 1, `avisa do prêmio: ${JSON.stringify(mk.premios_que_pode_usar)}`);
  const pr = await usa('usar_premio', { agendamento_id: mk.agendamento_id, premio_id: mk.premios_que_pode_usar?.[0]?.premio_id });
  ok(pr.ok && pr.preco_final < mk.preco_final, `com o prêmio: ${JSON.stringify(pr)}`);
  ok((await usa('usar_premio', { agendamento_id: mk.agendamento_id, premio_id: 'x' })).ok === false, 'prêmio inventado é recusado');
  const mu = (await usa('meus_horarios', {})).horarios.find((h) => h.agendamento_id === mk.agendamento_id);
  const c = (await comoDono(`select iniciar_atendimento('${mk.agendamento_id}') c`))[0].c;
  const t = (await um(`select total from comandas where id='${c}'`)).total;
  ok(mu.preco_final === pr.preco_final && Number(t) === pr.preco_final, `meus_horarios ${mu.preco_final}, comanda ${t}`);
  // ---- simulação da conversa, com a resposta da IA combinada
  const fala = []; let volta = 0;
  window.copiaIA = (p) => {
    if (p.uso !== 'conversa') return null;
    fala.push(p); volta++;
    return volta === 1 ? { texto: '', chamadas: [{ id: '1', nome: 'ver_horarios', args: { servico_ids: [corte], dia, hora: '09:00' } }] } : { texto: 'Pronto', chamadas: [] };
  };
  const token = JSON.parse(localStorage.getItem('sb-copia-auth-token')).access_token;
  const s = await (await simular(new Request('https://x.invalid', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ barbearia_id: b, mensagens: [{ de: 'cliente', texto: 'quanto fica amanhã 9h?' }] }) }), deps)).json();
  window.copiaIA = null;
  ok(s.texto === 'Pronto' && fala[0].sistema.includes('premios_do_cliente') && fala[0].sistema.includes('como_funciona'), 'a Fran recebe as promoções nos dados');
  ok(/"preco_final":/.test(JSON.stringify(fala[1]?.turnos ?? '').replace(/\\"/g, '"')), 'a simulação mostra o preço com promoção');
  // ---- agenda do painel e rotina
  const pv = (await comoDono(`select prever_preco('${b}','${u}','${ana.id}',null,array['${corte}']::uuid[],'${(await pub({ acao: 'horarios', unidade: u, servicos: [corte], dia })).horarios[3]}') v`))[0].v;
  ok(Number(pv.total) > 0, `painel prevê: ${JSON.stringify(resumoPreco(pv))}`);
  const ro = await rotina(new Request('https://x.invalid', { method: 'POST', headers: { 'x-rotina-segredo': 'copia' }, body: '{"tarefa":"promocoes"}' }), deps);
  ok(ro.status === 200, `rotina de promoções: ${await ro.text()}`);
  void montarSistema;
} catch (e) { ruins++; diz(`FALHA geral: ${e?.stack ?? e}`); }
diz(`\n${bons} certas, ${ruins} erradas`);
