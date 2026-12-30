-- resumos do dono, mentor, convite do Google, acesso e repetição
create function t.como(n text) returns void language sql as
$$ select set_config('request.jwt.claim.sub', case when n is null then '' else t.id(n)::text end, false) $$;

insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values
  (t.id('cxA'), t.id('A'), 'fran_a_61', 'conectada'), (t.id('cxB'), t.id('B'), 'fran_b_61', 'conectada');
insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values (t.id('A'), '00:00', '00:00');

-- só o dono grava o telefone; gerente grava o link; outra barbearia não vê nada
select t.como('gerente_a');
select t.erro($$select salvar_avisos_dono(t.id('A'), '47999990000', true, true)$$, 'não permite');
select salvar_link_google(t.id('A'), 'https://g.page/r/abc/review');
select t.erro($$select salvar_link_google(t.id('A'), 'https://site-qualquer.com/x')$$, 'link de avaliação');
select t.como('dono_a');
select t.erro($$select salvar_avisos_dono(t.id('A'), '123', true, true)$$, 'Telefone inválido');
select salvar_avisos_dono(t.id('A'), '(47) 99999-0000', true, true);
select t.ok((ver_avisos_dono(t.id('A'))->>'telefone') = '5547999990000', 'telefone normalizado');
select t.como('dono_b');
select t.erro($$select ver_avisos_dono(t.id('A'))$$, 'Sem acesso');
select t.erro($$select salvar_avisos_dono(t.id('A'), '47999990000', true, true)$$, 'Sem acesso');
select t.erro($$select salvar_link_google(t.id('A'), '')$$, 'Sem acesso');
select t.como('recep_a');
select t.erro($$select ver_avisos_dono(t.id('A'))$$, 'não permite');
select t.como(null);

create temp table d as select current_date - (extract(isodow from current_date)::int - 1) - 7 as seg;

-- uma venda de R$ 40 na segunda passada
insert into comandas (id, barbearia_id, unidade_id, cliente_id, barbeiro_id, numero, status, subtotal, total, primeira_fechada_em, fechada_em)
  select t.id('c61'), t.id('A'), t.id('uA'), t.id('joao'), t.id('b1'), 9061, 'fechada', 40, 40, t.em('10:00', seg), t.em('10:00', seg) from d;
insert into comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, qtd, preco_unit, total)
  values (t.id('A'), t.id('uA'), t.id('c61'), 'servico', t.id('corte'), 'Corte', 1, 40, 40);

-- antes da hora nada sai
select t.ok(enfileirar_resumos((select t.em('07:59', seg) from d)) = 0, 'cedo demais');
select t.ok(enfileirar_resumos((select t.em('19:59', seg) from d)) = 0, 'antes das 20h e fora da janela do mentor');
-- mentor segunda 8h, uma vez
select t.ok(enfileirar_resumos((select t.em('08:00', seg) from d)) = 1, 'mentor');
select t.ok(enfileirar_resumos((select t.em('08:10', seg) from d)) = 0, 'mentor não repete');
select t.ok((select texto like 'Mentor da semana%faltam dados%' from fila_envio where motivo = 'resumo_mentor'), 'sem dado, diz que falta');
-- diário, uma vez
select t.ok(enfileirar_resumos((select t.em('20:00', seg) from d)) = 1, 'diario');
select t.ok(enfileirar_resumos((select t.em('20:10', seg) from d)) = 0, 'diario não repete');
select t.ok((select telefone = '5547999990000' and not proativa and texto like '%Faturado: R$ 40,00%'
  and texto like '%Atendimentos: 1%' and texto like '%Ticket médio: R$ 40,00%' and texto like '%Destaque: Um%'
  and texto like '%horário vago em%' from fila_envio where motivo = 'resumo_dono'), 'números do resumo');
select t.ok((select count(*) = 2 from fila_envio where barbearia_id = t.id('A') and motivo like 'resumo%'), 'só dois');
select t.ok((select count(*) = 0 from fila_envio where barbearia_id = t.id('B')), 'B sem telefone não recebe');
select t.ok((select count(*) = 0 from logs_erro where funcao = 'enfileirar_resumos'), 'sem erro');
-- vagos de amanhã (horário passado não conta, por isso a data futura): 9 a 12 e 13 a 19, corte de 30 min
select t.ok(resumo_vagos(t.id('A'), current_date + 1) like E'Vagos em % (cabem 36 de Corte):\nDois: 09:00, 09:30, 10:00 e mais 15\nUm: %', 'vagos de amanhã: ' || resumo_vagos(t.id('A'), current_date + 1));
-- dia seguinte (terça): só o diário, sem o mentor
select t.ok(enfileirar_resumos((select t.em('08:00', seg + 1) from d)) = 0, 'mentor só segunda');

