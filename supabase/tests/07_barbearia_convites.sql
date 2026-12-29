insert into auth.users select t.id(n) from unnest(array['novo','outro','barb_novo','ger_novo','rec_novo','x1','x2']) n;
create temp table v (n text primary key, x text) on commit drop;
grant all on v to authenticated, anon;

-- sem login não cria
set local role anon;
select t.erro($$ select public.criar_barbearia('Invasor') $$, 'permission denied');
select t.erro($$ select public.aceitar_convite('x') $$, 'permission denied');
select t.erro($$ select * from public.minhas_barbearias() $$, 'permission denied');
select t.erro($$ select public.criar_convite(t.id('A'), 'recepcao') $$, 'permission denied');
select t.erro($$ select public.revogar_convite(t.id('A')) $$, 'permission denied');
select t.erro($$ select * from public.convites $$, 'permission denied');
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
select t.erro($$ select criar_barbearia('Invasor') $$, 'Entre na sua conta primeiro');
select t.erro($$ select aceitar_convite('x') $$, 'Entre na sua conta primeiro');
select t.erro($$ select criar_convite(t.id('A'), 'recepcao') $$, 'Entre na sua conta primeiro');

-- ===== criar barbearia =====
select set_config('request.jwt.claim.sub', t.id('novo')::text, true);
select t.erro($$ select criar_barbearia(null) $$, 'nome da barbearia');
select t.erro($$ select criar_barbearia(' a ') $$, 'nome da barbearia');
select t.erro($$ select criar_barbearia(repeat('a', 81)) $$, 'muito longo');
select t.erro($$ select criar_barbearia('Boa', p_uf => 'SCC') $$, 'UF inválida');
select t.erro($$ select criar_barbearia('Boa', p_uf => '1A') $$, 'UF inválida');
do $$
declare a uuid; b uuid; u uuid; br uuid; s uuid; ag uuid; cx uuid; cm uuid; d date := current_date + 7;
begin
  a := criar_barbearia('  Barbearia do Zé Ação ', 'Itajaí', 'sc', 'Centro', true, 'Zé');
  insert into v values ('a', a);
  perform t.ok((select nome = 'Barbearia do Zé Ação' and slug = 'barbearia-do-ze-acao' and status = 'teste'
                  and teste_ate = now() + interval '7 days' and uf = 'SC' and cidade = 'Itajaí' and bairro = 'Centro'
                from barbearias where id = a), 'barbearia criada');
  select id into u from unidades where barbearia_id = a and nome = 'Matriz';
  select id into br from barbeiros where barbearia_id = a and nome = 'Zé';
  perform t.ok(u is not null and br is not null, 'matriz e barbeiro');
  perform t.ok((select papel = 'dono' and barbeiro_id = br from membros where barbearia_id = a and user_id = auth.uid()), 'dono ligado ao barbeiro');

  -- repetida sem id (10 minutos)
  perform t.ok(criar_barbearia('barbearia do zé ação') = a, 'repetida devolve a mesma');
  perform t.ok((select count(*) = 1 from barbearias) and (select count(*) = 1 from unidades)
    and (select count(*) = 1 from barbeiros) and (select count(*) = 1 from membros), 'sem duplicar');

  -- ponta a ponta: o dono já usa a agenda e o caixa
  insert into horarios_trabalho (barbearia_id, unidade_id, barbeiro_id, dia_semana, inicio, fim)
    values (a, u, br, extract(dow from d), '09:00', '19:00');
  insert into servicos (barbearia_id, nome, duracao_min, preco) values (a, 'Corte', 30, 40) returning id into s;
  ag := criar_agendamento(u, null, array[s], br, t.em('10:00'));
  cx := abrir_caixa(u, 50);
  cm := iniciar_atendimento(ag);
  perform t.ok(fechar_comanda(cm, '[{"forma":"dinheiro","valor":40}]') is not null
    and (fechar_caixa(cx, 90)->>'diferenca')::numeric = 0, 'fluxo completo');

  -- repetida com id; sem barbeiro
  b := criar_barbearia('Segunda', p_dono_atende => false, p_id => t.id('seg'));
  perform t.ok(b = t.id('seg') and criar_barbearia('Segunda', p_id => t.id('seg')) = b
    and criar_barbearia(null, p_id => t.id('seg')) = b, 'repetida com id');
  perform t.ok((select count(*) = 0 from barbeiros where barbearia_id = b)
    and (select barbeiro_id is null from membros where barbearia_id = b and user_id = auth.uid()), 'dono que não atende');
  perform t.ok((select count(*) = 1 from unidades where barbearia_id = b), 'uma matriz só');
