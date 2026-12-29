create temp table ids (n text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
create function t.v(p text) returns uuid language sql as $$ select v from ids where n = p $$;
-- chamada como o servidor (dono do banco no teste), voltando para o usuário
create function t.pagar(p uuid) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  r := public.confirmar_pagamento(p, (select valor from public.cobrancas where id = p));
  set local role authenticated;
  return r;
end $$;
select t.ok(not has_function_privilege('authenticated', 'public.confirmar_pagamento(uuid,numeric)', 'execute')
  and has_function_privilege('service_role', 'public.confirmar_pagamento(uuid,numeric)', 'execute'), 'confirmar só o servidor');
insert into pag_conexoes (barbearia_id, provedor, conta, token_cifrado) values (t.id('A'), 'mercadopago', 'conta', 'cifrado');

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro($$ select token_cifrado from pag_conexoes $$, 'permission denied');
select t.erro($$ select confirmar_pagamento(gen_random_uuid(), 1) $$, 'permission denied');
select t.ok((select count(*) = 1 from (select provedor from pag_conexoes) x), 'dono vê a conexão');
insert into politicas (barbearia_id, exigir_sinal_quando, sinal_pct, taxa_falta) values (t.id('A'), 'sempre', 50, 30);

-- sinal
do $$
declare a uuid; k uuid; c uuid; r jsonb; cx uuid;
begin
  a := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte'), t.id('barba')], t.id('b1'), t.em('10:00'));
  k := criar_cobranca(t.id('A'), 'sinal', a);
  perform t.ok(criar_cobranca(t.id('A'), 'sinal', a) = k, 'sinal repetido');
  perform t.ok((select valor = 35 from cobrancas where id = k)
    and (select sinal_expira_em is not null from agendamentos where id = a), 'aguardando sinal');
  reset role;
  perform t.erro(format('select confirmar_pagamento(%L, 34)', k), 'diferente');
  set local role authenticated;
  perform t.ok(not (t.pagar(k)->>'repetido')::boolean and (t.pagar(k)->>'repetido')::boolean, 'aviso repetido');
  perform t.ok((select status = 'confirmado' and sinal_pago = 35 and sinal_expira_em is null from agendamentos where id = a), 'pago confirma');
  cx := abrir_caixa(t.id('uA'), 0);
  c := iniciar_atendimento(a);
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"pix","valor":70}]') $q$, c), 'diferente do total');
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":35}]');
  perform t.ok((select count(*) = 2 and sum(valor) = 70 from pagamentos where comanda_id = c), 'sinal abate');
  r := fechar_caixa(cx, 35);
  perform t.ok((r->'formas'->>'sinal')::numeric = 35 and (r->'formas'->>'pix')::numeric = 0 and (r->>'diferenca')::numeric = 0, 'caixa: ' || r::text);

  -- não pagou: libera
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b2'), t.em('10:00'));
  k := criar_cobranca(t.id('A'), 'sinal', a);
  reset role;
  perform t.ok((select count(*) = 0 from liberar_sinais_vencidos()), 'ainda no prazo');
  perform t.ok((select count(*) = 1 from liberar_sinais_vencidos(now() + interval '20 minutes')), 'liberou');
  perform t.ok((select count(*) = 0 from liberar_sinais_vencidos(now() + interval '20 minutes')), 'repetida');
  set local role authenticated;
  perform t.ok(t.pagar(k)->>'status' = 'estorno_pendente', 'pagou tarde: devolver');

  -- cancelou no prazo: devolve
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b2'), t.em('11:00'));
  k := criar_cobranca(t.id('A'), 'sinal', a);
  perform t.pagar(k);
  perform t.erro(format('select resolver_sinal(%L)', a), 'não foi cancelado');
  perform cancelar_agendamento(a);
  perform t.ok(resolver_sinal(a)->>'destino' = 'devolver' and resolver_sinal(a)->>'destino' = 'devolver', 'devolve, repetido igual');

  -- faltou: sinal vira taxa e cobra só o resto
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b2'), t.em('13:00'));
  k := criar_cobranca(t.id('A'), 'sinal', a);
  perform t.pagar(k);
  perform t.erro(format($q$ select criar_cobranca(t.id('A'), 'taxa_falta', %L) $q$, a), 'falta');
  reset role; update agendamentos set status = 'faltou' where id = a; set local role authenticated;
  perform t.ok(resolver_sinal(a)->>'destino' = 'taxa', 'falta: fica como taxa');
  k := criar_cobranca(t.id('A'), 'taxa_falta', a);
  perform t.ok((select valor = 10 from cobrancas where id = k) and criar_cobranca(t.id('A'), 'taxa_falta', a) = k, 'taxa de falta');

  update politicas set isentos = array[t.id('joao')] where barbearia_id = t.id('A');
  a := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('14:00'));
  perform t.erro(format($q$ select criar_cobranca(t.id('A'), 'sinal', %L) $q$, a), 'não precisa');

  -- Pix na comanda fecha sozinha; gorjeta por link vai para o barbeiro
  c := abrir_comanda(t.id('uA'), null, t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  k := criar_cobranca(t.id('A'), 'comanda', c);
  perform t.pagar(k); perform t.pagar(k);
  perform t.ok((select status = 'fechada' from comandas where id = c) and (select count(*) = 1 from pagamentos where comanda_id = c), 'fechou sozinha');
  c := abrir_comanda(t.id('uA'), null, t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  k := criar_cobranca(t.id('A'), 'comanda', c);
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":40}]');
  perform t.ok(t.pagar(k)->>'status' = 'estorno_pendente', 'Pix depois de fechada: devolver');
  k := criar_cobranca(t.id('A'), 'gorjeta', c, 8);
  perform t.pagar(k); perform t.pagar(k);
  perform t.ok((select count(*) = 1 and sum(valor) = 8 from comissoes where comanda_id = c and tipo = 'gorjeta'), 'gorjeta uma vez');
  perform t.erro(format($q$ select criar_cobranca(t.id('A'), 'gorjeta', %L, -1) $q$, c), 'inválido');
  perform t.erro($q$ select criar_cobranca(t.id('A'), 'doacao', null) $q$, 'inválido');
end $$;

-- clube
insert into planos_clube (id, barbearia_id, nome, preco, beneficios, repasse_barbeiro) values
  (t.id('plano'), t.id('A'), 'Corte', 100, jsonb_build_object('servicos', jsonb_build_array(t.id('corte')), 'limite', 2, 'periodo', 'mes'), '{"modelo":"fixo","valor":15}'),
  (t.id('fechado'), t.id('A'), 'Nunca', 50, jsonb_build_object('servicos', jsonb_build_array(t.id('corte')), 'dias', '[]'::jsonb), '{"modelo":"pote","pct":40}');
do $$
declare s uuid; k uuid; c uuid; pag jsonb; i int; k2 uuid; s2 uuid;
begin
  s := criar_assinatura(t.id('joao'), t.id('plano'));
  perform t.ok(criar_assinatura(t.id('joao'), t.id('plano')) = s, 'assinatura repetida');
  perform t.erro($q$ select criar_assinatura(t.id('cliB'), t.id('plano')) $q$, 'Cliente não encontrado');
  insert into ids values ('ass', s);
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  insert into ids values ('c', c);
  perform adicionar_item(c, 'servico', t.id('corte'));
  pag := jsonb_build_array(jsonb_build_object('forma', 'assinatura', 'valor', 40, 'ref', s));
  perform t.erro(format('select fechar_comanda(%L, %L)', c, pag), 'sem benefício');
  k := criar_cobranca(t.id('A'), 'assinatura', s);
  perform t.ok(criar_cobranca(t.id('A'), 'assinatura', s) = k, 'cobrança repetida');
  perform t.pagar(k); perform t.pagar(k);
  perform t.ok((select status = 'ativa' and valido_ate = ((now() at time zone 'America/Sao_Paulo')::date + interval '1 month')::date
    from assinaturas_clube where id = s), 'ativa por um mês');
  perform t.ok(jsonb_array_length(beneficios_do_cliente(t.id('joao'))->'assinaturas') = 1, 'benefício visível');
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','assinatura','valor',39,'ref',s), jsonb_build_object('forma','pix','valor',1))), 'não corresponde');
  perform t.erro(format('select fechar_comanda(%L, %L)', c, '[{"forma":"assinatura","valor":40}]'), 'Informe qual');
  perform fechar_comanda(c, pag);
  perform t.ok((select sum(valor) = 15 from comissoes where comanda_id = c), 'repasse fixo');
  perform t.ok((select usos_no_ciclo = 1 from assinaturas_clube where id = s), 'somou o uso');
  perform reabrir_comanda(c);
  perform t.ok((select usos_no_ciclo = 0 from assinaturas_clube where id = s)
    and (select count(*) = 0 from assinatura_usos where estornado_em is null), 'reabrir devolve o uso');
  perform fechar_comanda(c, pag);
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'), 2);
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','assinatura','valor',80,'ref',s))), 'Limite do plano');
  perform cancelar_comanda(c);

  s2 := criar_assinatura(t.id('pedro'), t.id('fechado'));
  k2 := criar_cobranca(t.id('A'), 'assinatura', s2);
  perform t.pagar(k2);
  c := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b2'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','assinatura','valor',40,'ref',s2))), 'não vale neste dia');
  perform t.erro(format('select fechar_comanda(%L, %L)', c, pag), 'para este cliente');

  -- pote: mês passado
  reset role;
  insert into assinatura_usos (barbearia_id, assinatura_id, comanda_id, comanda_item_id, barbeiro_id, qtd, data_uso)
    values (t.id('A'), s2, c, gen_random_uuid(), t.id('b2'), 1, (date_trunc('month', now()) - interval '5 days')::date);
  update cobrancas set pago_em = date_trunc('month', now()) - interval '5 days' where id = k2;
  set local role authenticated;
  perform t.erro($q$ select apurar_pote_clube(t.id('A'), current_date) $q$, 'não terminou');
  perform t.ok(apurar_pote_clube(t.id('A'), (date_trunc('month', now()) - interval '5 days')::date) = 1, 'pote apurado');
  perform t.ok(apurar_pote_clube(t.id('A'), (date_trunc('month', now()) - interval '5 days')::date) = 0, 'pote repetido');
  perform t.ok((select valor = 20 from comissoes where tipo = 'clube'), '40% de 50');

  -- atraso: 3 falhas suspendem
  update planos_clube set preco = 100 where id = t.id('plano');
  k := criar_cobranca(t.id('A'), 'assinatura', s);
  reset role;
  perform t.ok(registrar_falha_cobranca(k) = 'atrasada' and registrar_falha_cobranca(k) = 'atrasada', 'falha repetida conta uma');
  update cobrancas set falhou_em = now() - interval '3 days' where id = k;
  perform registrar_falha_cobranca(k);
  update cobrancas set falhou_em = now() - interval '2 days' where id = k;
  perform t.ok(registrar_falha_cobranca(k) = 'suspensa', 'suspensa na terceira');
  set local role authenticated;
  perform t.ok(jsonb_array_length(beneficios_do_cliente(t.id('joao'))->'assinaturas') = 0, 'sem benefício');
  perform alterar_assinatura(s, 'cancelada'); perform alterar_assinatura(s, 'cancelada');
  perform t.erro(format($q$ select alterar_assinatura(%L, 'ativa') $q$, s), 'cancelada');
  perform t.ok(t.pagar(k)->>'status' = 'estorno_pendente', 'cobrança cancelada paga: devolver');
