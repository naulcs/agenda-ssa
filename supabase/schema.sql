-- Agenda SSA: tabelas e regras de acesso.
-- Rode tudo de uma vez no Supabase: SQL Editor > New query > colar > Run.

create extension if not exists pgcrypto;

-- Quem pode moderar (coloque seu e-mail no final deste arquivo)
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;
-- sem políticas: ninguém lê ou altera esta tabela pelo site

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- Eventos publicados
create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 2 and 300),
  data date not null,
  data_fim date,
  hora text check (char_length(hora) <= 20),
  categoria text check (char_length(categoria) <= 60),
  local text check (char_length(local) <= 300),
  bairro text check (char_length(bairro) <= 100),
  preco text check (char_length(preco) <= 300),
  gratuito boolean not null default false,
  link text check (char_length(link) <= 500),
  descricao text check (char_length(descricao) <= 1200),
  origem text not null default 'admin',
  criado_em timestamptz not null default now()
);
create index if not exists eventos_data_idx on public.eventos (data);
alter table public.eventos enable row level security;

drop policy if exists "eventos leitura publica" on public.eventos;
create policy "eventos leitura publica" on public.eventos
  for select to anon, authenticated using (true);

drop policy if exists "eventos admin escreve" on public.eventos;
create policy "eventos admin escreve" on public.eventos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Sugestões do público (ficam pendentes até a moderação)
create table if not exists public.sugestoes (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 2 and 300),
  data date not null,
  data_fim date,
  hora text check (char_length(hora) <= 20),
  categoria text check (char_length(categoria) <= 60),
  local text check (char_length(local) <= 300),
  bairro text check (char_length(bairro) <= 100),
  preco text check (char_length(preco) <= 300),
  gratuito boolean not null default false,
  link text check (char_length(link) <= 500),
  descricao text check (char_length(descricao) <= 1200),
  contato text check (char_length(contato) <= 200),
  status text not null default 'pendente' check (status in ('pendente', 'aprovada', 'recusada')),
  evento_id uuid references public.eventos (id) on delete set null,
  criado_em timestamptz not null default now(),
  revisado_em timestamptz
);
alter table public.sugestoes enable row level security;

drop policy if exists "sugestoes qualquer um envia" on public.sugestoes;
create policy "sugestoes qualquer um envia" on public.sugestoes
  for insert to anon, authenticated
  with check (status = 'pendente' and evento_id is null and revisado_em is null);

drop policy if exists "sugestoes admin le" on public.sugestoes;
create policy "sugestoes admin le" on public.sugestoes
  for select to authenticated using (public.is_admin());

drop policy if exists "sugestoes admin altera" on public.sugestoes;
create policy "sugestoes admin altera" on public.sugestoes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "sugestoes admin apaga" on public.sugestoes;
create policy "sugestoes admin apaga" on public.sugestoes
  for delete to authenticated using (public.is_admin());

grant select on public.eventos to anon, authenticated;
grant insert, update, delete on public.eventos to authenticated;
grant insert on public.sugestoes to anon, authenticated;
grant select, update, delete on public.sugestoes to authenticated;

-- TROQUE pelo e-mail que você vai usar para entrar na moderação:
insert into public.admins (email) values ('SEU_EMAIL_AQUI') on conflict do nothing;
