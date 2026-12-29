create temp table ids (n text primary key, v uuid) on commit drop;
create temp table tok (v text) on commit drop;
grant all on ids, tok to authenticated;
create function t.v(p text) returns uuid language sql as $$ select v from ids where n = p $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
do $$
declare f1 uuid; f2 uuid; f3 uuid;
begin
  f1 := entrar_na_fila(t.id('uA'), 'Ana', '47 99111-1111', t.id('corte'));
  perform t.ok(entrar_na_fila(t.id('uA'), 'Ana', '47991111111', t.id('corte')) = f1, 'repetida não duplica');
  f2 := entrar_na_fila(t.id('uA'), 'Bia', '47992222222', t.id('corte'));
  f3 := entrar_na_fila(t.id('uA'), 'Caio', null, t.id('corte'));
  insert into ids values ('f1', f1), ('f2', f2), ('f3', f3);
  perform t.ok((select count(*) = 1 from clientes where telefone = '5547991111111'), 'cliente ligado à fila');
  perform t.ok((select count(*) = 3 from previsao_fila(t.id('uA'))), 'previsão');
  perform t.erro($q$ select entrar_na_fila(t.id('uA'), 'X Y', '123', t.id('corte')) $q$, 'Telefone inválido');
  perform t.erro($q$ select entrar_na_fila(t.id('uA'), 'X Y', null, t.id('corteB')) $q$, 'Serviço não encontrado');
  perform t.erro($q$ select entrar_na_fila(t.id('uA'), 'X Y', null, t.id('corte'), t.id('bB')) $q$, 'não encontrado');
  perform t.erro($q$ select fila_chamar(t.id('uA'), null, now()) $q$, 'permission denied');
end $$;
-- relógio fixo (funções internas): 2 barbeiros, 3 pessoas
reset role;
select t.ok((select array_agg(espera_min order by posicao) = array[0,0,30] from fila_prever(t.id('uA'), t.em('10:00'))), 'previsão 0, 0, 30');
do $$
declare a uuid; r jsonb; r2 jsonb;
begin
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:15'));
  insert into ids values ('ag', a);
  perform t.ok((select array_agg(espera_min order by posicao) = array[0,30,45] from fila_prever(t.id('uA'), t.em('10:00'))), 'respeita o horário marcado');
  r := fila_chamar(t.id('uA'), null, t.em('10:00'));
  perform t.ok((r->>'fila_id')::uuid = t.v('f1') and (r->>'barbeiro_id')::uuid = t.id('b2'), 'não passa na frente do agendado: ' || r::text);
  perform t.ok((select origem = 'fila' and inicio = t.em('10:00') from agendamentos where id = (r->>'agendamento_id')::uuid), 'virou horário na agenda');
  perform t.ok(fila_chamar(t.id('uA'), null, t.em('10:00')) is null, 'ninguém livre');
  r2 := fila_chamar(t.id('uA'), t.id('b2'), t.em('10:00'));
  perform t.ok(r2->>'agendamento_id' = r->>'agendamento_id', 'toque repetido devolve o mesmo');
  perform t.ok((select array_agg(barbeiro_id order by posicao) = array[t.id('b1'), t.id('b2')] from rodizio where unidade_id = t.id('uA')), 'quem atendeu vai para o fim');
end $$;
set local role authenticated;
do $$
begin
  perform t.ok((select count(*) = 2 from vez_do_rodizio(t.id('uA'))), 'vez do rodízio');
  perform passar_vez(t.id('uA'), t.id('b1'));
  perform passar_vez(t.id('uA'), t.id('b1'));
  perform t.ok((select barbeiro_id = t.id('b2') from vez_do_rodizio(t.id('uA')) where posicao = 1), 'passou a vez');
  perform t.erro($q$ select passar_vez(t.id('uA'), t.id('bB')) $q$, 'fora do rodízio');
  perform encerrar_fila(t.v('f1'), 'desistiu');
  perform encerrar_fila(t.v('f1'), 'desistiu');
  perform t.ok((select a.status = 'cancelado' from agendamentos a join fila f on f.agendamento_id = a.id where f.id = t.v('f1')), 'desistir libera o horário');
  perform t.erro($q$ select encerrar_fila(t.v('f1'), 'atendido') $q$, 'encerrada');
  perform t.erro($q$ select encerrar_fila(t.v('f2'), 'xx') $q$, 'inválida');
  perform t.erro($q$ select criar_totem(t.id('uA'), 'Tablet') $q$, 'não permite');
  perform set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
  perform t.erro($q$ select passar_vez(t.id('uA'), t.id('b2')) $q$, 'no que é dele');
  perform t.erro($q$ select chamar_proximo(t.id('uA'), t.id('b2')) $q$, 'no que é dele');
  perform set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
