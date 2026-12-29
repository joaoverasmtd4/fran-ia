-- toda tabela do public tem RLS
select t.ok(not exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity), 'RLS em todas');
select t.ok(not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert'))), 'anon sem tabela');
select t.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname not in ('ver_convite','agenda_publica') -- abertas: link de convite e página pública
    and has_function_privilege('anon', p.oid, 'execute')), 'anon sem função além de ver_convite e agenda_publica');

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
create temp table ids (n text, v uuid) on commit drop;
do $$
declare a1 uuid; a2 uuid; c uuid; cx uuid; i uuid;
begin
  a1 := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'));
  a2 := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b2'), t.em('10:00'));
  cx := abrir_caixa(t.id('uA'), 50);
  c := iniciar_atendimento(a2);
  i := adicionar_item(c, 'bebida', t.id('cerveja'));
  insert into ids values ('a1', a1), ('a2', a2), ('c', c), ('cx', cx), ('i', i);
end $$;

-- barbeiro 1 não vê nada do barbeiro 2
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.ok((select count(*) = 1 and bool_and(barbeiro_id = t.id('b1')) from agendamentos), 'só a própria agenda');
select t.ok((select count(*) = 1 from agendamento_servicos), 'só os próprios serviços');
select t.ok((select count(*) = 0 from comandas) and (select count(*) = 0 from comanda_itens), 'sem comanda alheia');
select t.ok((select count(*) = 0 from caixas), 'sem caixa');
select t.ok((select count(*) = 1 from membros), 'só a própria linha de membro');
select t.ok((select count(*) = 1 and bool_and(barbeiro_id = t.id('b1')) from ver_comissoes_barbeiros(t.id('A'))), 'só a própria comissão');
select t.erro($$ select comissao_servico_pct from barbeiros $$, 'permission denied');
select t.erro($$ select comissao_valor from comanda_itens $$, 'permission denied');
select t.erro($$ select cancelar_agendamento((select v from ids where n = 'a2')) $$, 'no que é dele');
select t.erro($$ select remarcar_agendamento((select v from ids where n = 'a1'), t.em('15:00'), t.id('b2')) $$, 'no que é dele');
select t.erro($$ select adicionar_item((select v from ids where n = 'c'), 'bebida', t.id('cerveja')) $$, 'no que é dele');
select t.erro($$ select criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b2'), t.em('16:00')) $$, 'no que é dele');
select t.erro($$ insert into servicos (barbearia_id, nome, duracao_min, preco) values (t.id('A'), 'X', 30, 1) $$, 'row-level security');
update produtos set preco = 0;
update clientes set nome = 'x';
select t.ok((select min(preco) > 0 from produtos) and not exists (select 1 from clientes where nome = 'x'), 'barbeiro não altera cadastro');

-- funções de comissão: certo, sem acesso e repetida
reset role;
insert into servico_barbeiro (barbearia_id, servico_id, barbeiro_id, comissao_pct) values
  (t.id('A'), t.id('corte'), t.id('b1'), 55), (t.id('A'), t.id('corte'), t.id('b2'), 45);
set local role authenticated;
select t.ok((select count(*) = 1 and min(comissao_pct) = 55 from ver_comissoes_servicos(t.id('A'))), 'só a própria exceção');
select t.ok((select count(*) = 1 from ver_comissoes_servicos(t.id('A'))), 'repetida igual');
select t.ok((select count(*) = 0 from ver_comissoes_servicos(t.id('B'))) and (select count(*) = 0 from ver_comissoes_itens(t.id('B'))), 'outra barbearia vazia');
select t.erro($$ select comissao_pct from servico_barbeiro $$, 'permission denied');

-- recepção vê agenda e comandas, não mexe em cadastro
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.ok((select count(*) = 2 from agendamentos) and (select count(*) = 1 from comandas), 'recepção vê');
select t.erro($$ update clientes set total_gasto = 1 $$, 'permission denied');
select t.erro($$ delete from comandas $$, 'permission denied');
select t.erro($$ insert into config (barbearia_id, chave, valor) values (t.id('A'), 'x', '1') $$, 'row-level security');

-- gerente não vira dono; dono não muda o plano
select set_config('request.jwt.claim.sub', t.id('gerente_a')::text, true);
select t.erro($$ update membros set papel = 'dono' where user_id = t.id('gerente_a') $$, 'permission denied');
select t.erro($$ select alterar_papel_membro((select id from membros where user_id = t.id('gerente_a')), 'dono') $$, 'não permite');
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro($$ update barbearias set status = 'ativo' $$, 'permission denied');

-- barbearia B não lê nem altera nada da A
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
do $$
declare r record; n int;
begin
  for r in select tablename from pg_tables where schemaname = 'public' and tablename not in ('comanda_contadores','promocao_modelos','mentor_referencias','precos_regiao') loop
    execute format('select count(id) from public.%I where %s = t.id(''A'')', r.tablename,
                   case when r.tablename = 'barbearias' then 'id' else 'barbearia_id' end) into n;
    perform t.ok(n = 0, 'B lê ' || r.tablename);
  end loop;
end $$;
update clientes set nome = 'invadido' where barbearia_id = t.id('A');
delete from clientes where barbearia_id = t.id('A');
update barbearias set nome = 'invadida' where id = t.id('A');
delete from membros where barbearia_id = t.id('A');
select t.erro($$ insert into clientes (barbearia_id, nome) values (t.id('A'), 'x') $$, 'row-level security');
select t.erro($$ insert into membros (barbearia_id, user_id, papel) values (t.id('A'), t.id('dono_b'), 'dono') $$, 'permission denied');
-- referência cruzada: linha da B apontando para registro da A
select t.erro($$ insert into bloqueios (barbearia_id, barbeiro_id, inicio, fim) values (t.id('B'), t.id('b1'), now(), now() + interval '1 hour') $$, 'foreign key');
select t.erro($$ insert into servico_barbeiro (barbearia_id, servico_id, barbeiro_id) values (t.id('B'), t.id('corte'), t.id('bB')) $$, 'foreign key');
select t.erro($$ select cancelar_agendamento((select v from ids where n = 'a1')) $$, 'Sem acesso');
select t.erro($$ select iniciar_atendimento((select v from ids where n = 'a1')) $$, 'Sem acesso');
select t.erro($$ select fechar_comanda((select v from ids where n = 'c'), '[]') $$, 'Sem acesso');
select t.erro($$ select reabrir_comanda((select v from ids where n = 'c')) $$, 'Sem acesso');
select t.erro($$ select remover_item((select v from ids where n = 'i')) $$, 'Sem acesso');
select t.erro($$ select fechar_caixa((select v from ids where n = 'cx'), 0) $$, 'Sem acesso');
select t.erro($$ select abrir_comanda(t.id('uA')) $$, 'Sem acesso');
select t.erro($$ select abrir_comanda(t.id('uB'), t.id('joao')) $$, 'Cliente não encontrado');
select t.ok((select count(*) = 0 from ver_comissoes_barbeiros(t.id('A'))), 'B não vê comissão da A');
reset role;
select t.ok((select count(*) = 2 from clientes where barbearia_id = t.id('A') and nome <> 'invadido')
  and (select nome = 'Barbearia A' from barbearias where id = t.id('A'))
  and (select count(*) = 5 from membros where barbearia_id = t.id('A')), 'A intacta');

-- usuário sem barbearia e anônimo
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('estranho')::text, true);
select t.ok((select count(*) = 0 from barbearias) and (select count(*) = 0 from clientes), 'estranho vê nada');
set local role anon;
select t.erro($$ select * from public.clientes $$, 'permission denied');
