-- 0006: criar barbearia + primeiro dono, convites de equipe (tarefa 1.16) e proteção do último dono

-- ===== criar barbearia =====
-- p_id opcional: a tela gera o id e o toque repetido não duplica a barbearia
create or replace function public.criar_barbearia(
  p_nome text, p_cidade text default null, p_uf text default null, p_bairro text default null,
  p_dono_atende boolean default true, p_nome_dono text default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_nome text := btrim(coalesce(p_nome, ''));
  v_uf text := nullif(upper(btrim(coalesce(p_uf, ''))), '');
  v_base text; v_slug text; v_n int := 1; v_id uuid; v_barbeiro uuid;
begin
  if v_user is null then raise exception 'Entre na sua conta primeiro'; end if;
  -- uma criação por usuário de cada vez: vale para a repetição e para o limite
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 2));

  if p_id is not null and exists (select 1 from public.barbearias where id = p_id) then
    if public.papel_atual(p_id) = 'dono' then return p_id; end if;
    raise exception 'Não foi possível criar a barbearia. Tente de novo';
  end if;

  if length(v_nome) < 2 then raise exception 'Informe o nome da barbearia (pelo menos 2 letras)'; end if;
  if length(v_nome) > 80 then raise exception 'Nome da barbearia muito longo (máximo de 80 letras)'; end if;
  if v_uf is not null and v_uf !~ '^[A-Z]{2}$' then raise exception 'UF inválida: use 2 letras'; end if;

  if p_id is null then
    select b.id into v_id from public.barbearias b
    join public.membros m on m.barbearia_id = b.id and m.user_id = v_user and m.papel = 'dono'
    where lower(b.nome) = lower(v_nome) and b.criado_em > now() - interval '10 minutes'
    order by b.criado_em desc limit 1;
    if v_id is not null then return v_id; end if;
  end if;

  if (select count(*) from public.membros where user_id = v_user and papel = 'dono') >= 3 then
    raise exception 'Limite de 3 barbearias por conta atingido';
  end if;

  v_base := btrim(left(btrim(regexp_replace(public.texto_busca(v_nome), '[^a-z0-9]+', '-', 'g'), '-'), 50), '-');
  if v_base = '' then v_base := 'barbearia'; end if;
  v_slug := v_base;
  loop
    insert into public.barbearias (id, nome, slug, cidade, uf, bairro, status, teste_ate)
    values (coalesce(p_id, gen_random_uuid()), v_nome, v_slug, nullif(btrim(coalesce(p_cidade, '')), ''),
            v_uf, nullif(btrim(coalesce(p_bairro, '')), ''), 'teste', now() + interval '7 days')
    on conflict (slug) do nothing
    returning id into v_id;
    exit when v_id is not null;
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.unidades (barbearia_id, nome) values (v_id, 'Matriz');
  if coalesce(p_dono_atende, true) then
    insert into public.barbeiros (barbearia_id, nome)
    values (v_id, coalesce(nullif(btrim(coalesce(p_nome_dono, '')), ''), v_nome))
    returning id into v_barbeiro;
  end if;
  insert into public.membros (barbearia_id, user_id, papel, barbeiro_id)
  values (v_id, v_user, 'dono', v_barbeiro);
  return v_id;
end $$;

-- ===== convites =====
create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  papel text not null check (papel in ('gerente','barbeiro','recepcao')),
  barbeiro_id uuid,
  token_hash text not null unique,
  criado_por uuid not null,
  expira_em timestamptz not null default now() + interval '7 days',
  usado_em timestamptz,
  usado_por uuid,
  revogado_em timestamptz,
  criado_em timestamptz not null default now(),
  check (papel <> 'barbeiro' or barbeiro_id is not null),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id) on delete cascade
);
create index if not exists convites_barbearia_idx on public.convites (barbearia_id, criado_em);

alter table public.convites enable row level security;
revoke all on public.convites from public, anon, authenticated;
grant all on public.convites to service_role;
-- sem token_hash; escrita só pelas funções
grant select (id, barbearia_id, papel, barbeiro_id, criado_por, expira_em, usado_em, usado_por,
              revogado_em, criado_em)
  on public.convites to authenticated;
drop policy if exists ler on public.convites;
create policy ler on public.convites for select to authenticated using (public.eh_gestor(barbearia_id));

create or replace function public.hash_convite(p_token text)
returns text language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