end $$;

-- totem
do $$
declare r jsonb;
begin
  r := criar_totem(t.id('uA'), 'Tablet', t.id('totem'));
  insert into tok values (r->>'token');
  perform t.ok(length(r->>'token') = 64, 'token');
  perform t.ok(criar_totem(t.id('uA'), 'Tablet', t.id('totem'))->>'token' is null, 'repetido não revela o token');
  perform t.erro($q$ select token_hash from totens $q$, 'permission denied');
  perform t.erro($q$ select autenticar_totem('x') $q$, 'permission denied');
end $$;
reset role;
do $$
declare r jsonb; k text := (select v from tok);
begin
  perform t.ok((select token_hash <> k from totens), 'só o hash');
  perform t.ok((autenticar_totem(k)->>'valido')::boolean and not (autenticar_totem('errado')->>'valido')::boolean, 'autenticação');
  r := totem_entrar_fila(k, 'Duda', '47993333333', t.id('corte'));
  perform t.ok((r->>'posicao')::int = 3 and totem_entrar_fila(k, 'Duda', '47993333333', t.id('corte'))->>'fila_id' = r->>'fila_id', 'totem na fila: ' || r::text);
  insert into agendamentos (barbearia_id, unidade_id, cliente_id, barbeiro_id, inicio, fim)
    values (t.id('A'), t.id('uA'), t.id('joao'), t.id('b1'), now(), now() + interval '30 minutes');
  perform t.ok((totem_checkin(k, '47992201622')->>'encontrado')::boolean, 'check-in');
  perform t.ok((totem_checkin(k, '47992201622')->>'encontrado')::boolean and (select count(*) = 1 from agendamentos where cliente_id = t.id('joao') and chegou_em is not null), 'check-in repetido');
  perform t.ok(not (totem_checkin(k, '47995555555')->>'encontrado')::boolean, 'sem horário');
  perform t.erro(format($q$ select totem_checkin(%L, '12') $q$, k), 'Telefone inválido');
  perform t.erro($q$ select totem_checkin('errado', '47992201622') $q$, 'não autorizado');
end $$;
set local role authenticated;
select revogar_totem(t.id('totem'));
select revogar_totem(t.id('totem'));
reset role;
select t.ok(not (autenticar_totem((select v from tok))->>'valido')::boolean, 'revogado');

-- página pública
update servicos set ativo = false where id = t.id('barba');
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare r jsonb := public.agenda_publica('a');
begin
  perform t.ok(r->>'nome' = 'Barbearia A' and (select array_agg(k order by k) = array['barbeiros','nome','servicos','unidades'] from jsonb_object_keys(r) k), 'só o público');
  perform t.ok(jsonb_array_length(r->'servicos') = 1 and jsonb_array_length(r->'barbeiros') = 2, 'ativos, só da barbearia');
  perform t.ok((select bool_and(k in ('id','nome')) from jsonb_array_elements(r->'barbeiros') x, jsonb_object_keys(x) k), 'barbeiro só nome');
  perform t.ok(r::text !~ '(telefone|comissao|5547)', 'sem dado privado');
  perform t.ok(public.agenda_publica('nao-existe') is null and public.agenda_publica(null) is null, 'slug inválido');
  perform t.ok(public.agenda_publica('a') = r, 'repetida');
end $$;
select t.erro($$ select * from public.fila $$, 'permission denied');
select t.erro($$ select public.entrar_na_fila(null, 'a', null, null) $$, 'permission denied');

-- outra barbearia
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from fila) and (select count(*) = 0 from rodizio) and (select count(*) = 0 from (select id from totens) x), 'B não vê A');
select t.erro($$ select entrar_na_fila(t.id('uA'), 'Zé', null, t.id('corte')) $$, 'Sem acesso');
select t.erro($$ select chamar_proximo(t.id('uA')) $$, 'Sem acesso');
select t.erro($$ select encerrar_fila(t.v('f2'), 'atendido') $$, 'Sem acesso');
select t.erro($$ select revogar_totem(t.id('totem')) $$, 'Sem acesso');
select t.erro($$ select * from previsao_fila(t.id('uA')) $$, 'Sem acesso');