-- recepção não lê o resumo; gerente lê; outra barbearia não
grant select on d to authenticated;
select t.como('recep_a'); set role authenticated;
select t.ok((select count(*) = 0 from fila_envio where motivo like 'resumo%'), 'recepção não lê resumo');
reset role; select t.como('gerente_a'); set role authenticated;
select t.ok((select count(*) = 2 from fila_envio where motivo like 'resumo%'), 'gerente lê');
reset role; select t.como('dono_b'); set role authenticated;
select t.ok((select count(*) = 0 from fila_envio), 'B não lê A');
select t.ok((select count(*) = 0 from avisos_dono), 'B não lê avisos de A');
select t.erro($$update avisos_dono set telefone = '1'$$, 'permission denied');
select t.erro($$select enfileirar_resumos()$$, 'permission denied');
reset role;
-- a conversa do telefone do dono também fica escondida
select registrar_mensagem(t.id('A'), t.id('cxA'), '5547999990000', 'saida', 'ia', 'texto', 'resumo', 'w61');
select t.como('recep_a'); set role authenticated;
select t.ok((select count(*) = 0 from mensagens where wa_id = 'w61'), 'recepção não lê a mensagem');
reset role; select t.como('dono_a');

-- desligar cancela o pendente
select salvar_avisos_dono(t.id('A'), '47999990000', false, true);
select t.ok((select status = 'cancelado' from fila_envio where motivo = 'resumo_dono'), 'desligado cancela');
select t.como(null);

-- Google: convida quem respondeu, com qualquer nota (escolher só quem gostou é proibido), uma vez por cliente
insert into comandas (id, barbearia_id, unidade_id, cliente_id, barbeiro_id, numero, status)
  select t.id('g' || n), t.id('A'), t.id('uA'), t.id(case when n = 3 then 'pedro' else 'joao' end), t.id('b1'), 9070 + n, 'cancelada' from generate_series(1, 3) n;
insert into pesquisas (barbearia_id, unidade_id, comanda_id, cliente_id, barbeiro_id)
  select t.id('A'), t.id('uA'), t.id('g' || n), t.id(case when n = 3 then 'pedro' else 'joao' end), t.id('b1') from generate_series(1, 3) n;
select t.ok((select count(*) = 0 from fila_envio where motivo = 'avaliacao'), 'sem nota não convida');
update pesquisas set nota = 2 where comanda_id = t.id('g3');
select t.ok((select count(*) = 1 from fila_envio where motivo = 'avaliacao'), 'nota baixa também recebe o convite');
update pesquisas set nota = 5 where comanda_id = t.id('g1');
update pesquisas set nota = 5 where comanda_id = t.id('g1');
update pesquisas set nota = 5 where comanda_id = t.id('g2');
select t.ok((select count(*) = 2 from fila_envio where motivo = 'avaliacao'), 'uma vez por cliente');
select t.ok((select bool_and(texto like '%https://g.page/r/abc/review%' and texto !~* 'brinde|desconto|ganh|gostou') from fila_envio where motivo = 'avaliacao'), 'texto sem brinde');
-- sem link: desligado
select t.como('dono_a'); select salvar_link_google(t.id('A'), ''); select t.como(null);
select t.ok((select bool_and(status = 'cancelado') from fila_envio where motivo = 'avaliacao'), 'sem link cancela');
insert into comandas (id, barbearia_id, unidade_id, cliente_id, barbeiro_id, numero, status)
  values (t.id('g4'), t.id('A'), t.id('uA'), t.id('pedro'), t.id('b1'), 9074, 'cancelada');
insert into pesquisas (barbearia_id, unidade_id, comanda_id, cliente_id, barbeiro_id, nota)
  values (t.id('A'), t.id('uA'), t.id('g4'), t.id('pedro'), t.id('b1'), 5);
select t.ok((select count(*) = 2 from fila_envio where motivo = 'avaliacao'), 'sem link não convida');
select t.ok((select count(*) = 0 from logs_erro where funcao = 'convite_google'), 'sem erro');