-- aberto, dentro do prazo, barbeiro ativo e quem criou ainda pode convidar
create or replace function public.convite_valido(c public.convites)
returns boolean language sql stable security definer set search_path = public as $$
  select c.id is not null and c.usado_em is null and c.revogado_em is null and c.expira_em > now()
    and (c.barbeiro_id is null or exists (select 1 from public.barbeiros b
                                          where b.id = c.barbeiro_id and b.ativo))
    and exists (select 1 from public.membros m
                where m.barbearia_id = c.barbearia_id and m.user_id = c.criado_por
                  and (m.papel = 'dono' or (m.papel = 'gerente' and c.papel <> 'gerente')));
$$;

-- devolve o token puro uma única vez; o banco guarda só o hash
create or replace function public.criar_convite(
  p_barbearia uuid, p_papel text, p_barbeiro uuid default null, p_dias int default 7)
returns text language plpgsql security definer set search_path = public as $$
declare v_papel text; v_token text; v_dias int := coalesce(p_dias, 7);
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  v_papel := public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_papel is null or p_papel not in ('gerente','barbeiro','recepcao') then
    raise exception 'Papel inválido para convite';
  end if;
  if v_papel = 'gerente' and p_papel = 'gerente' then
    raise exception 'Só o dono pode convidar um gerente';
  end if;
  if p_papel = 'barbeiro' and p_barbeiro is null then raise exception 'Escolha o barbeiro'; end if;
  if v_dias < 1 or v_dias > 30 then raise exception 'O convite pode valer de 1 a 30 dias'; end if;
  if p_barbeiro is not null then
    if not exists (select 1 from public.barbeiros
                   where id = p_barbeiro and barbearia_id = p_barbearia and ativo) then
      raise exception 'Barbeiro não encontrado ou inativo';
    end if;
    if exists (select 1 from public.membros where barbearia_id = p_barbearia and barbeiro_id = p_barbeiro) then
      raise exception 'Este barbeiro já tem um acesso';
    end if;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.convites (barbearia_id, papel, barbeiro_id, token_hash, criado_por, expira_em)
  values (p_barbearia, p_papel, p_barbeiro, public.hash_convite(v_token), auth.uid(),
          now() + make_interval(days => v_dias));
  return v_token;
end $$;

-- aberta a quem não tem login (tela do link): inválido nunca diz o motivo
create or replace function public.ver_convite(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.convites;
begin
  select * into c from public.convites where token_hash = public.hash_convite(p_token);
  if not public.convite_valido(c) then return jsonb_build_object('valido', false); end if;
  return jsonb_build_object('valido', true, 'papel', c.papel,
    'barbearia', (select nome from public.barbearias where id = c.barbearia_id));
end $$;

create or replace function public.aceitar_convite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); c public.convites;
begin
  if v_user is null then raise exception 'Entre na sua conta primeiro'; end if;
  select * into c from public.convites where token_hash = public.hash_convite(p_token) for update;
  -- repetida por quem já aceitou (e continua na equipe)
  if c.usado_por = v_user and public.eh_membro(c.barbearia_id) then return c.barbearia_id; end if;
  if not public.convite_valido(c) then raise exception 'Convite inválido ou vencido'; end if;
  if public.eh_membro(c.barbearia_id) then raise exception 'Você já faz parte desta barbearia'; end if;
  if c.barbeiro_id is not null then
    -- dois convites do mesmo barbeiro aceitos ao mesmo tempo
    perform 1 from public.barbeiros where id = c.barbeiro_id for no key update;
    if exists (select 1 from public.membros
               where barbearia_id = c.barbearia_id and barbeiro_id = c.barbeiro_id) then
      raise exception 'Convite inválido ou vencido';
    end if;
  end if;
  begin
    insert into public.membros (barbearia_id, user_id, papel, barbeiro_id)
    values (c.barbearia_id, v_user, c.papel, c.barbeiro_id);
  exception when unique_violation then
    raise exception 'Você já faz parte desta barbearia';
  end;
  update public.convites set usado_em = now(), usado_por = v_user where id = c.id;
  return c.barbearia_id;
end $$;

