-- 0070: segredos internos criados pelo próprio banco e guardados no Vault. Ninguém os vê nem copia.
-- As chaves de fora (Evolution e IA) continuam nos segredos das funções.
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
      from vault.decrypted_secrets where name in ('rotina_segredo', 'webhook_segredo', 'evolution_url')
    $$
  $f$;
  revoke all on function public.srv_segredos() from public, anon, authenticated;
  grant execute on function public.srv_segredos() to service_role;

  if not exists (select 1 from vault.secrets where name = 'rotina_segredo') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'rotina_segredo');
  end if;
  if not exists (select 1 from vault.secrets where name = 'webhook_segredo') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'webhook_segredo');
  end if;
  if not exists (select 1 from vault.secrets where name = 'funcoes_url') then
    perform vault.create_secret('https://nxsebombusstlnohqaoc.supabase.co/functions/v1', 'funcoes_url');
  end if;
  if not exists (select 1 from vault.secrets where name = 'evolution_url') then
    perform vault.create_secret('https://wa-187-77-228-73.sslip.io', 'evolution_url');
  end if;
end $do$;
