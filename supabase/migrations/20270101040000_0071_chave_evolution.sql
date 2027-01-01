-- 0071: a chave da Evolution da Fran chega do próprio servidor (função evolution-chave) e fica no Vault.
do $do$
begin
  if not exists (select 1 from pg_extension where extname = 'supabase_vault') then
    raise notice 'Vault indisponível (ambiente de teste)';
    return;
  end if;
  execute $f$
    create or replace function public.srv_segredos()
    returns jsonb language sql stable security definer set search_path = '' as $$
      select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb)
      from vault.decrypted_secrets where name in ('rotina_segredo', 'webhook_segredo', 'evolution_url', 'evolution_chave')
    $$
  $f$;
  execute $f$
    create or replace function public.srv_guardar_chave_evolution(p_chave text)
    returns void language plpgsql security definer set search_path = '' as $$
    declare v_id uuid;
    begin
      if length(coalesce(p_chave, '')) not between 16 and 200 then
        raise exception 'Chave inválida' using errcode = 'P0001';
      end if;
      select id into v_id from vault.secrets where name = 'evolution_chave';
      if v_id is null then perform vault.create_secret(p_chave, 'evolution_chave');
      else perform vault.update_secret(v_id, p_chave); end if;
    end $$
  $f$;
  revoke all on function public.srv_segredos() from public, anon, authenticated;
  revoke all on function public.srv_guardar_chave_evolution(text) from public, anon, authenticated;
  grant execute on function public.srv_segredos() to service_role;
  grant execute on function public.srv_guardar_chave_evolution(text) to service_role;
end $do$;
