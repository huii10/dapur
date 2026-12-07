create or replace function public.stock_receipt_items(items jsonb)
returns setof public.pantry_items language plpgsql security definer set search_path = '' as $function$
declare
  item jsonb; v_existing_id uuid; v_ingredient_id uuid; v_user_id uuid := auth.uid();
  v_name text; v_local_name text; v_grams integer; v_days integer; v_category text; v_icon text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 50 then raise exception 'Items must be an array of at most 50 entries' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text, 0));
  for item in select value from jsonb_array_elements(items) loop
    v_name := nullif(btrim(item->>'name'), ''); v_local_name := nullif(btrim(item->>'localName'), '');
    v_grams := coalesce((item->>'grams')::integer, 0); v_days := coalesce((item->>'days')::integer, 5);
    v_category := item->>'category'; v_icon := nullif(item->>'icon', '');
    v_ingredient_id := nullif(item->>'ingredientId', '')::uuid;
    if v_name is null or char_length(v_name) > 100 or v_grams < 0 or v_grams > 10000 or v_days < 0 or v_days > 365
      or v_category not in ('Vegetables', 'Protein', 'Pantry')
      or (v_icon is not null and v_icon !~ '^(tomato|tofu|mushroom|kangkung|eggs|chicken|carrot|cabbage)\.webp$')
      or char_length(coalesce(item->>'originalDescription', '')) > 200 or char_length(coalesce(item->>'quantityDescription', '')) > 80
    then raise exception 'Invalid receipt item' using errcode = '22023'; end if;
    if v_ingredient_id is not null and not exists (select 1 from public.ingredients i where i.id = v_ingredient_id and (i.is_published or i.created_by = v_user_id))
    then raise exception 'Ingredient is not available to this user' using errcode = '42501'; end if;
    select p.id into v_existing_id from public.pantry_items p where p.user_id = v_user_id
      and ((v_ingredient_id is not null and p.ingredient_id = v_ingredient_id)
        or (p.ingredient_id is null and lower(btrim(p.name)) = lower(v_name) and p.category = v_category))
    order by (p.ingredient_id = v_ingredient_id) desc nulls last, p.created_at limit 1;
    if v_existing_id is not null then
      update public.pantry_items p set grams = p.grams + v_grams, days = least(p.days, v_days),
        local_name = coalesce(v_local_name, p.local_name), ingredient_id = coalesce(v_ingredient_id, p.ingredient_id),
        receipt_description = nullif(btrim(item->>'originalDescription'), ''),
        quantity_description = nullif(btrim(item->>'quantityDescription'), ''), updated_at = now()
      where p.id = v_existing_id and p.user_id = v_user_id;
    else
      insert into public.pantry_items (user_id,name,local_name,grams,days,category,icon,ingredient_id,receipt_description,quantity_description)
      values (v_user_id,v_name,coalesce(v_local_name,v_name),v_grams,v_days,v_category,v_icon,v_ingredient_id,
        nullif(btrim(item->>'originalDescription'), ''),nullif(btrim(item->>'quantityDescription'), ''));
    end if;
    if v_ingredient_id is not null then
      update public.ingredients i set is_published = true,
        image_status = case when i.image_path is null then 'pending' else i.image_status end, updated_at = now()
      where i.id = v_ingredient_id;
      insert into public.ingredient_image_jobs (ingredient_id) select v_ingredient_id
      where not exists (select 1 from public.ingredient_image_jobs j where j.ingredient_id = v_ingredient_id and j.status in ('queued','processing'))
      on conflict (ingredient_id) where status in ('queued','processing') do nothing;
    end if;
    v_existing_id := null; v_ingredient_id := null;
  end loop;
  return query select p.* from public.pantry_items p where p.user_id = v_user_id order by p.created_at desc;
end;
$function$;
revoke all on function public.stock_receipt_items(jsonb) from public, anon;
grant execute on function public.stock_receipt_items(jsonb) to authenticated;
