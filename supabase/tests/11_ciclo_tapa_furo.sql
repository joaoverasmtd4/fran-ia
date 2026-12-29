insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values (t.id('A'), '00:00', '00:00');
insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values (t.id('cx'), t.id('A'), 'fran_a_1', 'conectada');
update servicos set conta_no_ciclo = false where id = t.id('barba');
create function pg_temp.hoje() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
-- comanda fechada há N dias
create function pg_temp.visita(cli uuid, dias int, serv uuid default md5('corte')::uuid, barb uuid default md5('b1')::uuid)
returns uuid language plpgsql as $$
declare c uuid; q timestamptz := case when dias = 0 then now() else t.em('10:00', pg_temp.hoje() - dias) end;
begin
  insert into comandas (barbearia_id, unidade_id, numero, cliente_id, barbeiro_id, subtotal, total)
  values (t.id('A'), t.id('uA'), proximo_numero_comanda(t.id('A')), cli, barb, 40, 40) returning id into c;
  insert into comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd, preco_unit, total)
  values (t.id('A'), t.id('uA'), c, 'servico', serv, 'x', barb, 1, 40, 40);
  update comandas set status = 'fechada', fechada_em = q, primeira_fechada_em = q where id = c;
  return c;
end $$;
create function pg_temp.cliente(n text, VARIADIC dias int[]) returns uuid language plpgsql as $$
declare d int; v uuid := t.id(n);
begin
  insert into clientes (id, barbearia_id, nome, telefone)
  values (v, t.id('A'), n, '479' || lpad((abs(hashtext(n)) % 100000000)::text, 8, '0'));
  foreach d in array dias loop perform pg_temp.visita(v, d); end loop;
  return v;
end $$;

-- ===== ciclo =====
do $$
declare v uuid;
begin
  v := pg_temp.cliente('dois', 50, 40, 20);
  perform t.ok((select ciclo_dias = 16 and ciclo_nivel = 'baixa' and proxima_data_prevista = pg_temp.hoje() - 4 from clientes where id = v), 'pesos 1 e 0,8');
  v := pg_temp.cliente('media', 60, 45, 30, 15);
  perform t.ok((select ciclo_dias = 15 and ciclo_nivel = 'media' from clientes where id = v), 'média');
  v := pg_temp.cliente('alta', 75, 60, 45, 30, 15, 0);
  perform t.ok((select ciclo_dias = 15 and ciclo_nivel = 'alta' and ciclo_confianca = 1 from clientes where id = v), 'alta');
  v := pg_temp.cliente('sumico', 135, 120, 105, 90, 0);
  perform t.ok((select ciclo_dias = 15 from clientes where id = v), 'descarta sumiço');
  perform calcular_ciclo_cliente(v); perform calcular_ciclo_cliente(v);
  perform t.ok((select ciclo_dias = 15 from clientes where id = v), 'repetido');
  v := pg_temp.cliente('novo', 10);
  perform t.ok((select ciclo_nivel = 'estimativa' and ciclo_dias = 15 and proxima_data_prevista = pg_temp.hoje() + 5 from clientes where id = v), 'estimativa pela mediana');
  perform pg_temp.visita(v, 25, t.id('barba')); perform pg_temp.visita(v, 40, t.id('barba'));
  perform t.ok((select ciclo_nivel = 'estimativa' from clientes where id = v), 'barba não conta');
  perform t.erro($q$ select calcular_ciclo_cliente(t.id('nada')) $q$, 'não encontrado');
  perform t.ok(recalcular_ciclos() = 5, 'rotina diária');
  perform t.ok(estado_ciclo(15, date '2026-01-16', date '2026-01-13') = 'na_epoca'
    and estado_ciclo(15, date '2026-01-16', date '2026-01-12') = 'em_dia'
    and estado_ciclo(15, date '2026-01-16', date '2026-01-17') = 'atrasado'
    and estado_ciclo(15, date '2026-01-16', date '2026-02-01') = 'sumido', 'estados');
  delete from comandas; delete from clientes where barbearia_id = t.id('A') and id not in (t.id('joao'), t.id('pedro'));
end $$;

-- ===== tapa-furo =====
do $$
declare
  A_ uuid := t.id('A'); ini timestamptz := t.em('10:00', pg_temp.hoje() + 1); a uuid; tf uuid; r jsonb;
  c1 uuid; c2 uuid; c3 uuid; novo uuid; com uuid; i int;
