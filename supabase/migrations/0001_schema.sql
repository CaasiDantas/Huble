-- ============================================================================
-- HUBLE — schema completo
-- Reconstruído a partir do código-fonte (o projeto Supabase original foi
-- deletado por inatividade). Rode este arquivo inteiro no SQL Editor de um
-- projeto Supabase novo e vazio.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABELAS
-- ============================================================================

-- ── empresas ────────────────────────────────────────────────────────────────
create table if not exists public.empresas (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  nome          text not null,
  tipo          text not null,
  email         text,                       -- preenchido por trigger (auth.users.email)
  slug          text unique,                -- gerado por trigger a partir de "nome"
  whatsapp      text,
  logo_url      text,
  almoco_dias   text,                       -- JSON string: '["1","2","3"]'
  almoco_inicio text,                       -- 'HH:MM'
  almoco_fim    text,                       -- 'HH:MM'
  criado_em     timestamptz not null default now()
);

create index if not exists empresas_user_id_idx on public.empresas (user_id);
create index if not exists empresas_slug_idx    on public.empresas (slug);

-- ── servicos ────────────────────────────────────────────────────────────────
create table if not exists public.servicos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  nome        text not null,
  preco       numeric(10,2) not null default 0,
  duracao_min integer not null default 60,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

create index if not exists servicos_empresa_idx on public.servicos (empresa_id);

-- ── horarios ────────────────────────────────────────────────────────────────
create table if not exists public.horarios (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  data       date not null,
  hora       time not null,
  ocupado    boolean not null default false,
  criado_em  timestamptz not null default now()
);

create index if not exists horarios_empresa_data_idx on public.horarios (empresa_id, data, hora);
create index if not exists horarios_disponiveis_idx  on public.horarios (empresa_id, ocupado, data);

-- ── agendamentos ────────────────────────────────────────────────────────────
-- data_hora é "timestamp WITHOUT time zone" de propósito: o front grava
-- `${data}T${hora}` em horário local e lê de volta com new Date(...). Trocar
-- para timestamptz desloca todos os horários em 3h.
create table if not exists public.agendamentos (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas(id) on delete cascade,
  horario_id        uuid references public.horarios(id) on delete set null,
  cliente_nome      text not null,
  telefone          text,
  email_cliente     text,
  servico           text,
  observacoes       text,
  data_hora         timestamp not null,
  valor             numeric(10,2) not null default 0,
  forma_pagamento   text,
  status            text not null default 'pendente'
                      check (status in ('pendente','confirmado','cancelado')),
  origem            text not null default 'interno'
                      check (origem in ('interno','publico')),
  token_confirmacao uuid not null default gen_random_uuid(),
  criado_em         timestamptz not null default now()
);

create index if not exists agendamentos_empresa_idx  on public.agendamentos (empresa_id, data_hora);
create index if not exists agendamentos_status_idx   on public.agendamentos (empresa_id, status);
create unique index if not exists agendamentos_token_idx on public.agendamentos (token_confirmacao);

-- ── produtos ────────────────────────────────────────────────────────────────
create table if not exists public.produtos (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome       text not null,
  quantidade integer not null default 0,
  preco      numeric(10,2) not null default 0,
  criado_em  timestamptz not null default now()
);

create index if not exists produtos_empresa_idx on public.produtos (empresa_id);

-- ── baixas_estoque ──────────────────────────────────────────────────────────
create table if not exists public.baixas_estoque (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas(id) on delete cascade,
  produto_id   uuid references public.produtos(id) on delete set null,
  produto_nome text,
  quantidade   integer not null default 0,
  preco_unit   numeric(10,2) not null default 0,
  valor_total  numeric(10,2) not null default 0,
  criado_em    timestamptz not null default now()
);

create index if not exists baixas_empresa_idx on public.baixas_estoque (empresa_id, criado_em desc);

-- ── vendas ──────────────────────────────────────────────────────────────────
create table if not exists public.vendas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas(id) on delete cascade,
  agendamento_id  uuid references public.agendamentos(id) on delete set null,
  cliente_nome    text,
  forma_pagamento text,
  total           numeric(10,2) not null default 0,
  criado_em       timestamptz not null default now()
);

create index if not exists vendas_empresa_idx on public.vendas (empresa_id, criado_em desc);

-- ── venda_itens ─────────────────────────────────────────────────────────────
create table if not exists public.venda_itens (
  id           uuid primary key default gen_random_uuid(),
  venda_id     uuid not null references public.vendas(id) on delete cascade,
  produto_id   uuid references public.produtos(id) on delete set null,
  produto_nome text,
  quantidade   integer not null default 0,
  preco_unit   numeric(10,2) not null default 0,
  subtotal     numeric(10,2) not null default 0,
  criado_em    timestamptz not null default now()
);

