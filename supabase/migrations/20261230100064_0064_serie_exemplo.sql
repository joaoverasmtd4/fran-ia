-- 0064: horário que se repete (série) e barbearia de exemplo. Só acréscimo.

-- =====================================================================
-- 1. Repetir horário
-- =====================================================================
create table if not exists public.agendamento_series (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  a_cada_semanas int not null check (a_cada_semanas between 1 and 12),
  vezes int not null check (vezes between 2 and 24),
  resultado jsonb,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id)
);

alter table public.agendamentos add column if not exists serie_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'agendamentos_serie_fk') then
    alter table public.agendamentos add constraint agendamentos_serie_fk
      foreign key (barbearia_id, serie_id) references public.agendamento_series (barbearia_id, id);
  end if;
end $$;
create index if not exists agendamentos_serie_idx on public.agendamentos (serie_id, inicio) where serie_id is not null;

alter table public.agendamento_series enable row level security;
revoke all on public.agendamento_series from public, anon, authenticated;
grant all on public.agendamento_series to service_role;
grant select on public.agendamento_series to authenticated;
drop policy if exists ler on public.agendamento_series;
create policy ler on public.agendamento_series for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or (public.eh_membro(barbearia_id) and criado_por = auth.uid()));

-- p_id vem da tela: repetir a chamada devolve o mesmo resultado sem marcar de novo.
-- Cada data passa por criar_agendamento; a que não couber entra em "falhas" e não derruba as outras.
create or replace function public.criar_serie_agendamentos(
  p_id uuid, p_unidade uuid, p_cliente uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_semanas int, p_vezes int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_barbearia uuid; v_fuso text; v_papel text; s public.agendamento_series;
  v_local timestamp; v_quando timestamptz; v_ag uuid;
  v_criados jsonb := '[]'; v_falhas jsonb := '[]'; v_res jsonb;
begin
  if p_id is null then raise exception 'Pedido sem identificação'; end if;
  select u.barbearia_id, b.fuso into v_barbearia, v_fuso
  from public.unidades u join public.barbearias b on b.id = u.barbearia_id where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  if p_semanas is null or p_semanas not between 1 and 12 then
    raise exception 'Repita a cada 1 a 12 semanas';
  end if;
  if p_vezes is null or p_vezes not between 2 and 24 then
    raise exception 'A repetição vai de 2 a 24 vezes';
  end if;
  if p_inicio is null then raise exception 'Informe o horário'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 64));
  select * into s from public.agendamento_series where id = p_id;
  if s.id is not null then
    if s.barbearia_id <> v_barbearia or (v_papel = 'barbeiro' and s.criado_por is distinct from auth.uid()) then
      raise exception 'Pedido inválido';
    end if;
    return s.resultado;
  end if;

  insert into public.agendamento_series (id, barbearia_id, unidade_id, a_cada_semanas, vezes, criado_por)
  values (p_id, v_barbearia, p_unidade, p_semanas, p_vezes, auth.uid());

  -- mesma hora do relógio em todas as datas, mesmo se o fuso mudar
  v_local := p_inicio at time zone v_fuso;
  for i in 0 .. p_vezes - 1 loop
    v_quando := (v_local + make_interval(days => i * p_semanas * 7)) at time zone v_fuso;
    begin
      -- só a primeira é 'painel': assim o cliente não recebe uma confirmação por data
      v_ag := public.criar_agendamento(p_unidade, p_cliente, p_servicos, p_barbeiro, v_quando,
        p_barbeiro is not null, case when i = 0 then 'painel' else 'recorrente' end);
      update public.agendamentos set serie_id = p_id where id = v_ag;
      -- retorno/pós-corte só conta o primeiro horário como dinheiro recuperado
      if i > 0 then
        delete from public.dinheiro_recuperado where agendamento_id = v_ag and barbearia_id = v_barbearia;
      end if;
      v_criados := v_criados || jsonb_build_object('id', v_ag, 'inicio', v_quando);
    exception when raise_exception or exclusion_violation then
      v_falhas := v_falhas || jsonb_build_object('inicio', v_quando, 'motivo', sqlerrm);
    end;
  end loop;

  if jsonb_array_length(v_criados) = 0 then
    raise exception 'Nenhuma data pôde ser marcada. %', v_falhas->0->>'motivo';
  end if;
  v_res := jsonb_build_object('serie_id', p_id, 'criados', v_criados, 'falhas', v_falhas);
  update public.agendamento_series set resultado = v_res where id = p_id;
  return v_res;