begin
  perform set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
  for i in 1..11 loop perform pg_temp.cliente('c' || i, 45, 30, 15); end loop;
  update clientes set aceita_mensagens = false where id = t.id('c10');
  update clientes set lista_negra = true where id = t.id('c11');
  insert into config (barbearia_id, chave, valor) values (A_, 'tapa_furo_desconto_max_pct', '10');
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), ini);
  perform cancelar_agendamento(a);
  select id into tf from tapa_furos where agendamento_cancelado_id = a;
  perform t.ok((select status = 'aguardando' and desconto_max_pct = 10 from tapa_furos where id = tf), 'pergunta ao barbeiro');
  perform t.ok(abrir_tapa_furo(a) = tf and (select count(*) = 1 from tapa_furos), 'abrir repetido');
  perform t.ok((proxima_onda_tapa_furo(tf)->>'convidados')::int = 0, 'sem "sim" não chama');
  perform t.erro(format('select responder_tapa_furo(%L, ''talvez'')', tf), 'inválida');
  perform t.ok(responder_tapa_furo(tf, 'sim') = 'buscando' and responder_tapa_furo(tf, 'sim') = 'buscando', 'sim (repetido)');
  perform t.ok((select count(*) = 9 from candidatos_tapa_furo(tf)), 'filtros');
  r := proxima_onda_tapa_furo(tf, now(), jsonb_build_object(t.id('c1')::text, 'texto da IA'));
  perform t.ok((r->>'convidados')::int = 3 and (r->>'onda')::int = 1, 'onda 1');
  perform t.ok((proxima_onda_tapa_furo(tf)->>'convidados')::int = 0, 'repetida espera o prazo');
  perform t.ok((select count(*) = 3 and count(distinct texto) = 3 from fila_envio where motivo = 'tapa_furo'), 'mensagens diferentes');
  select cliente_id into c1 from tapa_furo_convites where tapa_furo_id = tf order by cliente_id limit 1;
  r := proxima_onda_tapa_furo(tf, now() + interval '11 minutes');
  perform t.ok((r->>'onda')::int = 2 and (r->>'convidados')::int = 3, 'onda 2');
  perform t.ok((select bool_and(desconto_pct = case when onda = 1 then 0 else 10 end) from tapa_furo_convites), 'desconto só depois');
  select cliente_id into c2 from tapa_furo_convites where onda = 2 order by cliente_id limit 1;
  perform recusar_tapa_furo(A_, tf, c1); perform recusar_tapa_furo(A_, tf, c1);
  perform t.erro(format('select recusar_tapa_furo(t.id(''A''), %L, t.id(''joao''))', tf), 'não foi convidado');
  perform t.erro(format('select reservar_tapa_furo(t.id(''A''), %L, t.id(''joao''))', tf), 'não foi convidado');
  perform t.erro(format('select reservar_tapa_furo(t.id(''B''), %L, %L)', tf, c2), 'não encontrada');

  r := reservar_tapa_furo(A_, tf, c2);
  novo := (r->>'agendamento_id')::uuid;
  perform t.ok(r->>'resultado' = 'reservado' and (select origem = 'tapa_furo' and inicio = ini and cliente_id = c2 from agendamentos where id = novo), 'reservou');
  r := reservar_tapa_furo(A_, tf, c2);
  perform t.ok(r->>'resultado' = 'reservado' and (r->>'repetida')::boolean, 'sim repetido');
  perform t.ok(reservar_tapa_furo(A_, tf, c1)->>'resultado' = 'preenchida', 'segundo recebe preenchida');
  perform t.ok((select count(*) = 0 from fila_envio where motivo = 'tapa_furo' and status = 'pendente'), 'fila limpa');
  perform t.ok((select not confirmado and valor = 36 and origem = 'tapa_furo' from dinheiro_recuperado), 'ainda não confirmado');
  com := iniciar_atendimento(novo);
  perform t.ok((select desconto_pct = 10 and total = 36 from comandas where id = com), 'desconto na comanda');
  perform fechar_comanda(com, '[{"forma":"pix","valor":36}]');
  perform t.ok((select confirmado and valor = 36 from dinheiro_recuperado), 'confirmado ao fechar');
  perform t.ok((select total_atendimentos >= 0 and ultimo_atendimento_em is not null and ciclo_dias is not null from clientes where id = c2), 'ciclo recalculado');
  perform t.ok((select count(*) = 0 from logs_erro), 'sem erro no gatilho');
  perform reabrir_comanda(com);
  perform t.ok((select not confirmado from dinheiro_recuperado), 'reaberta desfaz');

  -- três ondas e expira; 9 convites
  delete from fila_envio;
  a := criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('11:00', pg_temp.hoje() + 1));
  perform cancelar_agendamento(a);
  select id into tf from tapa_furos where agendamento_cancelado_id = a;
  perform responder_tapa_furo(tf, 'sim');
  delete from agendamentos where id <> a and id <> novo and status <> 'cancelado';
  perform proxima_onda_tapa_furo(tf, now());
  perform proxima_onda_tapa_furo(tf, now() + interval '11 minutes');
  perform t.ok(processar_tapa_furos(now() + interval '22 minutes') = 1, 'rotina');
  perform t.ok((select count(*) <= 9 and max(onda) = 3 from tapa_furo_convites where tapa_furo_id = tf), 'máximo 3 ondas');
  perform processar_tapa_furos(now() + interval '33 minutes');
  perform t.ok((select status = 'expirado' from tapa_furos where id = tf), 'expirou');
  select cliente_id into c3 from tapa_furo_convites where tapa_furo_id = tf limit 1;
  perform t.ok(reservar_tapa_furo(A_, tf, c3)->>'resultado' = 'encerrada', 'sim depois do fim');

  -- sempre tentar; vaga tomada por fora; parar
  delete from fila_envio;
  a := criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('14:00', pg_temp.hoje() + 1));
  perform cancelar_agendamento(a);
  select id into tf from tapa_furos where agendamento_cancelado_id = a;
  perform t.ok(responder_tapa_furo(tf, 'sempre') = 'buscando', 'sempre');
  perform proxima_onda_tapa_furo(tf);
  select cliente_id into c3 from tapa_furo_convites where tapa_furo_id = tf limit 1;
  perform criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('14:00', pg_temp.hoje() + 1));
  perform t.ok(reservar_tapa_furo(A_, tf, c3)->>'resultado' = 'preenchida', 'marcaram por fora');
  a := criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('15:00', pg_temp.hoje() + 1));
  perform cancelar_agendamento(a);
  select id into tf from tapa_furos where agendamento_cancelado_id = a;
  perform t.ok((select status = 'buscando' from tapa_furos where id = tf), 'já começa buscando');
  perform t.ok(responder_tapa_furo(tf, 'parar') = 'desistiu' and responder_tapa_furo(tf, 'parar') = 'desistiu', 'parar');
  -- longe demais não abre
  a := criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('10:00'));
  perform cancelar_agendamento(a);
  perform t.ok(not exists (select 1 from tapa_furos where agendamento_cancelado_id = a), 'fora das 48 h');
  perform t.erro(format('select abrir_tapa_furo(%L)', a), '48 horas');
