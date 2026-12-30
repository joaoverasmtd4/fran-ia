-- pesquisa de preço: trava por cidade, reaproveitamento, limite, vizinhas e permissões
update barbearias set cidade = 'Vila Pequena', uf = 'SC', bairro = 'Centro' where id = t.id('A');
update barbearias set cidade = 'vila pequena ', uf = 'sc' where id = t.id('B');

-- tela não chama as funções do servidor nem escreve na tabela
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro($$ select srv_iniciar_coleta_preco(t.id('A')) $$, 'permission denied');
select t.erro($$ select srv_concluir_coleta(t.id('A'), '[]') $$, 'permission denied');
select t.erro($$ insert into coletas_preco (barbearia_id, cidade, uf, cidade_chave) values (t.id('A'), 'x', 'SC', 'x') $$, 'permission denied');
select t.ok(coleta_preco(t.id('A')) is null, 'sem coleta');
select t.erro($$ select coleta_preco(t.id('B')) $$, 'acesso');
reset role;
select set_config('request.jwt.claim.sub', '', true);

select t.ok(srv_iniciar_coleta_preco(t.id('A'), false)->>'situacao' = 'sem_chave', 'sem chave não cria');
create temp table c on commit drop as select srv_iniciar_coleta_preco(t.id('A')) r;
select t.ok((select r->>'situacao' = 'nova' from c), 'nova');
select t.ok(srv_iniciar_coleta_preco(t.id('B'))->>'situacao' = 'em_andamento', 'outra barbearia da mesma cidade espera');
select t.ok(srv_andamento_coleta((select (r->>'coleta_id')::uuid from c), 'servicos', 3, 2, 2), 'andamento');

-- 3 na cidade e 2 na vizinha: a vizinha entra sozinha na comparação
select t.ok(srv_concluir_coleta((select (r->>'coleta_id')::uuid from c), (
  select jsonb_agg(jsonb_build_object('barbearia', 'B' || n, 'cidade', case when n <= 3 then 'Vila Pequena' else 'Cidade Ao Lado' end,
    'servico', 'corte', 'preco', 30 + 5 * n, 'url', 'https://exemplo.test/' || n)) from generate_series(1, 5) n),
  array['Cidade Ao Lado']) = 5, '5 gravados');
select t.ok(srv_concluir_coleta((select (r->>'coleta_id')::uuid from c), '[]') = 0, 'concluir de novo não faz nada');

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$ declare r jsonb := comparar_preco(t.id('A')); k jsonb := coleta_preco(t.id('A')); begin
  perform t.ok(r->>'situacao' = 'ok' and (r->>'amostra')::int = 5 and r->'vizinhas' = '["Cidade Ao Lado"]'
    and (r->>'preco_do_meio')::numeric = 45 and r->>'cidade' = 'Vila Pequena' and r->'nivel' is null, 'vizinhas: ' || r::text);
  perform t.ok(k->>'status' = 'concluida' and not (k->>'vencida')::boolean, 'coleta: ' || k::text);
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', true);

select t.ok(srv_iniciar_coleta_preco(t.id('A'))->>'situacao' = 'reaproveitada', 'menos de 30 dias');
update coletas_preco set concluida_em = now() - interval '31 days', iniciada_em = now() - interval '31 days';
select t.ok(srv_iniciar_coleta_preco(t.id('A'))->>'situacao' = 'nova', 'vencida pesquisa de novo');
-- parada há mais de 5 minutos não trava; 3 que gastaram busca esgotam o mês
update coletas_preco set atualizada_em = now() - interval '6 minutes', buscas = 1 where status = 'rodando';
select t.ok(srv_iniciar_coleta_preco(t.id('A'))->>'situacao' = 'nova', 'parada liberada');
update coletas_preco set status = 'falhou', buscas = 1 where status = 'rodando';
select t.ok(srv_iniciar_coleta_preco(t.id('A'))->>'situacao' = 'nova', 'terceira');
update coletas_preco set status = 'falhou', buscas = 1 where status = 'rodando';
select t.ok(srv_iniciar_coleta_preco(t.id('A'))->>'situacao' = 'limite', 'limite');

update barbearias set cidade = null where id = t.id('B');
select t.ok(srv_iniciar_coleta_preco(t.id('B'))->>'situacao' = 'sem_cidade', 'sem cidade');

-- nível: 15 barbearias, a casa (R$ 40) fica entre as populares
insert into precos_regiao (cidade, uf, barbearia_nome, servico_padrao, preco, fonte_url, coletado_em)
  select 'Vila Pequena', 'SC', 'N' || n, 'corte', 30 + 3 * n, 'https://exemplo.test/n', current_date from generate_series(1, 15) n;
do $$ declare r jsonb := comparar_preco(t.id('A')); begin
  perform t.ok(r->'nivel'->>'nome' = 'popular' and (r->'nivel'->>'amostra')::int >= 5 and r->'vizinhas' = '[]', 'nível: ' || r::text);
end $$;
