-- mentor: cenário pequeno conferido à mão. D = ontem, janela de 30 dias.
-- Jornada: 2 barbeiros x 540 min x 30 dias = 32400, menos 1 dia bloqueado = 31860.
-- Na janela: 10 comandas em D-20 (6 de corte 40, 4 de corte+barba 70 = 520), 1 pomada 35, 3 cervejas 30,
-- desconto 25 e gorjeta 5 (fora). Faturamento 560, ticket 56, sobre o corte 1,40.
-- Minutos atendidos: 10x30 + 4x20 = 380 (1,19%). Produtos 10/100, bebidas 30/100, combos 40%.
-- Saiu agendado 4/10 = 40%. Faltas 1/10 = 10%. Retorno 3/5 = 60%. Preço 40 / meio 50 = 80%.
-- Pontos: 0 + 16 + 13,33 + 5 + 4,12 + 2,5 + 1,67 = 42,62 -> nota 43.
create temp table d on commit drop as select current_date - 1 as d;
grant select on d to authenticated;
update barbearias set cidade = 'Itajaí', uf = 'SC' where id = t.id('A');
insert into bloqueios (barbearia_id, barbeiro_id, inicio, fim)
  select t.id('A'), t.id('b1'), t.em('00:00', d - 2), t.em('23:59', d - 2) from d;
insert into clientes (id, barbearia_id, nome, ciclo_dias)
  select t.id('m' || n), t.id('A'), 'Cliente ' || n, case when n <= 5 then 20 end from generate_series(1, 12) n;

create function t.com(n int, cli text, dia date, servs text[], desconto numeric default 0, gorjeta numeric default 0)
returns uuid language plpgsql as $$
declare c uuid := t.id('c' || n); s text; q timestamptz := t.em('10:00', dia); v numeric := 0; x public.servicos;
begin
  insert into comandas (id, barbearia_id, unidade_id, numero, cliente_id, barbeiro_id, status, criado_em, fechada_em, primeira_fechada_em)
  values (c, t.id('A'), t.id('uA'), n, t.id(cli), t.id('b1'), 'fechada', q - interval '30 min', q, q);
  foreach s in array servs loop
    select * into x from servicos where id = t.id(s);
    insert into comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd, preco_unit, total)
    values (t.id('A'), t.id('uA'), c, 'servico', x.id, x.nome, t.id('b1'), 1, x.preco, x.preco);
    v := v + x.preco;
  end loop;
  update comandas set subtotal = v, desconto = com.desconto, gorjeta = com.gorjeta, total = v - com.desconto + com.gorjeta where id = c;
  return c;
end $$;
create function t.prod(n int, p text, tipo text) returns void language plpgsql as $$
declare x public.produtos;
begin
  select * into x from produtos where id = t.id(p);
  insert into comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, qtd, preco_unit, total)
  values (t.id('A'), t.id('uA'), t.id('c' || n), tipo, x.id, x.nome, 1, x.preco, x.preco);
  update comandas set subtotal = subtotal + x.preco, total = total + x.preco where id = t.id('c' || n);
end $$;

-- coorte: 5 clientes em D-45 (ciclo 20 dias, prazo 30); 3 voltam em D-20
select t.com(100 + n, 'm' || n, d - 45, array['corte']) from d, generate_series(1, 5) n;
-- janela: m1..m3 (voltaram) e m6..m12 = 10 comandas
select t.com(n, 'm' || case when n <= 3 then n else n + 2 end, d - 20,
  case when n <= 6 then array['corte'] else array['corte','barba'] end,
  case when n = 7 then 25 else 0 end, case when n = 8 then 5 else 0 end) from d, generate_series(1, 10) n;
select t.prod(1, 'pomada', 'produto');
select t.prod(n, 'cerveja', 'bebida') from generate_series(2, 4) n;
-- 4 saíram com o próximo horário marcado; um 5º marcou 2 dias depois (não conta)
insert into agendamentos (barbearia_id, unidade_id, cliente_id, barbeiro_id, inicio, fim, criado_em)
  select t.id('A'), t.id('uA'), t.id('m' || case when n <= 3 then n else n + 2 end), t.id('b2'),
    t.em('09:00', current_date + 5) + n * interval '1 hour', t.em('09:30', current_date + 5) + n * interval '1 hour',
    t.em('10:00', d - 20) + case when n = 5 then interval '48 hours' else interval '1 hour' end
  from d, generate_series(1, 5) n;
-- 10 horários que chegaram ao dia, 1 falta
insert into agendamentos (barbearia_id, unidade_id, barbeiro_id, inicio, fim, status, criado_em)
  select t.id('A'), t.id('uA'), t.id('b1'), t.em('13:00', d - 10) + n * interval '30 min', t.em('13:30', d - 10) + n * interval '30 min',
    case when n = 0 then 'faltou' else 'confirmado' end, t.em('10:00', d - 15) from d, generate_series(0, 9) n;
