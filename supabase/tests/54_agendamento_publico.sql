-- 0054: link público. Só o servidor chama; guarda hash; limites.
select t.ok((select count(*) = 0 from pg_proc p where proname like 'srv_link%'
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
  'só service_role');
select t.ok(not has_table_privilege('authenticated', 'public.link_codigos', 'select')
  and not has_table_privilege('anon', 'public.link_tentativas', 'select'), 'tabelas fechadas');
do $$
declare i int; r boolean;
begin
  for i in 1..30 loop r := srv_link_tentar(t.id('A'), 'codigo', 'ip1'); perform t.ok(r, 'dentro do limite'); end loop;
  perform t.ok(not srv_link_tentar(t.id('A'), 'codigo', 'ip1'), 'estourou por IP');
  perform t.ok(srv_link_tentar(t.id('A'), 'codigo', 'ip2'), 'outro IP passa');
  for i in 1..6 loop perform srv_link_tentar(t.id('A'), 'agendar', 'ip' || i, 'tel1'); end loop;
  perform t.ok(not srv_link_tentar(t.id('A'), 'agendar', 'ip9', 'tel1'), 'estourou por telefone');
  perform t.ok(srv_link_consultar(t.id('A'), repeat('0', 64)) is null and srv_link_cancelar(t.id('A'), repeat('0', 64)) is null,
    'código errado não devolve nada');
end $$;
