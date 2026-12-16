-- Catalogo3D: schema inicial para Supabase
-- Ejecutar una sola vez desde Supabase Dashboard > SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'customer' check (role in ('admin','customer')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_catalogo3d on auth.users;
create trigger on_auth_user_created_catalogo3d
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  parent_id uuid references public.categories(id) on delete restrict,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  price_per_kg numeric(12,2) not null default 0 check (price_per_kg >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supplies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  unit text not null default 'unidad',
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id smallint primary key default 1 check (id = 1),
  store_name text not null default 'Catálogo 3D',
  whatsapp_number text,
  currency text not null default 'ARS',
  printer_watts numeric(10,2) not null default 150 check (printer_watts >= 0),
  electricity_price_kwh numeric(12,4) not null default 0 check (electricity_price_kwh >= 0),
  wear_cost_per_hour numeric(12,2) not null default 0 check (wear_cost_per_hour >= 0),
  default_profit_percent numeric(7,2) not null default 50 check (default_profit_percent >= 0),
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id) values (1)
on conflict (id) do nothing;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  material_id uuid references public.materials(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text,
  image_urls text[] not null default '{}',
  filament_grams numeric(10,2) not null default 0 check (filament_grams >= 0),
  print_hours numeric(10,2) not null default 0 check (print_hours >= 0),
  sale_price numeric(12,2) not null default 0 check (sale_price >= 0),
  internal_cost numeric(12,2) not null default 0 check (internal_cost >= 0),
  profit_percent numeric(7,2),
  is_active boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_supplies (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  supply_id uuid not null references public.supplies(id) on delete restrict,
  quantity numeric(10,3) not null default 1 check (quantity > 0),
  unique (product_id, supply_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  customer_name text not null,
  customer_phone text,
  customer_email text,
  notes text,
  status text not null default 'pending'
    check (status in ('pending','confirmed','in_production','ready','delivered','cancelled')),
  subtotal numeric(12,2) not null default 0,
  total_cost numeric(12,2) not null default 0,
  estimated_profit numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  unit_price_snapshot numeric(12,2) not null,
  unit_cost_snapshot numeric(12,2) not null,
  line_total numeric(12,2) not null,
  line_cost numeric(12,2) not null,
  line_profit numeric(12,2) not null
);

create index if not exists products_category_idx on public.products(category_id);
create index if not exists products_active_idx on public.products(is_active);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists order_items_order_idx on public.order_items(order_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['categories','materials','supplies','store_settings','products','orders'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute procedure public.set_updated_at()', t);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.materials enable row level security;
alter table public.supplies enable row level security;
alter table public.store_settings enable row level security;
alter table public.products enable row level security;
alter table public.product_supplies enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public reads active categories" on public.categories;
create policy "Public reads active categories" on public.categories
for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public reads active products" on public.products;
create policy "Public reads active products" on public.products
for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage materials" on public.materials;
create policy "Admins manage materials" on public.materials
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage supplies" on public.supplies;
create policy "Admins manage supplies" on public.supplies
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage store settings" on public.store_settings;
create policy "Admins manage store settings" on public.store_settings
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage product supplies" on public.product_supplies;
create policy "Admins manage product supplies" on public.product_supplies
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins read orders" on public.orders;
create policy "Admins read orders" on public.orders
for select to authenticated using (public.is_admin());
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders
for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins read order items" on public.order_items;
create policy "Admins read order items" on public.order_items
for select to authenticated using (public.is_admin());

-- Checkout público atómico: el cliente envía productos/cantidades; los precios
-- y costos se leen desde la base y quedan congelados como histórico.
create or replace function public.create_public_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_subtotal numeric(12,2) := 0;
  v_cost numeric(12,2) := 0;
begin
  if length(trim(coalesce(p_customer_name,''))) < 2 then
    raise exception 'Ingresá tu nombre para continuar';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no contiene productos';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'El pedido supera la cantidad máxima de renglones';
  end if;

  insert into public.orders(customer_name, customer_phone, customer_email, notes)
  values (trim(p_customer_name), nullif(trim(coalesce(p_customer_phone,'')), ''),
          nullif(trim(coalesce(p_customer_email,'')), ''), nullif(trim(coalesce(p_notes,'')), ''))
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if not (v_item ? 'product_id') then raise exception 'Producto inválido'; end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 50 then raise exception 'Cantidad inválida'; end if;

    select * into v_product from public.products
    where id = (v_item->>'product_id')::uuid and is_active = true
    for share;
    if not found then raise exception 'Uno de los productos ya no está disponible'; end if;

    insert into public.order_items(
      order_id, product_id, product_name_snapshot, quantity,
      unit_price_snapshot, unit_cost_snapshot, line_total, line_cost, line_profit
    ) values (
      v_order_id, v_product.id, v_product.name, v_qty,
      v_product.sale_price, v_product.internal_cost,
      v_product.sale_price * v_qty, v_product.internal_cost * v_qty,
      (v_product.sale_price - v_product.internal_cost) * v_qty
    );

    v_subtotal := v_subtotal + v_product.sale_price * v_qty;
    v_cost := v_cost + v_product.internal_cost * v_qty;
  end loop;

  update public.orders
  set subtotal = v_subtotal, total_cost = v_cost, estimated_profit = v_subtotal - v_cost
  where id = v_order_id;

  return v_order_id;
end;
$$;

revoke all on function public.create_public_order(text,text,text,text,jsonb) from public;
grant execute on function public.create_public_order(text,text,text,text,jsonb) to anon, authenticated;

-- Storage público para imágenes del catálogo; solo administradores pueden cargar/editar.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-images');
drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images" on storage.objects
for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images" on storage.objects
for update to authenticated using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images" on storage.objects
for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- Datos iniciales de categorías y materiales: productos reales se cargarán desde el panel.
insert into public.categories(name, slug, sort_order) values
  ('Decoración','decoracion',1),
  ('Organización','organizacion',2),
  ('Hogar','hogar',3)
on conflict (slug) do nothing;

insert into public.materials(name, price_per_kg) values
  ('PLA',0),
  ('PETG',0),
  ('TPU',0)
on conflict (name) do nothing;