insert into precos_regiao (cidade, uf, barbearia_nome, servico_padrao, preco, fonte_url, coletado_em)
  select 'Itajaí', 'SC', 'B' || n, 'corte', 35 + 5 * n, 'https://exemplo.test/' || n, current_date - 5 from generate_series(1, 4) n;

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);

-- referências: só aparecem depois de conferidas
select t.ok((select count(*) = 0 from mentor_referencias), 'sem conferir não aparece');
reset role;
select t.ok((select count(*) = 8 and bool_and(url ~ '^https' and fonte <> '' and coletado_em is not null) from mentor_referencias), '8 com fonte, url e data');
update mentor_referencias set conferido_em = current_date;
set local role authenticated;
select t.ok((select count(*) = 8 from mentor_referencias), 'conferidas aparecem');
select t.erro($$ update mentor_referencias set valor = 1 $$, 'permission denied');
select t.erro($$ insert into precos_regiao (cidade, uf, barbearia_nome, servico_padrao, preco, fonte_url, coletado_em) values ('x','SC','y','corte',1,'https://x.test',current_date) $$, 'permission denied');

-- preço: 4 não bastam; com o concorrente do dono são 5
select t.ok(comparar_preco(t.id('A'))->>'situacao' = 'amostra insuficiente', 'amostra 4');
insert into concorrentes (barbearia_id, nome, precos) values (t.id('A'), 'Vizinho', '{"corte": 60}');
do $$ declare r jsonb := comparar_preco(t.id('A')); begin
  perform t.ok(r->>'situacao' = 'ok' and (r->>'amostra')::int = 5 and (r->>'preco_do_meio')::numeric = 50
    and (r->>'faixa_min')::numeric = 45 and (r->>'faixa_max')::numeric = 55 and (r->>'relacao_pct')::numeric = 80
    and (r->>'diferenca_pct')::numeric = -20 and (r->>'informados_pelo_dono')::int = 1, 'preço: ' || r::text);
end $$;
select t.ok(comparar_preco(t.id('A'), 'barba')->>'situacao' = 'amostra insuficiente', 'barba sem dado');
select t.erro($$ select comparar_preco(t.id('A'), 'tintura') $$, 'inválido');
select t.ok(servico_padrao('Corte + Barba') = 'corte_barba' and servico_padrao('Corte infantil') is null and servico_padrao('Sobrancelha') = 'sobrancelha', 'padronização');

do $$
declare r jsonb; dia date; v jsonb;
begin
  select d into dia from d;
  r := calcular_indicadores(t.id('A'), dia, 30);
  perform t.ok((r->>'comandas')::int = 10 and (r->>'faturamento')::numeric = 560 and (r->>'ticket_medio')::numeric = 56
    and (r->>'ticket_sobre_corte')::numeric = 1.40, 'ticket: ' || r::text);
  perform t.ok((r->>'ocupacao')::numeric = 1.19 and (r->>'produtos_por_100')::numeric = 10
    and (r->>'bebidas_por_100')::numeric = 30 and (r->>'combos_pct')::numeric = 40, 'ocupação e vendas: ' || r::text);
  perform t.ok((r->>'saiu_agendado_pct')::numeric = 40 and (r->>'faltas_pct')::numeric = 10
    and (r->>'retorno_pct')::numeric = 60 and (r->>'novos')::int = 7, 'agenda e retorno: ' || r::text);
  perform t.ok((r->>'nota')::int = 43, 'nota: ' || r::text);
  -- ocupação: (75-1,19)% x 31860 / 38 min x 56
  perform t.ok(r->>'maior_furo' = 'ocupacao' and (r->>'perda_estimada')::numeric = 34654.96, 'maior furo: ' || r::text);
  v := r->'detalhes';
  perform t.ok((v->'ticket_sobre_corte'->>'perda_estimada')::numeric = 40 and (v->'retorno_pct'->>'perda_estimada')::numeric = 28
    and (v->'produtos_por_100'->>'perda_estimada')::numeric = 35 and (v->'faltas_pct'->>'perda_estimada')::numeric = 33.6
    and (v->'preco_regiao_pct'->>'perda_estimada')::numeric = 100 and v->'saiu_agendado_pct'->>'perda_estimada' is null, 'perdas: ' || v::text);
  perform t.ok(calcular_indicadores(t.id('A'), dia, 30) = r and (select count(*) = 1 from mentor_indicadores)
    and (select count(*) = 1 from mentor_notas), 'repetido não duplica');
  r := calcular_indicadores(t.id('A'), dia, 7);
  perform t.ok(r->>'ticket_medio' = 'dados insuficientes' and r->>'ocupacao' = 'dados insuficientes'
    and not r ? 'nota' and (select ticket_medio is null from mentor_indicadores where janela = 7), '7 dias sem dados: ' || r::text);
  perform t.erro($q$ select calcular_indicadores(t.id('A'), null, 15) $q$, 'Janela');
  perform t.erro($q$ select calcular_indicadores(t.id('A'), current_date + 3) $q$, 'futuro');
