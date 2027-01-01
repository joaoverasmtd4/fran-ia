-- leitura das conversas, oportunidades e jeito aprendido
insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values (t.id('A'), '00:00', '00:00');
insert into conexoes_whatsapp (id, barbearia_id, instancia, status, numero) values (t.id('cx'), t.id('A'), 'fran_a_1', 'conectada', '5547911112222');
insert into conexoes_whatsapp (id, barbearia_id, barbeiro_id, instancia, status) values (t.id('cx1'), t.id('A'), t.id('b1'), 'fran_a_2', 'conectada');
create function t.msg(i text, tel text, b boolean, x text, dias numeric, n text default null) returns jsonb language sql as
$$ select jsonb_build_object('i', i, 't', tel, 'b', b, 'x', x, 'q', extract(epoch from now() - dias * interval '1 day')::bigint, 'n', n) $$;

-- sem a pessoa pedir, nada é guardado
select t.ok(srv_leitura_receber(t.id('cx'), jsonb_build_array(t.msg('a0', '47990000001', false, 'oi', 3))) = 0, 'sem pedido não guarda');
select srv_leitura_esperar(t.id('cx'), true); select srv_leitura_esperar(t.id('cx'), true);
select t.ok((select count(*) = 1 from leituras where status = 'esperando'), 'pedir duas vezes é uma leitura só');
select srv_leitura_esperar(t.id('cx'), false);
select t.ok((select count(*) = 0 from leituras where status = 'esperando'), 'desistiu antes de conectar');
select srv_leitura_esperar(t.id('cx'), true);

select t.ok(srv_leitura_receber(t.id('cx'), jsonb_build_array(
  t.msg('a1', '47990000001', false, 'Quanto tá o corte?', 5, 'Caio'), t.msg('a2', '47990000001', true, 'Fala meu rei! Tá 40', 4.9),
  t.msg('b1', '47990000002', false, 'Tem horário hoje?', 2, 'Davi'),
  t.msg('c1', '47990000003', false, 'Mãe, chego às 8', 1, 'Mãe'),
  t.msg('d1', '47990000004', true, 'Boa tarde', 10),
  t.msg('e1', '47990000005', false, 'velha demais', 200, 'Velho'),
  t.msg('f1', '5547911112222', false, 'eu mesmo', 1),
  t.msg('g1', '+1 555 123 4567', false, 'gringo', 1),
  t.msg('h1', '47992201622', false, 'volto semana que vem', 40, 'Joãozinho'),
  t.msg('k1', '47990000007', false, 'valeu', 30, '12345')), 2) = 7, 'guarda só o que vale');
select t.ok(srv_leitura_receber(t.id('cx'), jsonb_build_array(t.msg('a1', '47990000001', false, 'Quanto tá o corte?', 5, 'Caio'))) = 0, 'mensagem repetida não entra de novo');
select t.ok((select status = 'recebendo' and mensagens = 7 and sem_numero = 2 from leituras where status = 'recebendo'), 'andamento');
select t.ok(srv_leitura_proxima() is null, 'espera parar de chegar');
update leituras set recebida_em = now() - interval '5 minutes' where status = 'recebendo';
create temp table pego as select srv_leitura_proxima() as v;
select t.ok((select v->>'etapa' = 'ler' and jsonb_array_length(v->'conversas') = 5 from pego), 'cinco conversas em que o contato escreveu');
select t.ok((select total = 5 and status = 'lendo' from leituras where origem = 'historico' and status = 'lendo'), 'total certo');
select t.ok(srv_leitura_proxima() is null, 'duas rotinas juntas não leem a mesma');

