insert into auth.users select t.id(n) from unnest(array['socio','dono_ex2']) n;
create temp table v (n text primary key, x text) on commit drop;
grant all on v to authenticated, anon;

set local role anon;
select t.erro($$ select public.criar_barbearia_exemplo() $$, 'permission denied');
select t.erro($$ select public.apagar_barbearia_exemplo(t.id('A')) $$, 'permission denied');
select t.erro($$ select public.cancelar_serie(t.id('A')) $$, 'permission denied');
select t.erro($$ select public.criar_serie_agendamentos(t.id('s'), t.id('uA'), null, array[t.id('corte')], null, now(), 1, 2) $$, 'permission denied');

-- ===== série =====
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
-- ocupa a 2ª data: ela falha, as outras ficam
do $$ begin
  perform criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:00', t.dia() + 14));
end $$;
select t.erro($$ select criar_serie_agendamentos(null, t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 2, 3) $$, 'identificação');
select t.erro($$ select criar_serie_agendamentos(t.id('s1'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 0, 3) $$, '1 a 12 semanas');
select t.erro($$ select criar_serie_agendamentos(t.id('s1'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 2, 25) $$, '2 a 24');
select t.erro($$ select criar_serie_agendamentos(t.id('s1'), t.id('uB'), null, array[t.id('corteB')], null, t.em('10:00'), 1, 2) $$, 'Sem acesso');
-- nenhuma data cabe (pausa): erro e nada gravado
select t.erro($$ select criar_serie_agendamentos(t.id('s0'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('12:00'), 1, 3) $$, 'Nenhuma data');
select t.ok(not exists (select 1 from agendamento_series), 'série sem data não fica');

do $$
declare r jsonb; r2 jsonb;
begin
  r := criar_serie_agendamentos(t.id('s1'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 2, 4);
  perform t.ok(jsonb_array_length(r->'criados') = 3, 'três datas criadas');
  perform t.ok(jsonb_array_length(r->'falhas') = 1 and r->'falhas'->0->>'motivo' like '%ocupado%', 'uma falha: ocupado');
  perform t.ok((r->'falhas'->0->>'inicio')::timestamptz = t.em('10:00', t.dia() + 14), 'data que falhou');
  r2 := criar_serie_agendamentos(t.id('s1'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 2, 4);
  perform t.ok(r2 = r, 'repetida devolve o mesmo');
  perform t.ok((select count(*) from agendamentos where serie_id = t.id('s1')) = 3, 'repetida não duplica');
  perform t.ok((select string_agg(origem, ',' order by inicio) from agendamentos where serie_id = t.id('s1')) = 'painel,recorrente,recorrente', 'origens');
  perform t.ok((select count(*) from agendamentos where serie_id = t.id('s1') and inicio in (t.em('10:00'), t.em('10:00', t.dia() + 28), t.em('10:00', t.dia() + 42))) = 3, 'a cada 2 semanas');
  insert into v values ('2a', (select id from agendamentos where serie_id = t.id('s1') and inicio = t.em('10:00', t.dia() + 28))),
    ('1a', (select id from agendamentos where serie_id = t.id('s1') and inicio = t.em('10:00'))),
    ('avulso', (select id from agendamentos where cliente_id = t.id('pedro')));
end $$;

select t.erro($$ select cancelar_serie((select x::uuid from v where n = 'avulso')) $$, 'não se repete');
select t.erro($$ select cancelar_serie(t.id('nada')) $$, 'não encontrado');
-- barbeiro de outro não mexe; o dono da barbearia B também não
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.erro($$ select cancelar_serie((select x::uuid from v where n = '2a')) $$, 'o que é dele');
select t.erro($$ select criar_serie_agendamentos(t.id('s1'), t.id('uA'), null, array[t.id('corte')], t.id('b2'), t.em('15:00'), 1, 2) $$, 'Pedido inválido');
select t.erro($$ select criar_serie_agendamentos(t.id('s9'), t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('15:00'), 1, 2) $$, 'o que é dele');
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.erro($$ select cancelar_serie((select x::uuid from v where n = '2a')) $$, 'Sem acesso');
select t.ok(not exists (select 1 from agendamento_series), 'RLS: B não vê série de A');

select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
do $$
declare r jsonb;
begin
  r := cancelar_serie((select x::uuid from v where n = '2a'), 'viagem');
  perform t.ok(r = '{"cancelados": 2, "mantidos": 0}', 'este e o próximo: ' || r::text);
  perform t.ok((select status from agendamentos where id = (select x::uuid from v where n = '1a')) = 'agendado', 'o anterior fica');
  perform t.ok((select count(*) from agendamentos where serie_id = t.id('s1') and status = 'cancelado' and motivo_cancelamento = 'viagem') = 2, 'motivo gravado');
  r := cancelar_serie((select x::uuid from v where n = '2a'), 'viagem');
  perform t.ok(r = '{"cancelados": 0, "mantidos": 0}', 'repetida não faz nada');
end $$;

-- ===== exemplo =====
reset role;
create temp table antes on commit drop as
  select (select count(*) from barbearias) b, (select count(*) from agendamentos) a, (select count(*) from clientes) c,
         (select count(*) from comandas) m, (select count(*) from pagamentos) p;
grant all on antes to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
select t.erro($$ select criar_barbearia_exemplo() $$, 'Entre na sua conta');
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$
declare e uuid;
begin
  e := criar_barbearia_exemplo();
  insert into v values ('e', e);
  perform t.ok(criar_barbearia_exemplo() = e, 'repetida devolve a mesma');
  perform t.ok((select count(*) from barbearias where exemplo) = 1, 'uma só');
  perform t.ok((select nome like '%Exemplo%fictícios%' and status = 'exemplo' from barbearias where id = e), 'nome deixa claro');
  perform t.ok((select count(*) from clientes where barbearia_id = e) = 12, 'clientes');
  perform t.ok(not exists (select 1 from clientes where barbearia_id = e and telefone is not null), 'sem telefone');
  perform t.ok((select count(*) from comandas where barbearia_id = e and status = 'fechada') > 50, 'vendas');
  perform t.ok(not exists (select 1 from comandas where barbearia_id = e and fechada_em > now()), 'nada vendido no futuro');
  perform t.ok((select count(distinct fechada_em::date) from comandas where barbearia_id = e) >= 14, 'vendas espalhadas');
  perform t.ok(exists (select 1 from agendamentos where barbearia_id = e and inicio > now()), 'agenda à frente');
  perform t.ok((select count(*) from agendamentos where barbearia_id = t.id('A')) = 4, 'barbearia real intacta');
end $$;

-- nunca envia: nem conexão nem fila, mesmo pelo servidor
reset role;
select t.erro($$ insert into conexoes_whatsapp (barbearia_id, instancia) select x::uuid, 'fran_ex' from v where n = 'e' $$, 'não conecta WhatsApp');
insert into conexoes_whatsapp (id, barbearia_id, instancia) values (t.id('cxA'), t.id('A'), 'fran_a');
select t.erro($$ update conexoes_whatsapp set barbearia_id = (select x::uuid from v where n = 'e'), unidade_id = (select id from unidades where barbearia_id = (select x::uuid from v where n = 'e')) where id = t.id('cxA') $$, 'não conecta WhatsApp');
select t.erro($$ insert into fila_envio (barbearia_id, conexao_id, telefone, texto, motivo) select x::uuid, t.id('cxA'), '5547999990000', 'oi', 'lembrete' from v where n = 'e' $$, 'não conecta WhatsApp');
select t.ok((select enfileirar_lembretes(now()) >= 0), 'rotina de lembretes não quebra com o exemplo');
select t.ok(not exists (select 1 from fila_envio f join barbearias b on b.id = f.barbearia_id where b.exemplo), 'fila vazia no exemplo');

-- ninguém marca nem desmarca uma barbearia como exemplo pela API
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro($$ update barbearias set exemplo = true where id = t.id('A') $$, 'permission denied');
select t.erro($$ update barbearias set exemplo_dono = t.id('dono_a') where id = t.id('A') $$, 'permission denied');

-- só apaga exemplo, e só do próprio dono
select t.erro($$ select apagar_barbearia_exemplo(t.id('A')) $$, 'Só dá para apagar a barbearia de exemplo');
select t.erro($$ select apagar_barbearia_exemplo(t.id('B')) $$, 'Sem acesso');
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.erro($$ select apagar_barbearia_exemplo((select x::uuid from v where n = 'e')) $$, 'Sem acesso');
select set_config('request.jwt.claim.sub', t.id('gerente_a')::text, true);
select t.erro($$ select apagar_barbearia_exemplo((select x::uuid from v where n = 'e')) $$, 'Sem acesso');
-- outro dono do mesmo exemplo (posto pelo servidor) também não apaga
reset role;
insert into membros (barbearia_id, user_id, papel) select x::uuid, t.id('socio'), 'dono' from v where n = 'e';
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('socio')::text, true);
select t.erro($$ select apagar_barbearia_exemplo((select x::uuid from v where n = 'e')) $$, 'Só quem criou');

select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.ok(apagar_barbearia_exemplo((select x::uuid from v where n = 'e')), 'apagou');
select t.ok(not apagar_barbearia_exemplo((select x::uuid from v where n = 'e')), 'repetida devolve false');
select t.ok(not apagar_barbearia_exemplo(t.id('nada')), 'inexistente devolve false');

-- não sobrou linha em tabela nenhuma, e o resto está igual
reset role;
do $$
declare r record; qtd bigint; e uuid := (select x::uuid from v where n = 'e');
begin
  for r in select table_name from information_schema.columns where table_schema = 'public' and column_name = 'barbearia_id' loop
    execute format('select count(*) from public.%I where barbearia_id = $1', r.table_name) into qtd using e;
    if qtd > 0 then raise exception 'FALHOU: sobrou % em %', qtd, r.table_name; end if;
  end loop;
  perform t.ok(not exists (select 1 from barbearias where id = e), 'barbearia apagada');
  perform t.ok((select (b, a, c, m, p) from antes) = (select ((select count(*) from barbearias), (select count(*) from agendamentos),
    (select count(*) from clientes), (select count(*) from comandas), (select count(*) from pagamentos))), 'nada real apagado');
end $$;

-- o exemplo não gasta o limite de 3 barbearias
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_ex2')::text, true);
do $$
begin
  perform criar_barbearia_exemplo();
  perform criar_barbearia('Um');
  perform criar_barbearia('Dois');
  perform criar_barbearia('Três');
  perform t.ok((select count(*) from minhas_barbearias()) = 4, '3 reais e 1 exemplo');
  perform t.ok((select nome from minhas_barbearias() offset 3) like '%Exemplo%', 'exemplo por último');
end $$;
select t.erro($$ select criar_barbearia('Quatro') $$, 'Limite de 3');
