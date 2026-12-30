create function t.hoje() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create temp table ids (n text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
create function t.v(p text) returns uuid language sql as $$ select v from ids where n = p $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);

do $$
declare c uuid; d uuid; f uuid; r jsonb; q jsonb; x jsonb; res jsonb; soma numeric;
begin
  -- comanda com dois barbeiros, desconto que não divide exato, gorjeta e duas formas
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'), 1, t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('barba'), 1, t.id('b2'));
  perform adicionar_item(c, 'bebida', t.id('cerveja'), 1, t.id('b1'));
  perform ajustar_comanda(c, p_desconto => 0.01, p_gorjeta => 5);
  perform fechar_comanda(c, '[{"forma":"pix","valor":50},{"forma":"dinheiro","valor":34.99}]');
  d := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b2'));
  perform adicionar_item(d, 'servico', t.id('corte'));
  perform fechar_comanda(d, '[{"forma":"dinheiro","valor":40}]');

  r := relatorio_vendas(t.id('A'), t.hoje(), t.hoje());
  res := relatorio_dono(t.id('A'), t.hoje(), t.hoje());
  perform t.ok((r->>'vendas')::numeric = (res->>'vendas')::numeric and (r->>'vendas')::numeric = 119.99,
    'total de vendas igual ao do dono: ' || (r->>'vendas'));
  foreach soma in array array[
    (select sum((e->>'vendas')::numeric) from jsonb_array_elements(r->'por_barbeiro') e),
    (select sum((e->>'vendas')::numeric) from jsonb_array_elements((r->'por_servico') || (r->'por_produto') || (r->'outros_itens')) e),
    (select sum((e->>'vendas')::numeric) from jsonb_array_elements(r->'por_hora') e),
    (select sum((e->>'vendas')::numeric) from jsonb_array_elements(r->'por_dia_semana') e)] loop
    perform t.ok(soma = 119.99, 'cada quebra fecha no total: ' || soma);
  end loop;
  perform t.ok((select sum((e->>'comissao')::numeric) from jsonb_array_elements(r->'por_barbeiro') e) = (res->>'comissoes')::numeric,
    'comissões batem');
  perform t.ok((select sum((e->>'valor')::numeric) from jsonb_array_elements(r->'por_forma') e)
    = (r->>'vendas')::numeric + (r->>'coberto')::numeric + (r->>'gorjetas_nas_comandas')::numeric, 'formas fecham');
  perform t.ok((r->>'atendimentos')::int = 2, 'atendimentos');
  perform t.ok(relatorio_vendas(t.id('A'), t.hoje(), t.hoje()) = r, 'repetido dá o mesmo');
  perform t.ok((relatorio_vendas(t.id('A'), t.hoje() - 10, t.hoje() - 5)->>'vendas')::numeric = 0, 'período sem venda');
  perform t.erro($q$ select relatorio_vendas(t.id('A'), t.hoje(), t.hoje() - 1) $q$, 'Período inválido');
  perform t.erro($q$ select relatorio_vendas(t.id('A'), t.hoje() - 400, t.hoje()) $q$, 'Período inválido');
  perform t.erro($q$ select relatorio_vendas(t.id('B'), t.hoje(), t.hoje()) $q$, 'Sem acesso');
  perform t.erro($q$ select itens_vendidos(t.id('A'), now(), now()) $q$, 'permission denied');

  -- cota-parte: b1 50% e b2 40% sobre o valor depois do desconto
  q := cota_parte(t.id('A'), t.hoje(), t.hoje());
  perform t.ok((q->'total'->>'servicos')::numeric =
    (select sum((e->>'vendas')::numeric) from jsonb_array_elements(r->'por_servico') e), 'base é o serviço vendido');
  perform t.ok((q->'total'->>'salao')::numeric + (q->'total'->>'profissional')::numeric = (q->'total'->>'servicos')::numeric,
    'salão + profissional = serviços');
  perform t.ok((q->'total'->>'profissional')::numeric
    + (select sum((e->>'comissao_produtos')::numeric) from jsonb_array_elements(q->'linhas') e) = (res->>'comissoes')::numeric,
    'comissão de serviço + de produto = total');
  perform t.ok((select (e->>'comissao_produtos')::numeric > 0 from jsonb_array_elements(q->'linhas') e where e->>'nome' = 'Um'),
    'cerveja fica fora da cota-parte');
  perform t.erro($q$ select cota_parte(t.id('A'), null, t.hoje()) $q$, 'Período inválido');
  perform t.ok(cota_parte(t.id('A'), t.hoje(), t.hoje()) = q, 'repetido');

  -- recibo
  f := fechar_comissao(t.id('b1'), t.hoje(), t.hoje());
  insert into ids values ('f1', f);
  x := recibo_acerto(f);
  perform t.ok(x->>'barbeiro' = 'Um' and (select sum((e->>'valor')::numeric) from jsonb_array_elements(x->'itens') e)
    = (x->>'comissao')::numeric + (x->>'gorjetas')::numeric, 'recibo soma os itens');
  perform t.ok(recibo_acerto(f) = x, 'recibo repetido');
  perform t.erro($q$ select recibo_acerto(gen_random_uuid()) $q$, 'não encontrado');

  -- reabrir venda paga: o estorno da bebida continua fora da cota-parte
  perform reabrir_comanda(c);
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":84.99}]');
  perform t.ok((cota_parte(t.id('A'), t.hoje(), t.hoje())->'linhas') = (q->'linhas'), 'estorno não muda a divisão');

  -- ranking: desligado por padrão
  perform t.ok(not (ranking_equipe(t.id('A'))->>'ligado')::boolean and ranking_equipe(t.id('A'))->'linhas' = '[]', 'desligado');
  -- meu dia: dono sem barbeiro
  perform t.erro($q$ select meu_dia(t.id('A')) $q$, 'não está ligado');