-- João já tem horário marcado: não é oportunidade
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select srv_criar_agendamento(t.id('A'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'));
select set_config('request.jwt.claim.sub', '', true);
do $$
declare v_id uuid := (select (v->>'leitura')::uuid from pego); r jsonb; op jsonb := '{"tipo":"nao_fechou","motivo":"Perguntou o preço e sumiu","mensagem":"Fala Caio! Bora marcar?","servico":"CORTE"}';
begin
  r := srv_leitura_gravar(v_id, jsonb_build_array(
    jsonb_build_object('telefone', '5547990000001', 'assunto', 'cliente', 'nome', 'Caio', 'ja_cliente', true, 'oportunidade', op, 'amostra', '{"saudacao":"Fala meu rei"}'::jsonb),
    jsonb_build_object('telefone', '5547990000002', 'assunto', 'cliente', 'nome', null, 'oportunidade', op || '{"tipo":"sem_resposta"}'),
    jsonb_build_object('telefone', '5547990000003', 'assunto', 'pessoal', 'nome', 'Mãe', 'oportunidade', op),
    jsonb_build_object('telefone', '5547992201622', 'assunto', 'cliente', 'nome', 'João', 'oportunidade', op || '{"tipo":"sumiu"}'),
    jsonb_build_object('telefone', '5547990000007', 'assunto', 'cliente', 'nome', '', 'oportunidade', op || '{"tipo":"inventado"}'),
    jsonb_build_object('telefone', '5547999999999', 'assunto', 'cliente', 'nome', 'Fantasma', 'oportunidade', op)));
  perform t.ok((r->>'lidas')::int = 5 and (r->>'oportunidades')::int = 2, 'duas oportunidades: ' || r::text);
end $$;
select t.ok((select count(*) = 0 from leitura_mensagens), 'texto apagado depois de lido');
select t.ok(exists (select 1 from clientes where nome = 'Caio' and marcadores = '{"Cliente antigo"}') and exists (select 1 from clientes where nome = 'Davi' and marcadores = '{}'), 'clientes criados');
select t.ok(not exists (select 1 from clientes where nome in ('Mãe','Fantasma','12345')) and (select nome = 'João Ávila' from clientes where id = t.id('joao')), 'pessoal e sem nome ficam de fora; cadastro não muda');
select t.ok((select servico_id = t.id('corte') from oportunidades where telefone = '5547990000001'), 'serviço pelo nome, do catálogo');
select t.ok((select lidas = 5 and pessoais = 1 and clientes_novos = 2 and oportunidades = 2 from leituras where origem = 'historico' and status = 'lendo'), 'contagem');

-- jeito
create temp table pego2 as select srv_leitura_proxima() as v;
select t.ok((select v->>'etapa' = 'resumir' and v->'amostras' = '[{"saudacao":"Fala meu rei"}]' from pego2), 'resume no fim');
select srv_leitura_concluir((select (v->>'leitura')::uuid from pego2), '{"resumo":"Curto e animado","saudacao":"Fala meu rei","expressoes":["meu rei","chama no 47 99999-1234","só R$ 40"],"exemplos":["Bora marcar"],"respostas":[{"pergunta":"Tem estacionamento?","resposta":"Tem na frente"},{"pergunta":"Preço?","resposta":"R$ 40"}],"extra":"x"}');
select t.ok((select status = 'pronta' and rascunho = '{"resumo":"Curto e animado","saudacao":"Fala meu rei","expressoes":["meu rei"],"exemplos":["Bora marcar"],"respostas":[{"pergunta":"Tem estacionamento?","resposta":"Tem na frente"}]}' from leituras where origem = 'historico' and rascunho is not null), 'rascunho sem preço, telefone nem campo estranho');
select t.ok((select jeito_de_falar = '{}' from ia_config where barbearia_id = t.id('A')), 'nada muda sem o sim');

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from leituras) and (select count(*) = 0 from oportunidades), 'outra barbearia não vê');
select t.erro(format('select oportunidade_dispensar(%L)', gen_random_uuid()), 'não encontrada');
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.ok((select count(*) = 0 from oportunidades), 'barbeiro não vê as do número da barbearia');
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.ok((select count(*) = 2 from oportunidades) and (select count(*) = 0 from leituras), 'recepção vê oportunidades, não o aprendizado');
select t.erro($$ select amostras from leituras $$, 'permission denied');
select t.erro($$ update oportunidades set status = 'enviada' $$, 'permission denied');
select t.erro($$ select srv_leitura_proxima() $$, 'permission denied');
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$
declare l uuid := (select id from leituras where rascunho is not null); a uuid; b uuid; r jsonb;
begin
  perform leitura_decidir(l, true);
  perform t.ok((select jeito_de_falar->>'saudacao' = 'Fala meu rei' from ia_config where barbearia_id = t.id('A')) and (select decisao = 'aplicado' from leituras where id = l), 'aplicado no sim');
  perform jeito_esquecer(t.id('cx'));
  perform t.ok((select jeito_de_falar = '{}' from ia_config where barbearia_id = t.id('A')), 'esquecido');
  select id into a from oportunidades where telefone = '5547990000001'; select id into b from oportunidades where telefone = '5547990000002';
  perform t.erro(format('select oportunidade_enviar(%L, '' '')', a), 'Escreva');
  r := oportunidade_enviar(a, ' Fala Caio, bora marcar? ');
  perform t.ok(r->>'recusa' is null and (select status = 'enviada' from oportunidades where id = a), 'mandada: ' || r::text);
  perform t.erro(format('select oportunidade_enviar(%L, ''oi'')', a), 'já foi resolvida');
  perform oportunidade_dispensar(b);
end $$;
reset role;
select t.ok((select count(*) = 1 and min(texto) = 'Fala Caio, bora marcar?' and bool_and(proativa) from fila_envio where motivo = 'oportunidade'), 'uma mensagem na fila, dentro dos limites');
select set_config('request.jwt.claim.sub', '', true);
select registrar_mensagem(t.id('A'), t.id('cx'), '47990000001', 'entrada', 'cliente', 'texto', 'bora', 'z1');
select t.ok((select status = 'respondeu' from oportunidades where telefone = '5547990000001'), 'respondeu');
do $$
declare a uuid;
begin
  a := srv_criar_agendamento(t.id('A'), t.id('uA'), (select id from clientes where nome = 'Caio'), array[t.id('corte')], t.id('b1'), t.em('14:00'), false, 'ia');
  perform t.ok((select status = 'recuperada' and agendamento_id = a from oportunidades where telefone = '5547990000001'), 'recuperada');
  perform t.ok((select origem = 'oportunidade' from dinheiro_recuperado where agendamento_id = a), 'conta no dinheiro recuperado');
