-- 0055: resposta da equipe fora do silêncio e rotinas agendadas

create or replace function public.pegar_lote_envio(p_limite int default 10)
returns table (id uuid, barbearia_id uuid, conexao_id uuid, instancia text, telefone text, texto text,
               motivo text, tentativas int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare c record; f public.fila_envio; v_quando timestamptz; v_n int := 0;
begin
  -- travado há mais de 5 minutos: o trabalhador morreu no meio
  update public.fila_envio q set status = case when q.tentativas >= 3 then 'falhou' else 'pendente' end,
    travado_em = null, erro = 'envio travado'
  where q.id in (select s.id from public.fila_envio s where s.status = 'enviando'
                 and s.travado_em < now() - interval '5 minutes' for update skip locked);
  update public.fila_envio q set status = 'cancelado', erro = 'fora do prazo'
  where q.id in (select s.id from public.fila_envio s where s.status = 'pendente'
                 and s.expira_em <= now() for update skip locked);

  for c in
    select x.id, x.instancia from public.conexoes_whatsapp x
    where x.status = 'conectada' and (x.proximo_envio_em is null or x.proximo_envio_em <= now())
      and exists (select 1 from public.fila_envio q where q.conexao_id = x.id
                  and q.status = 'pendente' and q.agendar_para <= now())
    order by x.proximo_envio_em nulls first, x.id
    for no key update of x skip locked
  loop
    exit when v_n >= greatest(coalesce(p_limite, 10), 0);
    loop
      select * into f from public.fila_envio q
      where q.conexao_id = c.id and q.status = 'pendente' and q.agendar_para <= now()
      order by case q.motivo when 'resposta' then -1 when 'tapa_furo' then 0 when 'confirmacao' then 1 when 'lembrete' then 2 else 3 end,
               q.agendar_para, q.criado_em
      limit 1 for update skip locked;
      exit when f.id is null;
      if public.contato_bloqueado(f.barbearia_id, f.telefone) is not null then
        update public.fila_envio q set status = 'cancelado', erro = 'contato não recebe mensagens' where q.id = f.id;
        continue;
      end if;
      -- resposta da equipe a quem escreveu sai a qualquer hora
      v_quando := case when f.motivo = 'resposta' then now() else public.fora_do_silencio(f.barbearia_id, now()) end;
      if v_quando > now() then
        update public.fila_envio q set agendar_para = v_quando where q.id = f.id;
        continue;
      end if;
      update public.fila_envio q set status = 'enviando', travado_em = now(), tentativas = q.tentativas + 1
      where q.id = f.id;
      update public.conexoes_whatsapp x set proximo_envio_em = now() + make_interval(secs => 20 + random() * 70)
      where x.id = c.id;
      id := f.id; barbearia_id := f.barbearia_id; conexao_id := c.id; instancia := c.instancia;
      telefone := f.telefone; texto := f.texto; motivo := f.motivo; tentativas := f.tentativas + 1;
      v_n := v_n + 1;
      return next;
      exit;
    end loop;
  end loop;
end $$;

-- ===== rotinas =====
-- sem os segredos no Vault (rotina_segredo e funcoes_url) não chama nada
do $do$
begin
  begin
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
  exception when others then
    raise notice 'pg_cron/pg_net indisponível (ambiente de teste)';
    return;
  end;
  execute $f$
    create or replace function public.chamar_rotina(p_tarefa text)
    returns bigint language plpgsql security definer set search_path = public as $$
    declare v_url text; v_seg text;
    begin
      select decrypted_secret into v_url from vault.decrypted_secrets where name = 'funcoes_url';
      select decrypted_secret into v_seg from vault.decrypted_secrets where name = 'rotina_segredo';
      if coalesce(v_url, '') = '' or coalesce(v_seg, '') = '' then return null; end if;
      return net.http_post(url := v_url || '/rotina',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-rotina-segredo', v_seg),
        body := jsonb_build_object('tarefa', p_tarefa), timeout_milliseconds := 60000);
    end $$
  $f$;
  revoke all on function public.chamar_rotina(text) from public, anon, authenticated;
  perform cron.schedule('fran_enviar_fila', '* * * * *', $c$select public.chamar_rotina('enviar_fila')$c$);
  perform cron.schedule('fran_tapa_furo', '* * * * *', $c$select public.chamar_rotina('tapa_furo')$c$);
  perform cron.schedule('fran_indefinidos', '* * * * *', $c$select public.chamar_rotina('indefinidos')$c$);
  perform cron.schedule('fran_lembretes', '*/5 * * * *', $c$select public.chamar_rotina('lembretes')$c$);
  perform cron.schedule('fran_pos_corte', '*/10 * * * *', $c$select public.chamar_rotina('pos_corte')$c$);
  perform cron.schedule('fran_retornos', '*/15 * * * *', $c$select public.chamar_rotina('retornos')$c$);
  perform cron.schedule('fran_ciclos', '0 6 * * *', $c$select public.chamar_rotina('ciclos')$c$);
  perform cron.schedule('fran_sinais_vencidos', '*/10 * * * *', $c$select public.liberar_sinais_vencidos()$c$);
  perform cron.schedule('fran_despesas', '10 6 * * *', $c$select public.gerar_despesas_recorrentes()$c$);
  -- o histórico do cron não pode crescer sem fim
  perform cron.schedule('fran_limpa_cron', '20 6 * * *', $c$delete from cron.job_run_details where end_time < now() - interval '3 days'$c$);
end $do$;