end $$;

-- ===== lista negra =====
do $$
declare v uuid; a uuid; i int;
begin
  v := pg_temp.cliente('faltoso', 45, 30, 15);
  a := criar_agendamento(t.id('uA'), v, array[t.id('corte')], t.id('b2'), t.em('10:00', pg_temp.hoje() - 100));
  perform marcar_falta(a);
  a := criar_agendamento(t.id('uA'), v, array[t.id('corte')], t.id('b2'), t.em('10:00', pg_temp.hoje() - 2));
  perform marcar_falta(a);
  perform t.ok((select not lista_negra from clientes where id = v), 'falta antiga não conta');
  a := criar_agendamento(t.id('uA'), v, array[t.id('corte')], t.id('b2'), t.em('11:00', pg_temp.hoje() - 1));
  perform marcar_falta(a);
  perform t.erro(format('select marcar_falta(%L)', a), 'já foi marcada');
  perform t.ok((select lista_negra and faltas = 3 and lista_negra_desde is not null from clientes where id = v), '2 faltas em 90 dias');
  perform pg_temp.visita(v, 0); perform pg_temp.visita(v, 0);
  perform t.ok((select lista_negra from clientes where id = v), 'ainda na lista');
  perform pg_temp.visita(v, 0);
  perform t.ok((select not lista_negra from clientes where id = v), 'sai após 3 comparecimentos');
end $$;

-- ===== retorno, sumidos, pós-corte =====
do $$
declare
  A_ uuid := t.id('A'); v uuid; s uuid; q timestamptz := t.em('10:00', pg_temp.hoje()); f uuid; a uuid; r jsonb; com uuid;