end $$;

-- id de barbearia alheia não é devolvido
select set_config('request.jwt.claim.sub', t.id('outro')::text, true);
select t.erro($$ select criar_barbearia('Qualquer', p_id => t.id('seg')) $$, 'Não foi possível');
select t.erro($$ select criar_barbearia('Qualquer', p_id => t.id('A')) $$, 'Não foi possível');

-- slug repetido ganha sufixo; nome sem letra usa 'barbearia'
do $$
declare a uuid; b uuid;
begin
  a := criar_barbearia('Barbearia do Zé Ação');
  perform t.ok(a::text <> (select x from v where n = 'a')
    and (select slug = 'barbearia-do-ze-acao-2' from barbearias where id = a), 'sufixo 2');
  b := criar_barbearia('!!!');
  perform t.ok((select slug = 'barbearia' from barbearias where id = b), 'slug padrão');
end $$;
select set_config('request.jwt.claim.sub', t.id('x1')::text, true);
do $$
declare a uuid;
begin
  a := criar_barbearia('BARBEARIA DO ZE ACAO');
  perform t.ok((select slug = 'barbearia-do-ze-acao-3' from barbearias where id = a), 'sufixo 3');
end $$;

-- passados 10 minutos, mesmo nome cria outra; a 4ª é recusada
reset role;
update barbearias set criado_em = now() - interval '11 minutes' where id = (select x::uuid from v where n = 'a');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('novo')::text, true);
select t.ok(criar_barbearia('Barbearia do Zé Ação')::text <> (select x from v where n = 'a'), '3ª barbearia');
select t.erro($$ select criar_barbearia('Quarta') $$, 'Limite de 3');
select t.erro($$ select criar_barbearia('Quarta', p_id => t.id('quarta')) $$, 'Limite de 3');
select t.ok(criar_barbearia('Segunda', p_id => t.id('seg')) = t.id('seg'), 'no limite, repetida ainda responde');

-- ===== convites: quem pode criar =====
reset role;
insert into v select 'barbeiro', id::text from barbeiros where barbearia_id = (select x::uuid from v where n = 'a');
insert into barbeiros (id, barbearia_id, nome) select t.id(n), (select x::uuid from v where n = 'a'), n
  from unnest(array['nb1','nb2','nb3']) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('novo')::text, true);
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'dono') $$, 'Papel inválido');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), null) $$, 'Papel inválido');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'barbeiro') $$, 'Escolha o barbeiro');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'barbeiro', t.id('b1')) $$, 'Barbeiro não encontrado');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'barbeiro', (select x::uuid from v where n='barbeiro')) $$, 'já tem um acesso');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'recepcao', p_dias => 0) $$, '1 a 30');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'recepcao', p_dias => 31) $$, '1 a 30');
select t.erro($$ select criar_convite(t.id('A'), 'recepcao') $$, 'Sem acesso');

insert into v select 'tb', criar_convite((select x::uuid from v where n='a'), 'barbeiro', t.id('nb1'));
insert into v select 'tb2', criar_convite((select x::uuid from v where n='a'), 'barbeiro', t.id('nb1'));
insert into v select 'tg', criar_convite((select x::uuid from v where n='a'), 'gerente');
insert into v select 'tr', criar_convite((select x::uuid from v where n='a'), 'recepcao', p_dias => 1);
insert into v select 'tv', criar_convite((select x::uuid from v where n='a'), 'recepcao');
insert into v select 'trev', criar_convite((select x::uuid from v where n='a'), 'recepcao');
select t.ok((select x ~ '^[0-9a-f]{64}$' from v where n='tb')
  and (select x from v where n='tb') <> (select x from v where n='tb2'), 'token forte e novo a cada chamada');
select t.ok((select count(*) = 6 from (select id from convites) c), 'dono lê os convites');
select t.erro($$ select token_hash from convites $$, 'permission denied');
select t.erro($$ select * from convites $$, 'permission denied');
select t.erro($$ insert into convites (barbearia_id, papel, token_hash, criado_por) values (t.id('A'), 'gerente', 'h', t.id('novo')) $$, 'permission denied');
select t.erro($$ update convites set revogado_em = null $$, 'permission denied');
select t.erro($$ delete from convites $$, 'permission denied');
reset role;
select t.ok((select count(*) = 1 from convites where token_hash = encode(sha256(convert_to((select x from v where n='tb'), 'UTF8')), 'hex'))
  and not exists (select 1 from convites c join v on c.token_hash = v.x), 'só o hash gravado');