create index if not exists venda_itens_venda_idx on public.venda_itens (venda_id);

-- ── anamneses ───────────────────────────────────────────────────────────────
-- data_nascimento / ultima_visita são TEXT de propósito: o formulário envia ""
-- quando o campo está vazio, e "" não é um date válido no Postgres.
create table if not exists public.anamneses (
  id                     uuid primary key default gen_random_uuid(),
  empresa_id             uuid not null references public.empresas(id) on delete cascade,
  cliente_nome           text not null,
  telefone               text,
  email                  text,
  data_nascimento        text,
  profissao              text,
  alergias               text,
  medicamentos           text,
  historico_medico       text,
  pressao_arterial       text,
  diabetes               boolean not null default false,
  fumante                boolean not null default false,
  queixa_principal       text,
  historico_odontologico text,
  ultima_visita          text,
  observacoes            text,
  criado_em              timestamptz not null default now(),
  atualizado_em          timestamptz not null default now()
);

create index if not exists anamneses_cliente_idx
  on public.anamneses (empresa_id, cliente_nome, email);

-- ── fotos_clientes ──────────────────────────────────────────────────────────
create table if not exists public.fotos_clientes (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas(id) on delete cascade,
  cliente_nome  text not null,
  email_cliente text,
  url           text not null,
  path          text not null,
  tipo          text not null default 'outro'
                  check (tipo in ('antes','depois','outro')),
  criado_em     timestamptz not null default now()
);

create index if not exists fotos_cliente_idx
  on public.fotos_clientes (empresa_id, cliente_nome, criado_em);

-- ============================================================================
-- 2. TRIGGERS
-- ============================================================================

-- Gera o slug público a partir do nome da empresa (o cadastro não envia slug).
create or replace function public.gerar_slug_empresa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base   text;
  final  text;
  n      integer := 1;
begin
  if new.slug is null or new.slug = '' then
    -- translate em vez de unaccent(): não depende de extensão no search_path
    base := lower(translate(
      coalesce(new.nome, 'empresa'),
      'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
      'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'
    ));
    base := regexp_replace(base, '[^a-z0-9]+', '-', 'g');
    base := trim(both '-' from base);
    if base = '' then base := 'empresa'; end if;

    final := base;
    while exists (select 1 from public.empresas where slug = final) loop
      n := n + 1;
      final := base || '-' || n;
    end loop;

    new.slug := final;
  end if;

  -- o cadastro também não envia o email; puxa de auth.users
  if new.email is null or new.email = '' then
    select u.email into new.email from auth.users u where u.id = new.user_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_empresas_slug on public.empresas;
create trigger trg_empresas_slug
  before insert on public.empresas
  for each row execute function public.gerar_slug_empresa();

-- atualizado_em das anamneses
create or replace function public.touch_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_anamneses_touch on public.anamneses;
create trigger trg_anamneses_touch
  before update on public.anamneses
  for each row execute function public.touch_atualizado_em();

-- ============================================================================
-- 3. RLS
-- ============================================================================

-- Helper: a empresa pertence ao usuário logado?
-- SECURITY DEFINER para não recursar nas policies de "empresas".
create or replace function public.is_dono(empresa uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.empresas e
    where e.id = empresa and e.user_id = auth.uid()
  );
$$;

alter table public.empresas       enable row level security;
alter table public.servicos       enable row level security;
alter table public.horarios       enable row level security;
alter table public.agendamentos   enable row level security;
alter table public.produtos       enable row level security;
alter table public.baixas_estoque enable row level security;
alter table public.vendas         enable row level security;
alter table public.venda_itens    enable row level security;
alter table public.anamneses      enable row level security;
alter table public.fotos_clientes enable row level security;

-- ── empresas ────────────────────────────────────────────────────────────────
-- Leitura pública: a página /agendar/:slug precisa achar a empresa sem login.
drop policy if exists empresas_select_public on public.empresas;
create policy empresas_select_public on public.empresas
  for select using (true);

drop policy if exists empresas_insert_own on public.empresas;
create policy empresas_insert_own on public.empresas
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists empresas_update_own on public.empresas;
create policy empresas_update_own on public.empresas
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists empresas_delete_own on public.empresas;
create policy empresas_delete_own on public.empresas
  for delete to authenticated using (user_id = auth.uid());

-- ── servicos ────────────────────────────────────────────────────────────────
-- Leitura pública: a página de agendamento lista os serviços ativos.
drop policy if exists servicos_select_public on public.servicos;
create policy servicos_select_public on public.servicos
  for select using (true);