begin
  delete from fila_envio;
  update clientes set aceita_mensagens = false where barbearia_id = A_;
  v := pg_temp.cliente('atrasado', 50, 35, 20);
  s := pg_temp.cliente('sumido', 100, 90, 80);
  perform t.ok(enfileirar_retornos(t.em('12:00', pg_temp.hoje())) = 0, 'fora do horário');
  perform t.ok(enfileirar_retornos(q) = 2, 'retorno e sumido');
  perform t.ok(enfileirar_retornos(q) = 0, 'não repete');
  perform t.ok((select texto like '% ou %' from fila_envio where cliente_id = v), 'dois horários');
  perform t.ok(enfileirar_retornos(q + interval '31 days') >= 1, 'passaram 31 dias');
  perform t.ok((select count(*) = 2 from retorno_contatos where cliente_id = s), 'segunda mensagem ao sumido');
  perform enfileirar_retornos(q + interval '62 days');
  perform t.ok((select count(*) = 2 from retorno_contatos where cliente_id = s), 'depois para');
  -- marcou depois da mensagem
  update fila_envio set status = 'enviando', tentativas = 1, agendar_para = now() where cliente_id = v and chave like 'retorno:%' returning id into f;
  perform marcar_enviado(f);
  a := srv_criar_agendamento(A_, t.id('uA'), v, array[t.id('corte')], t.id('b2'), t.em('16:00'));
  perform t.ok((select origem = 'retorno' and not confirmado from dinheiro_recuperado where agendamento_id = a)
    and (select count(*) = 1 from retorno_contatos where cliente_id = v and resultado = 'marcou'), 'dinheiro do retorno');

  -- pós-corte
  delete from fila_envio;
  v := pg_temp.cliente('cortou', 0);
  update comandas set fechada_em = now() - interval '3 hours', primeira_fechada_em = now() - interval '3 hours' where cliente_id = v;
  perform t.ok(enfileirar_pos_corte() = 1 and enfileirar_pos_corte() = 0, 'pesquisa uma vez');
  r := registrar_pesquisa(A_, v, 2, 'demorou');
  perform t.ok((r->>'avisar_dono')::boolean and not (r->>'pedir_google')::boolean, 'nota baixa');
  r := registrar_pesquisa(A_, v, 5);
  perform t.ok((r->>'nota')::int = 2, 'repetida não troca');
  perform t.erro(format('select registrar_pesquisa(t.id(''A''), %L, 6)', v), '1 a 5');
  perform t.erro($q$ select registrar_pesquisa(t.id('B'), t.id('cliB'), 5) $q$, 'Nenhuma pesquisa');
end $$;

-- ===== acesso =====
select t.ok((select count(*) = 20 and bool_and(not has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('visitas_ciclo','calcular_ciclo_cliente',
  'recalcular_ciclos','comandas_apos_status','clientes_marcar_lista_negra','tapa_furo_criar','agendamentos_apos_mudanca',
  'tapa_furo_encerrar','servicos_habituais','candidatos_tapa_furo','proxima_onda_tapa_furo','processar_tapa_furos',
  'reservar_tapa_furo','recusar_tapa_furo','enfileirar_retornos','enfileirar_pos_corte','registrar_pesquisa',
  'fila_apos_envio','estado_ciclo','turno')), 'só servidor');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from tapa_furos) and (select count(*) = 0 from tapa_furo_convites)
  and (select count(*) = 0 from retorno_contatos) and (select count(*) = 0 from pesquisas)
  and (select count(*) = 0 from dinheiro_recuperado), 'B não lê a A');
select t.erro($$ select responder_tapa_furo(t.id('x'), 'sim') $$, 'não encontrada');
reset role;
create temp table alvo on commit drop as select id, agendamento_cancelado_id a from tapa_furos limit 1;
grant select on alvo to authenticated;
set local role authenticated;
select t.erro($$ select responder_tapa_furo((select id from alvo), 'sim') $$, 'Sem acesso');
select t.erro($$ select abrir_tapa_furo((select a from alvo)) $$, 'Sem acesso');
select t.erro($$ select reservar_tapa_furo(t.id('A'), (select id from alvo), t.id('joao')) $$, 'permission denied');
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.erro($$ update tapa_furos set status = 'buscando' $$, 'permission denied');
select t.ok((select count(*) = 0 from tapa_furos), 'barbeiro só vê os dele');