end $$;

-- gerente não liga o ranking, nem pela função nem direto na tabela
select set_config('request.jwt.claim.sub', t.id('gerente_a')::text, true);
select t.erro($$ select ligar_ranking(t.id('A'), true) $$, 'não permite');
select t.erro($$ insert into config (barbearia_id, chave, valor) values (t.id('A'), 'ranking_equipe', 'true') $$, 'Só o dono');

select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro($$ select ligar_ranking(t.id('A'), null) $$, 'Informe');
select ligar_ranking(t.id('A'), true);
select ligar_ranking(t.id('A'), true);
select t.ok((select count(*) = 1 from config where chave = 'ranking_equipe'), 'ligar repetido');
select t.ok((select count(*) = 2 and count(*) filter (where e->>'vendas' is not null) = 2
  from jsonb_array_elements(ranking_equipe(t.id('A'))->'linhas') e), 'dono vê os valores');

select set_config('request.jwt.claim.sub', t.id('gerente_a')::text, true);
select t.erro($$ update config set valor = 'false' where chave = 'ranking_equipe' $$, 'Só o dono');
select t.erro($$ delete from config where chave = 'ranking_equipe' $$, 'Só o dono');

-- barbeiro Dois: só o que é dele
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.erro($$ select relatorio_vendas(t.id('A'), t.hoje(), t.hoje()) $$, 'não permite');
select t.erro($$ select cota_parte(t.id('A'), t.hoje(), t.hoje()) $$, 'não permite');
select t.erro($$ select recibo_acerto(t.v('f1')) $$, 'no que é dele');
select t.erro($$ select ligar_ranking(t.id('A'), false) $$, 'não permite');
do $$
declare m jsonb := meu_dia(t.id('A')); r jsonb := ranking_equipe(t.id('A'));
begin
  perform t.ok(m->>'nome' = 'Dois' and jsonb_array_length(m->'comandas') = 2, 'as duas comandas dele: ' || (m->'comandas')::text);
  perform t.ok((select count(*) = 1 from jsonb_array_elements(m->'comandas') e where (e->>'minha')::boolean), 'marca a comanda própria');
  perform t.ok(position('Cerveja' in (m->'comandas')::text) = 0, 'sem item de colega');
  perform t.ok((select sum((e->>'valor')::numeric) from jsonb_array_elements(m->'comandas') e) = 70, 'só o valor dele');
  perform t.ok((m->>'comissao_dia')::numeric = (select sum(valor) from comissoes where tipo <> 'gorjeta'), 'só a comissão dele');
  perform t.ok(meu_dia(t.id('A'), t.hoje() - 30)->'comandas' = '[]', 'outro dia vazio');
  perform t.ok((select count(*) = 1 from jsonb_array_elements(r->'linhas') e where e->>'vendas' is not null)
    and (select bool_and((e->>'voce')::boolean) from jsonb_array_elements(r->'linhas') e where e->>'vendas' is not null),
    'ranking não mostra valor de colega');
  perform t.ok(meu_dia(t.id('A')) = m, 'repetido');
end $$;
select t.erro($$ select meu_dia(t.id('B')) $$, 'Sem acesso');

select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.ok(recibo_acerto(t.v('f1'))->>'barbeiro' = 'Um', 'o próprio recibo');
