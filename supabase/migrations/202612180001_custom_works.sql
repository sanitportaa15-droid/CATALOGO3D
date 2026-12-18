-- Portfolio de trabajos realizados a pedido
create table if not exists public.custom_works (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  image_urls text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.custom_works enable row level security;
drop policy if exists "Public reads active custom works" on public.custom_works;
create policy "Public reads active custom works" on public.custom_works
for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "Admins manage custom works" on public.custom_works;
create policy "Admins manage custom works" on public.custom_works
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop trigger if exists set_updated_at on public.custom_works;
create trigger set_updated_at before update on public.custom_works
for each row execute procedure public.set_updated_at();
create index if not exists custom_works_created_at_idx on public.custom_works(created_at desc);