update convites set expira_em = now() - interval '1 second'
  where token_hash = encode(sha256(convert_to((select x from v where n='tv'), 'UTF8')), 'hex');
insert into v select 'id_rev', id::text from convites
  where token_hash = encode(sha256(convert_to((select x from v where n='trev'), 'UTF8')), 'hex');
insert into v select 'id_tb', id::text from convites
  where token_hash = encode(sha256(convert_to((select x from v where n='tb'), 'UTF8')), 'hex');

-- outra barbearia não cria nem revoga
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'recepcao') $$, 'Sem acesso');
select t.erro($$ select revogar_convite((select x::uuid from v where n='id_rev')) $$, 'Sem acesso');
select t.ok((select count(id) = 0 from convites), 'B não lê convite');

-- dono revoga (repetida sem erro)
select set_config('request.jwt.claim.sub', t.id('novo')::text, true);
select t.erro($$ select revogar_convite(t.id('nada')) $$, 'não encontrado');
select revogar_convite((select x::uuid from v where n='id_rev'));
select revogar_convite((select x::uuid from v where n='id_rev'));
select t.ok((select revogado_em is not null from convites where id = (select x::uuid from v where n='id_rev')), 'revogado');

-- ver convite sem login
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select t.ok(public.ver_convite((select x from v where n='tb'))
  = '{"valido":true,"papel":"barbeiro","barbearia":"Barbearia do Zé Ação"}'::jsonb, 'ver válido');
select t.ok(public.ver_convite((select x from v where n='tb'))->>'valido' = 'true', 'ver repetido não consome');
select t.ok(public.ver_convite(x) = '{"valido":false}'::jsonb, 'inválido sem vazar: ' || n)
  from v where n in ('tv','trev');
select t.ok(public.ver_convite('nao-existe') = '{"valido":false}'::jsonb
  and public.ver_convite(null) = '{"valido":false}'::jsonb and public.ver_convite('') = '{"valido":false}'::jsonb, 'token errado');

-- ===== aceitar =====
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('barb_novo')::text, true);
select t.erro($$ select aceitar_convite('nao-existe') $$, 'inválido ou vencido');
select t.erro($$ select aceitar_convite(null) $$, 'inválido ou vencido');
select t.erro($$ select aceitar_convite((select x from v where n='tv')) $$, 'inválido ou vencido');
select t.erro($$ select aceitar_convite((select x from v where n='trev')) $$, 'inválido ou vencido');
select t.ok(aceitar_convite((select x from v where n='tb'))::text = (select x from v where n='a'), 'aceito');
select t.ok(aceitar_convite((select x from v where n='tb'))::text = (select x from v where n='a'), 'aceito repetido');
select t.ok((select count(*) = 1 and bool_and(papel = 'barbeiro' and barbeiro_id = t.id('nb1')) from membros), 'membro barbeiro');
select t.ok((select count(*) = 1 and bool_and(barbearia_id::text = (select x from v where n='a') and papel = 'barbeiro'
  and barbeiro_id = t.id('nb1') and status = 'teste' and teste_ate is not null and nome = 'Barbearia do Zé Ação')
  from minhas_barbearias()), 'minhas_barbearias do barbeiro');
select t.ok((select count(id) = 0 from convites), 'barbeiro não lê convite');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'recepcao') $$, 'não permite');
select t.erro($$ select revogar_convite((select x::uuid from v where n='id_tb')) $$, 'não permite');
-- já é membro: erro e o convite continua de pé
select t.erro($$ select aceitar_convite((select x from v where n='tr')) $$, 'já faz parte');
select t.ok(ver_convite((select x from v where n='tr'))->>'valido' = 'true', 'não consumido');

-- usado, e o segundo convite do mesmo barbeiro
select set_config('request.jwt.claim.sub', t.id('x2')::text, true);
select t.erro($$ select aceitar_convite((select x from v where n='tb')) $$, 'inválido ou vencido');
select t.erro($$ select aceitar_convite((select x from v where n='tb2')) $$, 'inválido ou vencido');
select t.ok(ver_convite((select x from v where n='tb')) = '{"valido":false}'::jsonb, 'usado sem vazar');
select t.ok((select count(*) = 0 from minhas_barbearias()), 'sem barbearia');