end $$;

-- cancela este e os próximos da mesma série. "Só este" continua sendo cancelar_agendamento.
create or replace function public.cancelar_serie(p_agendamento uuid, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_papel text; v_meu uuid; r record; v_n int := 0; v_mantidos int := 0;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  if a.id is null then raise exception 'Agendamento não encontrado'; end if;
  v_papel := public.exigir_papel(a.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  perform public.exigir_dono_do_registro(a.barbearia_id, v_papel, a.barbeiro_id);
  if a.serie_id is null then raise exception 'Este horário não se repete'; end if;
  perform pg_advisory_xact_lock(hashtextextended(a.serie_id::text, 64));
  if v_papel = 'barbeiro' then v_meu := public.meu_barbeiro_id(a.barbearia_id); end if;

  for r in select id, barbeiro_id, status from public.agendamentos
           where serie_id = a.serie_id and barbearia_id = a.barbearia_id and inicio >= a.inicio
             and status not in ('cancelado','faltou')
           order by inicio for update loop
    if r.status in ('agendado','confirmado') and (v_meu is null or r.barbeiro_id = v_meu) then
      perform public.cancelar_agendamento(r.id, p_motivo);
      v_n := v_n + 1;
    else
      v_mantidos := v_mantidos + 1;
    end if;
  end loop;
  return jsonb_build_object('cancelados', v_n, 'mantidos', v_mantidos);
end $$;

-- =====================================================================
-- 2. Barbearia de exemplo
-- =====================================================================
-- exemplo e exemplo_dono não têm grant de escrita: só a função marca uma barbearia como exemplo
alter table public.barbearias add column if not exists exemplo boolean not null default false;
alter table public.barbearias add column if not exists exemplo_dono uuid;
create unique index if not exists barbearias_um_exemplo on public.barbearias (exemplo_dono) where exemplo;

-- nunca envia WhatsApp: sem conexão não há fila, conversa nem instância na Evolution
create or replace function public.bloquear_envio_exemplo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.barbearias where id = new.barbearia_id and exemplo) then
    raise exception 'A barbearia de exemplo não conecta WhatsApp nem envia mensagens';
  end if;
  return new;
end $$;
drop trigger if exists exemplo_sem_envio on public.conexoes_whatsapp;
create trigger exemplo_sem_envio before insert or update on public.conexoes_whatsapp
  for each row execute function public.bloquear_envio_exemplo();
drop trigger if exists exemplo_sem_envio on public.fila_envio;
create trigger exemplo_sem_envio before insert on public.fila_envio
  for each row execute function public.bloquear_envio_exemplo();

-- Tudo fictício: nomes marcados como exemplo e nenhum telefone. Repetir devolve a mesma.
create or replace function public.criar_barbearia_exemplo()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_id uuid; v_unidade uuid; v_fuso text := 'America/Sao_Paulo';
  v_hoje date; v_dia date; v_inicio timestamptz; v_ag uuid; v_cmd uuid; v_total numeric(12,2);
  v_barbeiros uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_servicos uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_produtos uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_clientes uuid[] := '{}'; v_cli uuid; v_serv uuid; v_dur int; v_preco numeric(12,2);
  v_horas time[] := array['09:00','10:00','11:00','14:00','15:30','17:00']::time[];
  v_nomes text[] := array['Ana','Bruno','Caio','Davi','Enzo','Fábio','Gabriel','Heitor','Igor','Júlio','Lucas','Marcos'];
  d int; b int; h int; n int := 0; r record;
begin
  if v_user is null then raise exception 'Entre na sua conta primeiro'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 2));
  select id into v_id from public.barbearias where exemplo and exemplo_dono = v_user;
  if v_id is not null then
    if public.papel_atual(v_id) = 'dono' then return v_id; end if;
    raise exception 'Não foi possível abrir o exemplo';
  end if;

  v_id := gen_random_uuid();
  insert into public.barbearias (id, nome, slug, status, exemplo, exemplo_dono)
  values (v_id, 'Barbearia Exemplo (dados fictícios)', 'exemplo-' || replace(v_id::text, '-', ''),
          'exemplo', true, v_user);
  insert into public.unidades (barbearia_id, nome) values (v_id, 'Unidade de exemplo') returning id into v_unidade;
  insert into public.membros (barbearia_id, user_id, papel) values (v_id, v_user, 'dono');

  insert into public.barbeiros (id, barbearia_id, nome, cor, comissao_servico_pct, comissao_produto_pct, ordem_rodizio) values
    (v_barbeiros[1], v_id, 'Rafa (exemplo)', '#C9861A', 50, 10, 1),
    (v_barbeiros[2], v_id, 'Téo (exemplo)', '#14808C', 45, 10, 2),
    (v_barbeiros[3], v_id, 'Nando (exemplo)', '#7A4FB0', 40, 10, 3);
  insert into public.horarios_trabalho (barbearia_id, unidade_id, barbeiro_id, dia_semana, inicio, fim, pausa_inicio, pausa_fim)
  select v_id, v_unidade, x.id, s.d, '09:00', '19:00', '12:00', '13:00'
  from unnest(v_barbeiros) x(id) cross join generate_series(0, 6) s(d);
  insert into public.servicos (id, barbearia_id, nome, duracao_min, preco) values
    (v_servicos[1], v_id, 'Corte', 30, 45), (v_servicos[2], v_id, 'Barba', 30, 35),
    (v_servicos[3], v_id, 'Corte e barba', 60, 75), (v_servicos[4], v_id, 'Sobrancelha', 15, 15);
  insert into public.produtos (id, barbearia_id, nome, categoria, preco, estoque_atual) values
    (v_produtos[1], v_id, 'Pomada (exemplo)', 'cosmetico', 35, 40),
    (v_produtos[2], v_id, 'Óleo de barba (exemplo)', 'cosmetico', 30, 40),
    (v_produtos[3], v_id, 'Refrigerante (exemplo)', 'bebida', 7, 80);
  for n in 1 .. array_length(v_nomes, 1) loop
    insert into public.clientes (barbearia_id, nome) values (v_id, v_nomes[n] || ' (exemplo)') returning id into v_cli;
    v_clientes := v_clientes || v_cli;
  end loop;

  -- duas semanas para trás e uma para a frente, sempre em relação a hoje
  v_hoje := (now() at time zone v_fuso)::date;
  n := 0;
  for d in -14 .. 7 loop
    v_dia := v_hoje + d;
    for b in 1 .. 3 loop
      for h in 1 .. 6 loop
        continue when (d + 14 + b + h * 2) % 3 = 0;           -- deixa vagas
        continue when d > 0 and (d + b + h) % 2 = 0;          -- futuro mais vazio
        n := n + 1;
        v_inicio := (v_dia + v_horas[h]) at time zone v_fuso;
        v_serv := v_servicos[1 + n % 4];
        select duracao_min, preco into v_dur, v_preco from public.servicos where id = v_serv;
        v_cli := v_clientes[1 + n % 12];
        insert into public.agendamentos (barbearia_id, unidade_id, cliente_id, barbeiro_id, inicio, fim, valor_previsto)
        values (v_id, v_unidade, v_cli, v_barbeiros[b], v_inicio, v_inicio + make_interval(mins => v_dur), v_preco)
        returning id into v_ag;
        insert into public.agendamento_servicos (barbearia_id, unidade_id, agendamento_id, servico_id, preco, duracao_min)
        values (v_id, v_unidade, v_ag, v_serv, v_preco, v_dur);

        continue when v_inicio + make_interval(mins => v_dur) > now();
        -- atendimento passado: mesmo caminho da tela (comanda, pagamento, comissão, ficha do cliente)
        v_cmd := public.iniciar_atendimento(v_ag);
        if n % 5 = 0 then
          perform public.adicionar_item(v_cmd, case when n % 3 = 2 then 'bebida' else 'produto' end,
            v_produtos[1 + n % 3], 1, v_barbeiros[b]);
        end if;
        select total into v_total from public.comandas where id = v_cmd;
        perform public.fechar_comanda(v_cmd, jsonb_build_array(jsonb_build_object(
          'forma', (array['pix','dinheiro','credito','debito'])[1 + n % 4], 'valor', v_total)));
      end loop;
    end loop;
  end loop;

  -- a venda foi lançada agora: volta cada uma para o dia do atendimento
  for r in select c.id, c.cliente_id, a.fim from public.comandas c
           join public.agendamentos a on a.id = c.agendamento_id where c.barbearia_id = v_id loop
    update public.comandas set criado_em = r.fim, fechada_em = r.fim, primeira_fechada_em = r.fim where id = r.id;
    update public.comanda_itens set criado_em = r.fim where comanda_id = r.id;
    update public.pagamentos set criado_em = r.fim where comanda_id = r.id;
    update public.comissoes set competencia = r.fim where comanda_id = r.id;
  end loop;
  update public.clientes k set ultimo_atendimento_em =
    (select max(c.fechada_em) from public.comandas c where c.cliente_id = k.id)
  where k.barbearia_id = v_id;
  for r in select id from public.clientes where barbearia_id = v_id and ultimo_atendimento_em is not null loop
    perform public.calcular_ciclo_cliente(r.id);
  end loop;
  return v_id;
