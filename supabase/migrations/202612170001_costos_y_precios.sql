-- CATALOGO3D: costos desglosados y modo de precio.
-- Ejecutar una sola vez en Supabase > SQL Editor.

alter table public.products
  add column if not exists other_cost numeric(12,2) not null default 0 check (other_cost >= 0);

alter table public.products
  add column if not exists price_mode text not null default 'manual'
  check (price_mode in ('auto','manual'));

-- Los productos existentes conservan su precio de venta actual.
-- Los nuevos productos se crean en modo automático desde el panel.

create index if not exists products_price_mode_idx
  on public.products(price_mode);

-- Asegura que el costo de cada insumo se pueda expresar por unidad elegida:
-- unidad, kg, g, m, cm, pack, litro, etc. La columna supplies.unit ya es texto,
-- por lo que no requiere una migración adicional.