end $$;

-- número do barbeiro: o jeito vale só nele; e leitura do que já está guardado
select registrar_mensagem(t.id('A'), t.id('cx1'), '47990000011', 'entrada', 'cliente', 'texto', 'faz sobrancelha?', 'y1', null, 'Enzo');
select registrar_mensagem(t.id('A'), t.id('cx1'), '47990000012', 'entrada', 'cliente', 'texto', 'pessoal', 'y2', null, 'Tia');
update conversas set classificacao = 'pessoal' where telefone = '5547990000012';
select registrar_mensagem(t.id('A'), t.id('cx1'), '47990000011', 'saida', 'humano', 'texto', 'Faço sim parceiro', 'y3');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.erro(format('select leitura_pedir(%L)', t.id('cx1')), 'não permite');
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select leitura_pedir(t.id('cx1'));
select t.erro(format('select leitura_pedir(%L)', t.id('cx1')), 'já está lendo');
reset role;
do $$
declare v jsonb := srv_leitura_proxima();
begin
  perform t.ok(jsonb_array_length(v->'conversas') = 1 and v->'conversas'->0->>'telefone' = '5547990000011' and jsonb_array_length(v->'conversas'->0->'mensagens') = 2, 'pessoal não entra: ' || v::text);
  perform srv_leitura_gravar((v->>'leitura')::uuid, '[{"telefone":"5547990000011","assunto":"cliente","nome":"Enzo","amostra":{"saudacao":"parceiro"},"oportunidade":{"tipo":"nao_fechou","motivo":"x","mensagem":"y"}}]');
  perform t.ok(not exists (select 1 from oportunidades where telefone = '5547990000011'), 'conversa de agora não é oportunidade perdida');
  v := srv_leitura_proxima();
  perform srv_leitura_concluir((v->>'leitura')::uuid, '{"saudacao":"Fala parceiro"}');
end $$;
set local role authenticated;
select leitura_decidir((select id from leituras where conexao_id = t.id('cx1') and rascunho is not null), true);
reset role;
select t.ok((select jeito_de_falar->>'saudacao' = 'Fala parceiro' from conexoes_whatsapp where id = t.id('cx1')) and (select jeito_de_falar = '{}' from ia_config where barbearia_id = t.id('A')), 'jeito só no número dele');

-- todo dia: o que parou sem virar horário
update conversas set ultima_mensagem_em = now() - interval '2 days', oportunidade_lida_em = null where telefone = '5547990000011';
update mensagens set criado_em = now() - interval '2 days' where conversa_id = (select id from conversas where telefone = '5547990000011');
select t.ok(srv_leituras_do_dia() = 1, 'uma conexão com conversa parada');
select t.ok(srv_leituras_do_dia() = 0, 'não repete no mesmo dia');
do $$
declare v jsonb := srv_leitura_proxima();
begin
  perform srv_leitura_gravar((v->>'leitura')::uuid, '[{"telefone":"5547990000011","assunto":"cliente","nome":"Enzo","oportunidade":{"tipo":"nao_fechou","motivo":"Perguntou da sobrancelha","mensagem":"Bora fazer?"}}]');
  perform t.ok(exists (select 1 from oportunidades where telefone = '5547990000011' and status = 'nova'), 'oportunidade do dia');
  perform t.ok(srv_leitura_proxima() is null, 'acabou');
  perform t.ok(not exists (select 1 from leituras where status in ('lendo','resumindo')), 'leitura do dia não pede para aprender');
end $$;
-- falhas seguidas encerram e apagam
select srv_leitura_esperar(t.id('cx'), true);
select srv_leitura_receber(t.id('cx'), jsonb_build_array(t.msg('q1', '47990000021', false, 'oi', 3)));
update leituras set status = 'lendo', falhas = 8 where status = 'recebendo';
select t.ok(srv_leitura_proxima() is null, 'desistiu');
select t.ok((select count(*) = 0 from leitura_mensagens) and exists (select 1 from leituras where status = 'erro'), 'desiste e apaga');
-- o cancelamento também apaga
select srv_leitura_esperar(t.id('cx'), true);
select srv_leitura_receber(t.id('cx'), jsonb_build_array(t.msg('q2', '47990000022', false, 'oi', 3)));
set local role authenticated;
select leitura_cancelar((select id from leituras where status = 'recebendo'));
reset role;
select t.ok((select count(*) = 0 from leitura_mensagens) and (select count(*) = 0 from leitura_conversas), 'cancelou, apagou');
