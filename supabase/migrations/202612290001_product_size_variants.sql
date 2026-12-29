-- Variantes de tamaño con precios independientes por producto.
alter table public.products
  add column if not exists variants jsonb not null default '[]'::jsonb;

alter table public.order_items
  add column if not exists variant_name_snapshot text;

-- Reemplaza checkout para validar la variante elegida y congelar su precio.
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
  v_variant jsonb;
  v_variant_name text;
  v_price numeric(12,2);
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

    v_variant_name := null;
    v_price := v_product.sale_price;
    if jsonb_typeof(v_product.variants) = 'array' and jsonb_array_length(v_product.variants) > 0 then
      select value into v_variant
      from jsonb_array_elements(v_product.variants)
      where value->>'id' = coalesce(v_item->>'variant_id','')
      limit 1;
      if v_variant is null then raise exception 'Seleccioná un tamaño válido para %', v_product.name; end if;
      v_variant_name := v_variant->>'name';
      v_price := (v_variant->>'price')::numeric;
      if v_price < 0 then raise exception 'Precio de variante inválido'; end if;
    end if;

    insert into public.order_items(
      order_id, product_id, product_name_snapshot, variant_name_snapshot, quantity,
      unit_price_snapshot, unit_cost_snapshot, line_total, line_cost, line_profit
    ) values (
      v_order_id, v_product.id, v_product.name, v_variant_name, v_qty,
      v_price, v_product.internal_cost,
      v_price * v_qty, v_product.internal_cost * v_qty,
      (v_price - v_product.internal_cost) * v_qty
    );

    v_subtotal := v_subtotal + v_price * v_qty;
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