end $$;

-- pacote e vale-presente
insert into pacotes (id, barbearia_id, nome, servicos, qtd, preco) values (t.id('pac'), t.id('A'), '3 cortes', array[t.id('corte')], 3, 90);
do $$
declare k uuid; pc uuid; c uuid; r jsonb; v jsonb; pag jsonb; c2 uuid;
begin
  k := criar_cobranca(t.id('A'), 'pacote', t.id('pac'), p_cliente => t.id('joao'));
  perform t.ok(criar_cobranca(t.id('A'), 'pacote', t.id('pac'), p_cliente => t.id('joao')) = k, 'pacote repetido');
  perform t.erro($q$ select criar_cobranca(t.id('A'), 'pacote', t.id('pac')) $q$, 'Informe o cliente');
  perform t.pagar(k); perform t.pagar(k);
  select id into pc from pacotes_cliente where cliente_id = t.id('joao');
  insert into ids values ('pc', pc);
  perform t.ok((select saldo = 3 and valor_unit = 30 from pacotes_cliente where id = pc) and (select count(*) = 1 from pacotes_cliente), 'pacote criado uma vez');
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  pag := jsonb_build_array(jsonb_build_object('forma','pacote','valor',40,'ref',pc));
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','pacote','valor',20,'ref',pc), jsonb_build_object('forma','pacote','valor',20,'ref',pc))), 'não corresponde');
  perform fechar_comanda(c, pag);
  perform t.ok((select saldo = 2 from pacotes_cliente where id = pc)
    and (select sum(valor) = 15 from comissoes where comanda_id = c), 'usou 1; comissão sobre o valor do pacote');
  perform reabrir_comanda(c);
  perform t.ok((select saldo = 3 from pacotes_cliente where id = pc), 'reabrir devolve saldo');
  perform fechar_comanda(c, pag);
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'), 3);
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','pacote','valor',120,'ref',pc))), 'insuficiente');
  reset role; update pacotes_cliente set expira_em = current_date - 2 where id = pc; set local role authenticated;
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','pacote','valor',120,'ref',pc))), 'venceu');

  v := criar_vale_presente(t.id('A'), 100, 'Ana', 'Beto', 90, t.id('vp'));
  perform t.ok(criar_vale_presente(t.id('A'), 100, 'Ana', 'Beto', 90, t.id('vp')) = v, 'vale repetido');
  perform t.erro($q$ select criar_vale_presente(t.id('A'), 0) $q$, 'inválido');
  pag := jsonb_build_array(jsonb_build_object('forma','vale_presente','valor',100,'codigo',v->>'codigo'),
                           jsonb_build_object('forma','pix','valor',20));
  perform t.erro(format('select fechar_comanda(%L, %L)', c, pag), 'não pago');
  perform t.pagar((v->>'cobranca_id')::uuid);
  perform fechar_comanda(c, jsonb_build_array(jsonb_build_object('forma','vale_presente','valor',60,'codigo',lower(v->>'codigo')),
                                              jsonb_build_object('forma','pix','valor',60)));
  perform t.ok((select saldo = 40 from vales_presente where id = t.id('vp')), 'uso parcial');
  c2 := abrir_comanda(t.id('uA'));
  perform adicionar_item(c2, 'bebida', t.id('cerveja'), 5);
  perform t.erro(format('select fechar_comanda(%L, %L)', c2, jsonb_build_array(jsonb_build_object('forma','vale_presente','valor',50,'codigo',v->>'codigo'))), 'insuficiente');
  perform reabrir_comanda(c);
  perform t.ok((select saldo = 100 from vales_presente where id = t.id('vp')), 'reabrir devolve o vale');
  r := relatorio_dono(t.id('A'), (now() at time zone 'America/Sao_Paulo')::date, (now() at time zone 'America/Sao_Paulo')::date);
  perform t.ok((r->>'clube_pacotes_vales_taxas')::numeric > 0, 'vendas do clube no resultado: ' || r::text);
  insert into ids values ('vc', c2);