-- repetida não faz nada
create or replace function public.revogar_convite(p_convite uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.convites;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  select * into c from public.convites where id = p_convite;
  if c.id is null then raise exception 'Convite não encontrado'; end if;
  perform public.exigir_papel(c.barbearia_id, array['dono','gerente']);
  select * into c from public.convites where id = p_convite for update;
  if c.usado_em is not null then raise exception 'Este convite já foi usado'; end if;
  update public.convites set revogado_em = coalesce(revogado_em, now()) where id = c.id;
end $$;

-- ===== último dono =====
create or replace function public.proteger_ultimo_dono()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.papel = 'dono'
     and (tg_op = 'DELETE' or new.papel <> 'dono' or new.barbearia_id <> old.barbearia_id) then
    -- a trava na barbearia impede dois donos de saírem ao mesmo tempo
    perform 1 from public.barbearias where id = old.barbearia_id for no key update;
    -- sem a barbearia, é a exclusão em cascata dela: deixa passar
    if found and not exists (select 1 from public.membros
         where barbearia_id = old.barbearia_id and papel = 'dono' and id <> old.id) then
      raise exception 'A barbearia precisa de pelo menos um dono';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists ultimo_dono on public.membros;
create trigger ultimo_dono before update or delete on public.membros
  for each row execute function public.proteger_ultimo_dono();

-- ===== o que a tela usa depois do login =====
create or replace function public.minhas_barbearias()
returns table (barbearia_id uuid, nome text, papel text, barbeiro_id uuid, status text, teste_ate timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, b.nome, m.papel, m.barbeiro_id, b.status, b.teste_ate
  from public.membros m join public.barbearias b on b.id = m.barbearia_id
  where m.user_id = auth.uid()
  order by b.nome, b.id;
$$;

-- ===== permissões de execução =====
revoke all on function
  public.hash_convite(text), public.convite_valido(public.convites), public.proteger_ultimo_dono()
  from public, anon, authenticated;

revoke all on function
  public.criar_barbearia(text, text, text, text, boolean, text, uuid),
  public.criar_convite(uuid, text, uuid, int), public.ver_convite(text),
  public.aceitar_convite(text), public.revogar_convite(uuid), public.minhas_barbearias()
  from public, anon;
grant execute on function
  public.criar_barbearia(text, text, text, text, boolean, text, uuid),
  public.criar_convite(uuid, text, uuid, int), public.ver_convite(text),
  public.aceitar_convite(text), public.revogar_convite(uuid), public.minhas_barbearias()
  to authenticated, service_role;
grant execute on function public.ver_convite(text) to anon;

-- ===== equipe só entra por criar_barbearia ou por convite =====
-- A 0001 deixava dono/gerente gravar direto em membros (qualquer user_id, sem aceite da pessoa).
-- Agora: sem insert nem update direto; remover continua direto, com regra por papel.
revoke insert, update on public.membros from authenticated;
drop policy if exists escrever on public.membros;
drop policy if exists remover on public.membros;
create policy remover on public.membros for delete to authenticated
  using (public.papel_atual(barbearia_id) = 'dono'
         or (public.papel_atual(barbearia_id) = 'gerente' and papel in ('barbeiro','recepcao')));

-- mudar o papel de alguém: só o dono (o gatilho ultimo_dono segura o último dono)
create or replace function public.alterar_papel_membro(p_membro uuid, p_papel text, p_barbeiro uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare m public.membros; v_barbeiro uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  select * into m from public.membros where id = p_membro;
  if m.id is null then raise exception 'Pessoa não encontrada na equipe'; end if;
  perform public.exigir_papel(m.barbearia_id, array['dono']);
  select * into m from public.membros where id = p_membro for update;
  if p_papel is null or p_papel not in ('dono','gerente','barbeiro','recepcao') then
    raise exception 'Papel inválido';
  end if;
  v_barbeiro := coalesce(p_barbeiro, m.barbeiro_id);
  if p_papel = 'barbeiro' and v_barbeiro is null then raise exception 'Escolha o barbeiro'; end if;
  if p_barbeiro is not null then
    if not exists (select 1 from public.barbeiros
                   where id = p_barbeiro and barbearia_id = m.barbearia_id and ativo) then
      raise exception 'Barbeiro não encontrado ou inativo';
    end if;
    if exists (select 1 from public.membros
               where barbearia_id = m.barbearia_id and barbeiro_id = p_barbeiro and id <> m.id) then
      raise exception 'Este barbeiro já tem um acesso';
    end if;
  end if;
  update public.membros set papel = p_papel, barbeiro_id = v_barbeiro where id = m.id;
end $$;
revoke all on function public.alterar_papel_membro(uuid, text, uuid) from public, anon;
grant execute on function public.alterar_papel_membro(uuid, text, uuid) to authenticated, service_role;