drop policy if exists servicos_write_own on public.servicos;
create policy servicos_write_own on public.servicos
  for all to authenticated using (public.is_dono(empresa_id)) with check (public.is_dono(empresa_id));

-- ── horarios ────────────────────────────────────────────────────────────────
-- Público lê (slots livres) e marca ocupado ao agendar / libera ao cancelar.
drop policy if exists horarios_select_public on public.horarios;
create policy horarios_select_public on public.horarios
  for select using (true);

drop policy if exists horarios_update_public on public.horarios;
create policy horarios_update_public on public.horarios
  for update using (true) with check (true);

drop policy if exists horarios_insert_own on public.horarios;
create policy horarios_insert_own on public.horarios
  for insert to authenticated with check (public.is_dono(empresa_id));

drop policy if exists horarios_delete_own on public.horarios;
create policy horarios_delete_own on public.horarios
  for delete to authenticated using (public.is_dono(empresa_id));

-- ── agendamentos ────────────────────────────────────────────────────────────
-- O cliente final (anon) cria pelo link público, e confirma/cancela pelos
-- links de email (/confirmar/:token e /cancelar/:id).
drop policy if exists agendamentos_select_public on public.agendamentos;
create policy agendamentos_select_public on public.agendamentos
  for select using (true);

drop policy if exists agendamentos_insert_public on public.agendamentos;
create policy agendamentos_insert_public on public.agendamentos
  for insert with check (true);

drop policy if exists agendamentos_update_public on public.agendamentos;
create policy agendamentos_update_public on public.agendamentos
  for update using (true) with check (true);

drop policy if exists agendamentos_delete_own on public.agendamentos;
create policy agendamentos_delete_own on public.agendamentos
  for delete to authenticated using (public.is_dono(empresa_id));

-- ── produtos / baixas / vendas / anamneses / fotos: só o dono ───────────────
drop policy if exists produtos_own on public.produtos;
create policy produtos_own on public.produtos
  for all to authenticated using (public.is_dono(empresa_id)) with check (public.is_dono(empresa_id));

drop policy if exists baixas_own on public.baixas_estoque;
create policy baixas_own on public.baixas_estoque
  for all to authenticated using (public.is_dono(empresa_id)) with check (public.is_dono(empresa_id));

drop policy if exists vendas_own on public.vendas;
create policy vendas_own on public.vendas
  for all to authenticated using (public.is_dono(empresa_id)) with check (public.is_dono(empresa_id));

drop policy if exists venda_itens_own on public.venda_itens;
create policy venda_itens_own on public.venda_itens
  for all to authenticated
  using (exists (
    select 1 from public.vendas v
    where v.id = venda_itens.venda_id and public.is_dono(v.empresa_id)
  ))
  with check (exists (
    select 1 from public.vendas v
    where v.id = venda_itens.venda_id and public.is_dono(v.empresa_id)
  ));

drop policy if exists anamneses_own on public.anamneses;
create policy anamneses_own on public.anamneses
  for all to authenticated using (public.is_dono(empresa_id)) with check (public.is_dono(empresa_id));

drop policy if exists fotos_own on public.fotos_clientes;
create policy fotos_own on public.fotos_clientes
  for all to authenticated using (public.is_dono(empresa_id)) with check (public.is_dono(empresa_id));

-- ============================================================================
-- 4. REALTIME
-- O Dashboard escuta postgres_changes em "agendamentos" (badge de pendentes).
-- ============================================================================

alter publication supabase_realtime add table public.agendamentos;

-- ============================================================================
-- 5. STORAGE
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('logos', 'logos', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('fotos_clientes', 'fotos_clientes', true)
on conflict (id) do update set public = true;

-- Leitura pública (as URLs aparecem na página de agendamento e nas fichas).
drop policy if exists "huble read logos" on storage.objects;
create policy "huble read logos" on storage.objects
  for select using (bucket_id = 'logos');

drop policy if exists "huble read fotos" on storage.objects;
create policy "huble read fotos" on storage.objects
  for select using (bucket_id = 'fotos_clientes');

-- Escrita só para usuários logados.
drop policy if exists "huble write logos" on storage.objects;
create policy "huble write logos" on storage.objects
  for all to authenticated
  using (bucket_id = 'logos') with check (bucket_id = 'logos');

drop policy if exists "huble write fotos" on storage.objects;
create policy "huble write fotos" on storage.objects
  for all to authenticated
  using (bucket_id = 'fotos_clientes') with check (bucket_id = 'fotos_clientes');
