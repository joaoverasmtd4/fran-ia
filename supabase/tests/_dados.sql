-- dados fixos e auxiliares dos testes. t.id('nome') = uuid estável
create schema t;
create sequence t.contagem;
create function t.id(n text) returns uuid language sql immutable as $$ select md5(n)::uuid $$;
create function t.ok(c boolean, msg text) returns void language plpgsql as $$
begin
  if c is not true then raise exception 'FALHOU: %', msg; end if;
  perform nextval('t.contagem');
end $$;
-- o comando precisa falhar com mensagem que contenha o trecho
create function t.erro(cmd text, trecho text) returns void language plpgsql as $$
declare m text;
begin
  begin
    execute cmd;
  exception when others then
    m := sqlerrm;
  end;
  if m is null then raise exception 'FALHOU: deveria dar erro: %', cmd; end if;
  if position(lower(trecho) in lower(m)) = 0 then raise exception 'FALHOU: erro inesperado "%" em %', m, cmd; end if;
  perform nextval('t.contagem');
end $$;
create function t.dia() returns date language sql stable as $$ select current_date + 7 $$;
create function t.em(hora time, dia date default current_date + 7) returns timestamptz language sql stable as
$$ select (dia + hora) at time zone 'America/Sao_Paulo' $$;
grant usage on schema t to authenticated, anon;
grant usage, select on sequence t.contagem to authenticated, anon;

insert into auth.users select t.id(n) from unnest(array['dono_a','gerente_a','recep_a','barb1','barb2','dono_b','estranho']) n;
insert into barbearias (id, nome, slug) values (t.id('A'), 'Barbearia A', 'a'), (t.id('B'), 'Barbearia B', 'b');
insert into unidades (id, barbearia_id, nome) values (t.id('uA'), t.id('A'), 'Centro'), (t.id('uB'), t.id('B'), 'Centro');
insert into barbeiros (id, barbearia_id, nome, comissao_servico_pct, comissao_produto_pct, ordem_rodizio) values
  (t.id('b1'), t.id('A'), 'Um', 50, 10, 1), (t.id('b2'), t.id('A'), 'Dois', 40, 5, 2), (t.id('bB'), t.id('B'), 'Outro', 50, 10, 1);
insert into membros (barbearia_id, user_id, papel, barbeiro_id) values
  (t.id('A'), t.id('dono_a'), 'dono', null), (t.id('A'), t.id('gerente_a'), 'gerente', null),
  (t.id('A'), t.id('recep_a'), 'recepcao', null), (t.id('A'), t.id('barb1'), 'barbeiro', t.id('b1')),
  (t.id('A'), t.id('barb2'), 'barbeiro', t.id('b2')), (t.id('B'), t.id('dono_b'), 'dono', null);
insert into horarios_trabalho (barbearia_id, unidade_id, barbeiro_id, dia_semana, inicio, fim, pausa_inicio, pausa_fim)
select b.barbearia_id, case when b.id = t.id('bB') then t.id('uB') else t.id('uA') end, b.id, d, '09:00', '19:00', '12:00', '13:00'
from barbeiros b cross join generate_series(0, 6) d;
insert into servicos (id, barbearia_id, nome, duracao_min, preco) values
  (t.id('corte'), t.id('A'), 'Corte', 30, 40), (t.id('barba'), t.id('A'), 'Barba', 20, 30),
  (t.id('corteB'), t.id('B'), 'Corte B', 30, 45);
insert into produtos (id, barbearia_id, nome, categoria, preco, estoque_atual) values
  (t.id('pomada'), t.id('A'), 'Pomada', 'cosmetico', 35, 1), (t.id('cerveja'), t.id('A'), 'Cerveja', 'bebida', 10, 10),
  (t.id('prodB'), t.id('B'), 'Produto B', 'outro', 5, 5);
insert into clientes (id, barbearia_id, nome, telefone) values
  (t.id('joao'), t.id('A'), 'João Ávila', '(47) 99220-1622'), (t.id('pedro'), t.id('A'), 'Pedro', '47988887777'),
  (t.id('cliB'), t.id('B'), 'Cliente B', '47977776666');
