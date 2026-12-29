-- permissões: nada do servidor é executável pela tela
select t.ok((select count(*) = 13 and bool_and(not has_function_privilege('authenticated', p.oid, 'execute')
    and not has_function_privilege('anon', p.oid, 'execute') and has_function_privilege('service_role', p.oid, 'execute'))
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('srv_horarios_livres','srv_criar_agendamento',
    'srv_remarcar_agendamento','srv_cancelar_agendamento','srv_confirmar_agendamento','enfileirar_mensagem',
    'pegar_lote_envio','marcar_enviado','marcar_falha','registrar_evento_webhook','registrar_mensagem',
    'registrar_uso_ia','enfileirar_lembretes')), 'só o servidor');
select t.ok(not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
  and ((p.proname like 'agenda\_%' and p.proname <> 'agenda_publica') or p.proname in ('srv_pegar_agendamento','contato_bloqueado','escolher_conexao'))
  and has_function_privilege('authenticated', p.oid, 'execute')), 'miolo fechado');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro($$ select srv_criar_agendamento(t.id('A'), t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00')) $$, 'permission denied');
select t.erro($$ select enfileirar_mensagem(t.id('A'), t.id('cx'), '47992201622', 'oi', 'retorno') $$, 'permission denied');
select t.erro($$ select * from pegar_lote_envio() $$, 'permission denied');
reset role;
-- service_role executa de verdade, sem usuário
select set_config('request.jwt.claim.sub', '', true);
set local role service_role;
do $$ begin perform public.srv_horarios_livres(md5('A')::uuid, md5('uA')::uuid, array[md5('corte')::uuid], null, current_date + 7); end $$;
reset role;

-- ===== agenda pelo servidor =====
do $$
declare a uuid; A_ uuid := t.id('A');
begin
  perform t.ok((select count(*) > 0 from srv_horarios_livres(A_, t.id('uA'), array[t.id('corte')], t.id('b1'), t.dia())), 'horários');
  perform t.erro($q$ select * from srv_horarios_livres(t.id('B'), t.id('uA'), array[t.id('corte')], null, t.dia()) $q$, 'Unidade não encontrada');
  a := srv_criar_agendamento(A_, t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'));
  perform t.ok(srv_criar_agendamento(A_, t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00')) = a
    and (select count(*) = 1 from agendamentos), 'criar repetido');
  perform t.ok((select origem = 'ia' and valor_previsto = 40 from agendamentos where id = a), 'origem ia');
  perform t.erro($q$ select srv_criar_agendamento(t.id('A'), t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:00')) $q$, 'Horário ocupado');
  perform t.erro($q$ select srv_criar_agendamento(t.id('A'), t.id('uA'), t.id('cliB'), array[t.id('corte')], t.id('b1'), t.em('15:00')) $q$, 'Cliente não encontrado');
  perform t.erro($q$ select srv_criar_agendamento(t.id('A'), t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('15:00')) $q$, 'Informe o cliente');
  perform t.erro($q$ select srv_criar_agendamento(t.id('B'), t.id('uA'), t.id('cliB'), array[t.id('corte')], null, t.em('15:00')) $q$, 'Unidade não encontrada');
  -- outro cliente ou outra barbearia não mexe
  perform t.erro(format('select srv_cancelar_agendamento(t.id(''A''), t.id(''pedro''), %L)', a), 'não encontrado');
  perform t.erro(format('select srv_confirmar_agendamento(t.id(''B''), t.id(''joao''), %L)', a), 'não encontrado');
  perform t.erro(format('select srv_remarcar_agendamento(t.id(''A''), null, %L, t.em(''14:00''))', a), 'não encontrado');
  perform srv_remarcar_agendamento(A_, t.id('joao'), a, t.em('14:00'));
  perform srv_remarcar_agendamento(A_, t.id('joao'), a, t.em('14:00'));
  perform srv_confirmar_agendamento(A_, t.id('joao'), a);
  perform srv_confirmar_agendamento(A_, t.id('joao'), a);
  perform t.ok((select inicio = t.em('14:00') and status = 'confirmado' from agendamentos where id = a), 'remarcado e confirmado');
  perform srv_cancelar_agendamento(A_, t.id('joao'), a, 'pelo whatsapp');
  perform t.erro(format('select srv_cancelar_agendamento(t.id(''A''), t.id(''joao''), %L)', a), 'já foi cancelado');
  -- lista negra com efeito "não marcar"
  insert into config (barbearia_id, chave, valor) values (A_, 'lista_negra_efeito', '"nao_marcar"');
  update clientes set lista_negra = true where id = t.id('pedro');
  perform t.erro($q$ select srv_criar_agendamento(t.id('A'), t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('15:00')) $q$, 'direto com a barbearia');
  update clientes set lista_negra = false where id = t.id('pedro');
  delete from agendamentos;
end $$;

-- ===== fila, mensagens, avisos =====
insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values (t.id('A'), '00:00', '00:00');
insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values (t.id('cx'), t.id('A'), 'fran_a_1', 'conectada'),
  (t.id('cxB'), t.id('B'), 'fran_b_1', 'conectada');
insert into conexoes_whatsapp (id, barbearia_id, barbeiro_id, instancia, status) values (t.id('cx1'), t.id('A'), t.id('b1'), 'fran_a_2', 'desconectada');
select t.ok((select unidade_id = t.id('uA') from conexoes_whatsapp where id = t.id('cx')), 'unidade preenchida');
do $$
declare A_ uuid := t.id('A'); r jsonb; r2 jsonb; i int; v uuid;
begin
  r := enfileirar_mensagem(A_, t.id('cx'), '(47) 99220-1622', 'volta aí', 'retorno', p_chave => 'k1');
  perform t.ok(r->>'id' is not null and (select proativa and telefone = '5547992201622' and cliente_id = t.id('joao') from fila_envio where id = (r->>'id')::uuid), 'entrou');
  r2 := enfileirar_mensagem(A_, t.id('cx'), '47992201622', 'volta aí', 'retorno', p_chave => 'k1');
  perform t.ok((r2->>'repetida')::boolean and r2->>'id' = r->>'id', 'mesma chave');
  perform t.ok(enfileirar_mensagem(A_, t.id('cx'), '47992201622', 'promo', 'promocao')->>'recusa' = 'teto_7_dias', '1 proativa em 7 dias');
  perform t.ok(enfileirar_mensagem(A_, t.id('cx'), '47992201622', 'promo', 'promocao', p_agendar_para => now() + interval '8 days')->>'id' is not null, 'depois de 7 dias pode');
  perform t.ok(enfileirar_mensagem(A_, t.id('cx'), '47992201622', 'lembrete', 'lembrete')->>'id' is not null
    and enfileirar_mensagem(A_, t.id('cx'), '47992201622', 'confirma?', 'confirmacao')->>'id' is not null, 'lembrete não conta');
  update conexoes_whatsapp set limite_proativo_dia = 1 where id = t.id('cx');
  perform t.ok(enfileirar_mensagem(A_, t.id('cx'), '47988887777', 'oi', 'retorno')->>'recusa' = 'limite_diario', 'limite diário');
  update conexoes_whatsapp set limite_proativo_dia = 30 where id = t.id('cx');
  update clientes set aceita_mensagens = false where id = t.id('pedro');
  perform t.ok(enfileirar_mensagem(A_, t.id('cx'), '47988887777', 'oi', 'lembrete')->>'recusa' = 'nao_aceita_mensagens', 'saiu');
  update clientes set aceita_mensagens = true, contato_pessoal = true where id = t.id('pedro');
  perform t.ok(enfileirar_mensagem(A_, t.id('cx'), '47988887777', 'oi', 'lembrete')->>'recusa' = 'contato_pessoal', 'pessoal');
  update clientes set contato_pessoal = false where id = t.id('pedro');
  -- silêncio empurra para as 8h
  update ia_config set silencio_inicio = '21:00', silencio_fim = '08:00' where barbearia_id = A_;
  r := enfileirar_mensagem(A_, t.id('cx'), '47911112222', 'oi', 'retorno', p_agendar_para => t.em('22:00'));
  perform t.ok((r->>'agendar_para')::timestamptz = t.em('08:00', t.dia() + 1), 'silêncio');
  r := enfileirar_mensagem(A_, t.id('cx'), '47911113333', 'oi', 'retorno', p_agendar_para => t.em('06:00'));
  perform t.ok((r->>'agendar_para')::timestamptz = t.em('08:00'), 'silêncio de manhã');
  update ia_config set silencio_inicio = '00:00', silencio_fim = '00:00' where barbearia_id = A_;
  perform t.erro($q$ select enfileirar_mensagem(t.id('A'), t.id('cx'), '123', 'oi', 'retorno') $q$, 'Telefone inválido');
  perform t.erro($q$ select enfileirar_mensagem(t.id('A'), t.id('cx'), '47911114444', 'oi', 'spam') $q$, 'Motivo');
  perform t.erro($q$ select enfileirar_mensagem(t.id('A'), t.id('cx'), '47911114444', ' ', 'retorno') $q$, 'vazia');
  perform t.erro($q$ select enfileirar_mensagem(t.id('A'), t.id('cxB'), '47911114444', 'oi', 'retorno') $q$, 'não encontrada');
  perform t.erro($q$ select enfileirar_mensagem(t.id('A'), t.id('cx'), '47911114444', 'oi', 'retorno', t.id('cliB')) $q$, 'Cliente não encontrado');

  -- envio: um por conexão, sem repetir
  delete from fila_envio;
  perform enfileirar_mensagem(A_, t.id('cx'), '47992201622', 'um', 'lembrete');
  perform enfileirar_mensagem(A_, t.id('cx'), '47988887777', 'dois', 'lembrete');
  select id into v from pegar_lote_envio(10);
  perform t.ok(v is not null and (select count(*) = 1 from fila_envio where status = 'enviando'), 'um por conexão');
  perform t.ok((select proximo_envio_em between now() + interval '20 s' and now() + interval '90 s' from conexoes_whatsapp where id = t.id('cx')), 'intervalo');
  perform t.ok((select count(*) = 0 from pegar_lote_envio(10)), 'chamada seguida não traz nada');
  perform marcar_enviado(v, 'WA1'); perform marcar_enviado(v, 'WA1');
  perform t.ok((select count(*) = 1 from mensagens where wa_id = 'WA1' and autor = 'ia'), 'gravou uma vez');
  perform t.ok(marcar_falha(v, 'x') = 'enviado', 'falha depois de enviado não muda');
  perform t.erro($q$ select marcar_enviado(t.id('nada')) $q$, 'não encontrado');
  select id into v from fila_envio where status = 'pendente';
  perform t.erro(format('select marcar_enviado(%L)', v), 'não foi retirado');
  for i in 1..3 loop
    update conexoes_whatsapp set proximo_envio_em = null;
    update fila_envio set agendar_para = now() where id = v;
    perform t.ok((select count(*) = 1 from pegar_lote_envio(10) p where p.id = v and p.tentativas = i), 'tentativa');
    perform marcar_falha(v, 'sem rede');
    perform marcar_falha(v, 'sem rede');
  end loop;
  perform t.ok((select status = 'falhou' and tentativas = 3 from fila_envio where id = v), 'desiste na terceira');
  perform t.ok((select count(*) = 1 from logs_erro where funcao = 'fila_envio'), 'log');
  -- travado volta
  update fila_envio set status = 'enviando', tentativas = 1, agendar_para = now(), travado_em = now() - interval '6 minutes' where id = v;
  update conexoes_whatsapp set proximo_envio_em = null;
  perform t.ok((select count(*) = 1 from pegar_lote_envio(10) p where p.id = v and p.tentativas = 2), 'retoma travado');
  -- quem saiu depois de entrar na fila não recebe
  update fila_envio set status = 'pendente' where id = v;
  update clientes set aceita_mensagens = false where id = t.id('pedro');
  update conexoes_whatsapp set proximo_envio_em = null;
  perform t.ok((select count(*) = 0 from pegar_lote_envio(10)), 'quem saiu não recebe');
  perform t.ok((select status = 'cancelado' from fila_envio where id = v), 'cancela ao pegar');
  update clientes set aceita_mensagens = true where id = t.id('pedro');

  -- webhook
  perform t.ok(registrar_evento_webhook(A_, 'evolution', 'e1', '{}'), 'novo');
  perform t.ok(not registrar_evento_webhook(A_, 'evolution', 'e1', '{}'), 'repetido');
  perform t.ok(registrar_evento_webhook(A_, 'ticto', 'e1'), 'outra origem');
  perform t.erro($q$ select registrar_evento_webhook(t.id('A'), 'evolution', '') $q$, 'Informe');

  -- conversa
  r := registrar_mensagem(A_, t.id('cx'), '4792201622', 'entrada', 'cliente', p_texto => 'oi', p_wa_id => 'M1');
  perform t.ok((r->>'ia_pode_responder')::boolean and r->>'cliente_id' = t.id('joao')::text, 'entrada');
  r2 := registrar_mensagem(A_, t.id('cx'), '4792201622', 'entrada', 'cliente', p_texto => 'oi', p_wa_id => 'M1');
  perform t.ok((r2->>'duplicada')::boolean and not (r2->>'ia_pode_responder')::boolean and r2->>'mensagem_id' = r->>'mensagem_id', 'repetida');
  perform registrar_mensagem(A_, t.id('cx'), '4792201622', 'saida', 'humano', p_texto => 'fala', p_wa_id => 'M2');
  perform t.ok((select ia_pausada_ate = now() + interval '30 minutes' from conversas where conexao_id = t.id('cx') and telefone = '5547992201622'), 'pausa');
  r := registrar_mensagem(A_, t.id('cx'), '4792201622', 'entrada', 'cliente', p_texto => 'e?', p_wa_id => 'M3');
  perform t.ok(not (r->>'ia_pode_responder')::boolean, 'pausada');
  -- eco da própria Fran chegou como humano e depois é corrigido
  perform registrar_mensagem(A_, t.id('cx'), '47911115555', 'saida', 'humano', p_texto => 'resposta', p_wa_id => 'M4');
  perform registrar_mensagem(A_, t.id('cx'), '47911115555', 'saida', 'ia', p_texto => 'resposta', p_wa_id => 'M4');
  perform t.ok((select ia_pausada_ate is null from conversas where telefone = '5547911115555'), 'eco não pausa');
  perform t.erro($q$ select registrar_mensagem(t.id('A'), t.id('cx'), '47911115555', 'entrada', 'ia') $q$, 'inválidos');
  perform t.erro($q$ select registrar_mensagem(t.id('A'), t.id('cxB'), '47911115555', 'entrada', 'cliente') $q$, 'não encontrada');
  perform registrar_mensagem(A_, t.id('cx'), '47988887777', 'entrada', 'cliente', p_texto => 'Não quero receber.', p_wa_id => 'M5');
  perform t.ok((select not aceita_mensagens from clientes where id = t.id('pedro')), 'sair');
  update clientes set aceita_mensagens = true where id = t.id('pedro');

  perform registrar_uso_ia(A_, 'conversa', 100, 50, 0.001234);
  perform registrar_uso_ia(A_, 'conversa', 100, 50, 0.001234);
  perform t.ok((select tokens_entrada = 200 and custo = 0.002468 from ia_uso), 'uso somado');
  perform t.erro($q$ select registrar_uso_ia(t.id('A'), 'x', -1, 0, 0) $q$, 'inválido');
end $$;

-- ===== lembretes =====
do $$
declare A_ uuid := t.id('A'); a uuid; n int; ini timestamptz := t.em('10:00');
begin
  delete from fila_envio;
  a := srv_criar_agendamento(A_, t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), ini);
  perform t.ok(enfileirar_lembretes(ini - interval '30 hours') = 0, 'cedo demais');
  perform t.ok(enfileirar_lembretes(ini - interval '23 hours') = 1, 'um dia antes');
  perform t.ok((select motivo = 'confirmacao' and texto like '%Posso confirmar%' from fila_envio), 'marcado há mais de 3 dias: pergunta');
  perform t.ok(enfileirar_lembretes(ini - interval '23 hours') = 0, 'não repete');
  perform t.ok(enfileirar_lembretes(ini - interval '1 hour') = 1 and enfileirar_lembretes(ini - interval '1 hour') = 0, '2 horas, uma vez');
  perform srv_cancelar_agendamento(A_, t.id('joao'), a);
  perform t.ok((select count(*) = 2 and bool_and(status = 'cancelado') from fila_envio), 'cancelou os avisos');
  -- marcado em cima da hora: só o de 2 horas
  delete from fila_envio;
  a := srv_criar_agendamento(A_, t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('11:00'));
  update agendamentos set marcado_em = inicio - interval '10 hours' where id = a;
  perform t.ok(enfileirar_lembretes(t.em('11:00') - interval '8 hours') = 0, 'sem o de 24 h');
  perform t.ok(enfileirar_lembretes(t.em('11:00') - interval '90 minutes') = 1, 'só o de 2 h');
  -- marcado pelo painel: confirmação na hora
  perform set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
  perform criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('16:00'));
  perform t.ok(enfileirar_lembretes() = 1 and enfileirar_lembretes() = 0, 'confirmação na hora, uma vez');
  insert into config (barbearia_id, chave, valor) values (A_, 'confirmacao_na_hora', 'false');
  perform criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('17:00'));
  perform t.ok(enfileirar_lembretes() = 0, 'desligada');
end $$;

-- ===== quem lê o quê =====
update conversas set classificacao = 'pessoal' where telefone = '5547911115555';
select registrar_mensagem(t.id('A'), t.id('cx1'), '47911116666', 'entrada', 'cliente', p_texto => 'mãe') is not null;
update conversas set contato_pessoal = true where telefone = '5547911116666';
insert into calendario_conexoes (barbearia_id, barbeiro_id, conta, token_acesso_cifrado) values (t.id('A'), t.id('b1'), 'x@y', 'cifrado');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.ok(not exists (select 1 from conversas where telefone = '5547911116666'), 'dono não lê pessoal do barbeiro');
select t.ok(exists (select 1 from conversas where telefone = '5547911115555'), 'pessoal no número da barbearia: dono lê');
select t.erro($$ select token_acesso_cifrado from calendario_conexoes $$, 'permission denied');
select t.erro($$ select corpo from eventos_webhook $$, 'permission denied');
select t.erro($$ insert into fila_envio (barbearia_id, conexao_id, telefone, texto, motivo, proativa) values (t.id('A'), t.id('cx'), 'x', 'x', 'retorno', true) $$, 'permission denied');
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.ok(not exists (select 1 from conversas where telefone in ('5547911115555','5547911116666'))
  and exists (select 1 from conversas where telefone = '5547992201622'), 'recepção sem pessoais');
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.ok((select count(*) = 1 and bool_and(telefone = '5547911116666') from conversas), 'barbeiro: só o próprio número');
select t.ok((select count(*) = 1 from mensagens), 'e as mensagens dele');
select t.ok((select count(*) = 1 from calendario_conexoes), 'próprio calendário');
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.ok((select count(*) = 0 from conversas) and (select count(*) = 0 from mensagens)
  and (select count(*) = 0 from calendario_conexoes), 'outro barbeiro não lê');
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from conversas) and (select count(*) = 0 from mensagens) and (select count(*) = 0 from fila_envio)
  and (select count(*) = 0 from ia_config) and (select count(*) = 0 from ia_uso) and (select count(id) = 0 from eventos_webhook)
  and (select count(id) = 0 from calendario_conexoes) and (select count(*) = 1 from conexoes_whatsapp), 'barbearia B não lê a A');
update conexoes_whatsapp set modo_ia = 'tudo' where id = t.id('cx');
reset role;
select t.ok((select modo_ia = 'so_barbearia' from conexoes_whatsapp where id = t.id('cx')), 'B não altera');
