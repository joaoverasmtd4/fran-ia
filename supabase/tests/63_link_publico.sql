-- 0063: código por WhatsApp, meus horários, TV e totem.
select t.ok((select count(*) = 0 from pg_proc p where proname in ('srv_link_exige_codigo','srv_otp_pedir','srv_otp_falhou',
  'srv_otp_enviado','srv_otp_confirmar','srv_sessao_telefone','srv_link_marcar','srv_link_consultar','srv_link_cancelar',
  'srv_meus_horarios','srv_meu_agendamento','srv_meu_livres','srv_meu_remarcar','srv_meu_cancelar','autenticar_totem',
  'srv_totem_dados','srv_tv_painel','totem_entrar_fila','totem_checkin')
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
  'só o servidor');
select t.ok(not has_function_privilege('anon', 'public.criar_aparelho(uuid,text,text,uuid)', 'execute'), 'anon não cria');
select t.ok(not has_table_privilege('anon', 'public.link_otp', 'select')
  and not has_column_privilege('authenticated', 'public.link_otp', 'codigo_hash', 'select')
  and not has_column_privilege('authenticated', 'public.link_sessoes', 'telefone', 'select'), 'tabelas fechadas');

-- sem WhatsApp conectado: não exige código, e pedir código é recusado
select t.ok(not srv_link_exige_codigo(t.id('A')), 'sem conexão');
select t.erro($q$ select srv_otp_pedir(t.id('A'), 'tel', 'ip', repeat('a', 64)) $q$, 'não está enviando');
insert into conexoes_whatsapp (id, barbearia_id, unidade_id, instancia, status)
values (t.id('cx'), t.id('A'), t.id('uA'), 'inst-a', 'conectada');
select t.ok(srv_link_exige_codigo(t.id('A')) and not srv_link_exige_codigo(t.id('B')), 'exige só onde há conexão');

do $$
declare r jsonb; i int;
  c constant text := repeat('a', 64); errado constant text := repeat('b', 64);
  s constant text := repeat('5', 64);
  dia date := t.dia(); ag jsonb;
begin
  r := srv_otp_pedir(t.id('A'), 'tel1', 'ip1', c);
  perform t.ok((r->>'enviar')::boolean and r->>'instancia' = 'inst-a', 'envia');
  r := srv_otp_pedir(t.id('A'), 'tel1', 'ip1', errado);
  perform t.ok(not (r->>'enviar')::boolean, 'toque duplo não reenvia');
  perform t.ok((select codigo_hash = c and expira_em between now() + interval '9 minutes' and now() + interval '10 minutes'
                from link_otp), 'só o resumo, 10 minutos');

  r := srv_otp_confirmar(t.id('A'), '47992201622', 'tel1', errado, s);
  perform t.ok(r = '{"ok":false,"bloqueado":false}', 'código errado');
  r := srv_otp_confirmar(t.id('B'), '47992201622', 'tel1', c, s);
  perform t.ok(not (r->>'ok')::boolean, 'outra barbearia');
  r := srv_otp_confirmar(t.id('A'), '47992201622', 'tel1', c, s);
  perform t.ok((r->>'ok')::boolean, 'certo');
  r := srv_otp_confirmar(t.id('A'), '47992201622', 'tel1', c, s);
  perform t.ok((r->>'ok')::boolean and (select count(*) = 1 from link_sessoes), 'repetida com a mesma sessão');
  r := srv_otp_confirmar(t.id('A'), '47992201622', 'tel1', c, repeat('6', 64));
  perform t.ok(not (r->>'ok')::boolean, 'código já usado não abre outra sessão');
  perform t.ok(srv_sessao_telefone(t.id('A'), s) = '5547992201622' and srv_sessao_telefone(t.id('B'), s) is null
    and srv_sessao_telefone(t.id('A'), errado) is null, 'sessão só da barbearia');

  -- força bruta: 5 erros bloqueiam, até o código certo
  perform srv_otp_pedir(t.id('A'), 'tel2', 'ip2', c);
  for i in 1..4 loop
    r := srv_otp_confirmar(t.id('A'), '47988887777', 'tel2', errado, s);
    perform t.ok(not (r->>'bloqueado')::boolean, 'ainda não');
  end loop;
  r := srv_otp_confirmar(t.id('A'), '47988887777', 'tel2', errado, s);
  perform t.ok((r->>'bloqueado')::boolean, 'bloqueou no quinto');
  r := srv_otp_confirmar(t.id('A'), '47988887777', 'tel2', c, repeat('7', 64));
  perform t.ok(not (r->>'ok')::boolean and (r->>'bloqueado')::boolean, 'bloqueado nem com o certo');
  perform t.erro($q$ select srv_otp_pedir(t.id('A'), 'tel2', 'ip9', repeat('a', 64)) $q$, 'Muitas tentativas');
  -- teto do dia: 15 erros
  update link_otp set bloqueado_ate = null, erros_dia = 14, codigo_hash = c, expira_em = now() + interval '1 minute'
  where tel_hash = 'tel2';
  r := srv_otp_confirmar(t.id('A'), '47988887777', 'tel2', errado, s);
  perform t.ok((r->>'bloqueado')::boolean and (select bloqueado_ate > now() + interval '23 hours' from link_otp where tel_hash = 'tel2'),
    'bloqueio do dia');

  -- validade
  perform srv_otp_pedir(t.id('A'), 'tel3', 'ip3', c);
  update link_otp set expira_em = now() - interval '1 second' where tel_hash = 'tel3';
  r := srv_otp_confirmar(t.id('A'), '47911112222', 'tel3', c, repeat('8', 64));
  perform t.ok(not (r->>'ok')::boolean, 'vencido');

  -- limites de envio: por telefone e por rede
  for i in 2..3 loop
    update link_otp set enviado_em = now() - interval '2 minutes' where tel_hash = 'tel3';
    perform srv_otp_pedir(t.id('A'), 'tel3', 'ip3', c);
  end loop;
  update link_otp set enviado_em = now() - interval '2 minutes' where tel_hash = 'tel3';
  perform t.erro($q$ select srv_otp_pedir(t.id('A'), 'tel3', 'ipX', repeat('a', 64)) $q$, 'Muitas tentativas');
  for i in 1..10 loop perform srv_otp_pedir(t.id('A'), 'r' || i, 'ipR', c); end loop;
  perform t.erro($q$ select srv_otp_pedir(t.id('A'), 'r11', 'ipR', repeat('a', 64)) $q$, 'Muitas tentativas');

  -- marcar exige a sessão do mesmo telefone
  perform t.erro(format($q$ select srv_link_marcar(t.id('A'), t.id('uA'), array[t.id('corte')], t.id('b1'), %L,
    'João', '47992201622', repeat('c', 64)) $q$, t.em('10:00')), 'Confirme o seu telefone');
  perform t.erro(format($q$ select srv_link_marcar(t.id('A'), t.id('uA'), array[t.id('corte')], t.id('b1'), %L,
    'Outro', '47933334444', repeat('c', 64), repeat('5', 64)) $q$, t.em('10:00')), 'Confirme o seu telefone');
  perform srv_link_marcar(t.id('A'), t.id('uA'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 'João', '47992201622', repeat('c', 64), s);
  perform srv_link_marcar(t.id('A'), t.id('uA'), array[t.id('corte')], t.id('b1'), t.em('10:00'), 'João', '47992201622', repeat('c', 64));
  perform t.ok((select count(*) = 1 from agendamentos), 'marcar repetido não duplica');

  -- meus horários
  r := srv_meus_horarios(t.id('A'), s);
  ag := r->0;
  perform t.ok(jsonb_array_length(r) = 1 and (ag->>'pode_mudar')::boolean and ag->>'barbeiro' = 'Um', 'lista');
  perform t.ok(srv_meus_horarios(t.id('A'), errado) is null and srv_meus_horarios(t.id('B'), s) is null, 'sem sessão nada');
  perform t.ok(srv_meu_livres(t.id('A'), s, (ag->>'id')::uuid, dia) @> to_jsonb(array[t.em('11:00')]), 'livres');
  r := srv_meu_remarcar(t.id('A'), s, (ag->>'id')::uuid, t.em('11:00'));
  perform t.ok((r->0->>'inicio')::timestamptz = t.em('11:00'), 'remarcou');
  r := srv_meu_remarcar(t.id('A'), s, (ag->>'id')::uuid, t.em('11:00'));
  perform t.ok((r->0->>'inicio')::timestamptz = t.em('11:00'), 'remarcar repetido');
  perform t.erro(format($q$ select srv_meu_remarcar(t.id('A'), repeat('5', 64), %L, %L) $q$, ag->>'id', t.em('12:00')), 'não está livre');

  -- horário de outro cliente
  insert into link_sessoes (barbearia_id, token_hash, telefone, expira_em)
  values (t.id('A'), repeat('9', 64), '5547988887777', now() + interval '5 minutes');
  perform t.ok(srv_meus_horarios(t.id('A'), repeat('9', 64)) = '[]', 'outro telefone não vê');
  perform t.erro(format($q$ select srv_meu_cancelar(t.id('A'), repeat('9', 64), %L) $q$, ag->>'id'), 'não encontrado');
  perform t.erro(format($q$ select srv_meu_remarcar(t.id('A'), repeat('9', 64), %L, %L) $q$, ag->>'id', t.em('15:00')), 'não encontrado');

  -- antecedência mínima
  insert into config (barbearia_id, chave, valor) values (t.id('A'), 'agenda_antecedencia_min', '100000');
  perform t.ok(not (srv_meus_horarios(t.id('A'), s)->0->>'pode_mudar')::boolean
    and not (srv_link_consultar(t.id('A'), repeat('c', 64))->>'pode_cancelar')::boolean, 'em cima da hora');
  perform t.erro(format($q$ select srv_meu_cancelar(t.id('A'), repeat('5', 64), %L) $q$, ag->>'id'), 'não pode mais');
  perform t.erro(format($q$ select srv_meu_remarcar(t.id('A'), repeat('5', 64), %L, %L) $q$, ag->>'id', t.em('15:00')), 'não pode mais');
  perform t.erro($q$ select srv_link_cancelar(t.id('A'), repeat('c', 64)) $q$, 'em cima da hora');
  delete from config where chave = 'agenda_antecedencia_min';
  r := srv_meu_cancelar(t.id('A'), s, (ag->>'id')::uuid);
  perform t.ok(r = '[]', 'cancelou');
  r := srv_meu_cancelar(t.id('A'), s, (ag->>'id')::uuid);
  perform t.ok(r = '[]', 'cancelar repetido');
  update link_sessoes set expira_em = now() - interval '1 second';
  perform t.ok(srv_meus_horarios(t.id('A'), s) is null, 'sessão vencida');
end $$;

-- TV e totem
create temp table ap (tipo text, token text, id uuid);
grant all on ap to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
insert into ap select 'tv', r->>'token', (r->>'id')::uuid from (select criar_aparelho(t.id('uA'), 'TV', 'tv', t.id('tv1')) r) x;
insert into ap select 'totem', r->>'token', (r->>'id')::uuid from (select criar_aparelho(t.id('uA'), 'Tablet', 'totem') r) x;
select t.ok(criar_aparelho(t.id('uA'), 'TV', 'tv', t.id('tv1'))->>'token' is null, 'repetido não gera outro');
select t.erro($q$ select criar_aparelho(t.id('uA'), 'x', 'geladeira') $q$, 'inválido');
select t.erro($q$ select criar_aparelho(t.id('uB'), 'x', 'tv') $q$, 'acesso');
select t.ok((select count(*) = 2 from (select id, tipo from totens) x), 'dono vê os dois');
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from (select id, tipo from totens) x), 'outra barbearia não vê');
select t.erro($q$ select revogar_totem((select id from ap where tipo = 'tv')) $q$, 'acesso');
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.erro($q$ select criar_aparelho(t.id('uA'), 'x', 'tv') $q$, 'perfil');
reset role;
select fila_inserir(t.id('uA'), 'Carlos Souza', '47955556666', t.id('corte'), null, 'totem', null);
select t.ok(srv_tv_painel((select token from ap where tipo = 'tv'))->'fila'->0->>'nome' = 'Carlos', 'só primeiro nome');
select t.ok(position('Souza' in srv_tv_painel((select token from ap where tipo = 'tv'))::text) = 0
  and position('5547' in srv_tv_painel((select token from ap where tipo = 'tv'))::text) = 0, 'sem sobrenome nem telefone');
select t.ok(srv_tv_painel('errado') is null and srv_tv_painel((select token from ap where tipo = 'totem')) is null,
  'token errado ou de outro tipo na TV');
select t.ok(srv_totem_dados('errado') is null and srv_totem_dados((select token from ap where tipo = 'tv')) is null,
  'TV não abre o totem');
select t.erro($q$ select totem_entrar_fila((select token from ap where tipo = 'tv'), 'Xis', '47955550000', t.id('corte')) $q$, 'não autorizado');
select t.ok(srv_totem_dados((select token from ap where tipo = 'totem'))->>'barbearia' = 'Barbearia A', 'totem abre');
update totens set revogado_em = now();
select t.ok(srv_tv_painel((select token from ap where tipo = 'tv')) is null
  and srv_totem_dados((select token from ap where tipo = 'totem')) is null, 'revogado');