select set_config('request.jwt.claim.sub', t.id('ger_novo')::text, true);
select aceitar_convite((select x from v where n='tg'));
select t.ok((select papel = 'gerente' and barbeiro_id is null from minhas_barbearias()), 'membro gerente');
-- gerente: não convida gerente nem dono
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'gerente') $$, 'Só o dono');
select t.erro($$ select criar_convite((select x::uuid from v where n='a'), 'dono') $$, 'Papel inválido');
insert into v select 'tger', criar_convite((select x::uuid from v where n='a'), 'barbeiro', t.id('nb2'));
insert into v select 'tger2', criar_convite((select x::uuid from v where n='a'), 'recepcao');
insert into v select 'id_tger2', id::text from (select id, criado_por, papel, usado_em from convites) c
  where criado_por = t.id('ger_novo') and papel = 'recepcao' and usado_em is null;
select revogar_convite((select x::uuid from v where n='id_tger2'));
select t.ok(ver_convite((select x from v where n='tger2'))->>'valido' = 'false', 'gerente revoga');
select t.erro($$ select revogar_convite((select x::uuid from v where n='id_tb')) $$, 'já foi usado');

select set_config('request.jwt.claim.sub', t.id('rec_novo')::text, true);
select aceitar_convite((select x from v where n='tr'));
select t.ok((select papel = 'recepcao' from minhas_barbearias()), 'membro recepção');
select t.ok((select count(*) = 1 from minhas_barbearias()), 'só a própria');
select set_config('request.jwt.claim.sub', t.id('novo')::text, true);
select t.ok((select count(*) = 3 and bool_and(papel = 'dono') from minhas_barbearias()), 'dono vê as 3');
select t.ok((select count(*) = 3 from minhas_barbearias()), 'repetida igual');

-- barbeiro desativado ou quem convidou removido: convite morre
update barbeiros set ativo = false where id = t.id('nb2');
select t.ok(ver_convite((select x from v where n='tger'))->>'valido' = 'false', 'barbeiro inativo');
update barbeiros set ativo = true where id = t.id('nb2');
select t.ok(ver_convite((select x from v where n='tger'))->>'valido' = 'true', 'reativado');
delete from membros where user_id = t.id('ger_novo');
select t.ok(ver_convite((select x from v where n='tger'))->>'valido' = 'false', 'criador removido');
-- quem saiu não volta pelo convite antigo
select set_config('request.jwt.claim.sub', t.id('ger_novo')::text, true);
select t.erro($$ select aceitar_convite((select x from v where n='tg')) $$, 'inválido ou vencido');

-- ===== último dono =====
select set_config('request.jwt.claim.sub', t.id('novo')::text, true);
select t.erro($$ delete from membros where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('novo') $$, 'pelo menos um dono');
select t.erro($$ update membros set papel = 'gerente' where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('novo') $$, 'permission denied');
select t.erro($$ select alterar_papel_membro((select id from membros where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('novo')), 'gerente') $$, 'pelo menos um dono');
select t.erro($$ select alterar_papel_membro((select id from membros where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('novo')), 'chefe') $$, 'Papel inválido');
select t.erro($$ delete from membros where barbearia_id = (select x::uuid from v where n='a') $$, 'pelo menos um dono');
-- com dois donos, um pode sair; o que sobra não
select alterar_papel_membro((select id from membros where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('rec_novo')), 'dono');
select alterar_papel_membro((select id from membros where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('rec_novo')), 'dono');
select t.ok((select count(*) = 2 from membros where barbearia_id = (select x::uuid from v where n='a') and papel = 'dono'), 'dois donos, repetida não muda');
delete from membros where barbearia_id = (select x::uuid from v where n='a') and user_id = t.id('novo');
select set_config('request.jwt.claim.sub', t.id('rec_novo')::text, true);
select t.ok((select count(*) = 1 from membros where barbearia_id = (select x::uuid from v where n='a') and papel = 'dono'), 'um saiu');
select t.erro($$ delete from membros where user_id = t.id('rec_novo') $$, 'pelo menos um dono');
reset role;
select t.erro($$ delete from auth.users where id = t.id('rec_novo') $$, 'pelo menos um dono');
-- apagar a própria barbearia continua funcionando (nova e com movimento)
delete from barbearias where id = t.id('seg');
select t.ok(not exists (select 1 from membros where barbearia_id = t.id('seg')), 'cascata');
delete from barbearias where id = (select x::uuid from v where n='a');
select t.ok(not exists (select 1 from membros where barbearia_id = (select x::uuid from v where n='a'))
  and not exists (select 1 from convites) and not exists (select 1 from comandas), 'cascata com dados');