end $$;

-- reabrir tira a comanda da conta; fechar devolve
select reabrir_comanda(t.id('c10'));
select t.ok((calcular_indicadores(t.id('A'), (select d from d))->>'faturamento')::numeric = 490, 'reaberta sai');
select fechar_comanda(t.id('c10'), '[{"forma":"pix","valor":70}]');
select t.ok((calcular_indicadores(t.id('A'), (select d from d))->>'faturamento')::numeric = 560, 'fechada de novo, na data original');

-- missão da semana
do $$
declare r jsonb; dia date; s date;
begin
  select d into dia from d;
  perform calcular_indicadores(t.id('A'), dia - 7);
  r := missao_semana(t.id('A'), dia - 7);
  perform t.ok(r->>'situacao' = 'ok' and r->>'indicador' = 'ocupacao' and (r->>'meta')::numeric =
    round((r->>'base')::numeric + (75 - (r->>'base')::numeric) / 4, 2), 'missão pelo maior furo: ' || r::text);
  perform t.ok(missao_semana(t.id('A'), dia - 7)->>'id' = r->>'id' and (select count(*) = 1 from mentor_missoes), 'uma por semana');
  r := missao_semana(t.id('A'));
  perform t.ok((select status = 'sem_dados' and resultado is null from mentor_missoes where semana = date_trunc('week', dia - 7)::date), 'fecha a anterior');
end $$;
reset role;
delete from mentor_missoes;
insert into mentor_missoes (barbearia_id, semana, titulo, indicador, base, meta)
  select t.id('A'), date_trunc('week', d - 20)::date, 'x', 'ticket_medio', 40, 50 from d;
set local role authenticated;
select missao_semana(t.id('A'));
select t.ok((select status = 'concluida' and resultado = 56 from mentor_missoes where titulo = 'x'), 'resultado medido');

-- plano, conferência 5: melhora na ocupação sobe a nota e troca o maior furo
reset role;
insert into bloqueios (barbearia_id, barbeiro_id, inicio, fim)
  select t.id('A'), b, t.em('00:00', d - 29), t.em('23:59', d) from d, unnest(array[t.id('b2')]) b;
insert into bloqueios (barbearia_id, barbeiro_id, inicio, fim)
  select t.id('A'), t.id('b1'), t.em('00:00', d - 28), t.em('23:59', d) from d;
set local role authenticated;
do $$ declare r jsonb := calcular_indicadores(t.id('A'), (select d from d)); begin
  -- jornada 540: 380/540 = 70,37%; furo de ocupação cai para menos que o de preço (100)
  perform t.ok((r->>'ocupacao')::numeric = 70.37 and (r->>'nota')::int > 43 and r->>'maior_furo' = 'preco_regiao_pct'
    and (r->>'perda_estimada')::numeric = 100, 'troca de furo: ' || r::text);
end $$;

-- quem não é gestor
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.erro($$ select calcular_indicadores(t.id('A')) $$, 'não permite');
select t.erro($$ select comparar_preco(t.id('A')) $$, 'não permite');
select t.ok((select count(*) = 0 from mentor_notas) and (select count(*) = 0 from concorrentes), 'recepção não lê');
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.erro($$ select missao_semana(t.id('A')) $$, 'não permite');
select t.ok((select count(*) = 0 from mentor_indicadores), 'barbeiro não lê');

-- outra barbearia, sem dados: nada de zero
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.erro($$ select calcular_indicadores(t.id('A')) $$, 'Sem acesso');
select t.erro($$ select comparar_preco(t.id('A')) $$, 'Sem acesso');
select t.erro($$ select missao_semana(t.id('A')) $$, 'Sem acesso');
select t.erro($$ insert into concorrentes (barbearia_id, nome) values (t.id('A'), 'z') $$, 'row-level security');
select t.ok((select count(*) = 0 from mentor_notas) and (select count(*) = 0 from mentor_indicadores)
  and (select count(*) = 0 from mentor_missoes) and (select count(*) = 0 from concorrentes), 'B não lê a A');
do $$ declare r jsonb := calcular_indicadores(t.id('B')); begin
  perform t.ok(r->>'nota' = 'dados insuficientes' and r->>'ticket_medio' = 'dados insuficientes'
    and r->>'retorno_pct' = 'dados insuficientes' and r->>'maior_furo' is null, 'dados insuficientes: ' || r::text);
  perform t.ok(missao_semana(t.id('B'))->>'situacao' = 'dados insuficientes', 'missão sem dados');
end $$;