end $$;

-- barbeiro não vê cobranças nem conexão; outra barbearia não usa nada
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.ok((select count(*) = 0 from cobrancas) and (select count(*) = 0 from vales_presente) and (select count(*) = 0 from (select id from pag_conexoes) x), 'barbeiro não vê');
select t.erro($$ select criar_cobranca(t.id('A'), 'assinatura', t.v('ass')) $$, 'não permite');
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from cobrancas) and (select count(*) = 0 from assinaturas_clube) and (select count(*) = 0 from pacotes_cliente)
  and (select count(*) = 0 from planos_clube) and (select count(*) = 0 from politicas), 'B não vê A');
select t.erro($$ select criar_cobranca(t.id('A'), 'assinatura', t.v('ass')) $$, 'Sem acesso');
select t.erro($$ select criar_cobranca(t.id('B'), 'assinatura', t.v('ass')) $$, 'não encontrada');
select t.erro($$ select beneficios_do_cliente(t.id('joao')) $$, 'Sem acesso');
do $$
declare c uuid; cod text;
begin
  reset role; select codigo into cod from vales_presente where id = t.id('vp'); set local role authenticated;
  c := abrir_comanda(t.id('uB'), t.id('cliB'), t.id('bB'));
  perform adicionar_item(c, 'servico', t.id('corteB'));
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','vale_presente','valor',45,'codigo',cod))), 'não encontrado');
  perform t.erro(format('select fechar_comanda(%L, %L)', c, jsonb_build_array(jsonb_build_object('forma','pacote','valor',45,'ref',t.v('pc')))), 'não encontrado');
end $$;