end $$;

-- Apaga de vez. Só a barbearia marcada como exemplo, e só por quem a criou (e segue dono).
-- true = apagou; false = já não existia (toque repetido).
create or replace function public.apagar_barbearia_exemplo(p_barbearia uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare b public.barbearias;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro'; end if;
  select * into b from public.barbearias where id = p_barbearia for update;
  if b.id is null then return false; end if;
  if public.papel_atual(b.id) is distinct from 'dono' then raise exception 'Sem acesso a esta barbearia'; end if;
  if b.exemplo is not true then raise exception 'Só dá para apagar a barbearia de exemplo'; end if;
  if b.exemplo_dono is distinct from auth.uid() then
    raise exception 'Só quem criou o exemplo pode apagar';
  end if;
  delete from public.barbearias where id = b.id and exemplo and exemplo_dono = auth.uid();
  return true;
end $$;

-- ===== criar_barbearia: cópia da 0006; o exemplo não conta no limite de 3 =====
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
    where lower(b.nome) = lower(v_nome) and b.criado_em > now() - interval '10 minutes' and not b.exemplo
    order by b.criado_em desc limit 1;
    if v_id is not null then return v_id; end if;
  end if;

  if (select count(*) from public.membros m join public.barbearias b on b.id = m.barbearia_id
      where m.user_id = v_user and m.papel = 'dono' and not b.exemplo) >= 3 then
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

-- ===== minhas_barbearias: cópia da 0006; o exemplo vem por último, para nunca abrir no lugar da real =====
create or replace function public.minhas_barbearias()
returns table (barbearia_id uuid, nome text, papel text, barbeiro_id uuid, status text, teste_ate timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, b.nome, m.papel, m.barbeiro_id, b.status, b.teste_ate
  from public.membros m join public.barbearias b on b.id = m.barbearia_id
  where m.user_id = auth.uid()
  order by b.exemplo, b.nome, b.id;
$$;

-- ===== permissões de execução =====
revoke all on function public.bloquear_envio_exemplo() from public, anon, authenticated;
revoke all on function
  public.criar_serie_agendamentos(uuid, uuid, uuid, uuid[], uuid, timestamptz, int, int),
  public.cancelar_serie(uuid, text), public.criar_barbearia_exemplo(), public.apagar_barbearia_exemplo(uuid),
  public.criar_barbearia(text, text, text, text, boolean, text, uuid)
  from public, anon;
grant execute on function
  public.criar_serie_agendamentos(uuid, uuid, uuid, uuid[], uuid, timestamptz, int, int),
  public.cancelar_serie(uuid, text), public.criar_barbearia_exemplo(), public.apagar_barbearia_exemplo(uuid),
  public.criar_barbearia(text, text, text, text, boolean, text, uuid)
  to authenticated, service_role;
