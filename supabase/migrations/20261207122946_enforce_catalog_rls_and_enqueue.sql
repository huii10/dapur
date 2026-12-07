create policy "Users can suggest ingredients" on public.ingredients for insert to authenticated
with check (created_by = (select auth.uid()) and not is_published and image_path is null and image_status = 'pending');
create policy "Users can publish ingredients they stock" on public.ingredients for update to authenticated
using (created_by = (select auth.uid()) and not is_published)
with check (created_by = (select auth.uid()) and is_published);
grant insert (canonical_name, scientific_name, product_identity, kind, local_name, category, created_by)
  on public.ingredients to authenticated;
grant update (is_published) on public.ingredients to authenticated;
create policy "Users can add aliases to their own suggestions" on public.ingredient_aliases for insert to authenticated
with check (exists (select 1 from public.ingredients i where i.id = ingredient_id
  and i.created_by = (select auth.uid()) and not i.is_published));
grant insert (ingredient_id, alias, language) on public.ingredient_aliases to authenticated;

create or replace function public.queue_missing_ingredient_image()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_ingredient_id uuid;
begin
  if tg_table_name = 'ingredients' then
    v_ingredient_id := new.id;
  else
    v_ingredient_id := new.ingredient_id;
  end if;
  if v_ingredient_id is null then return new; end if;
  update public.ingredients i set image_status = case when i.image_status = 'processing' then i.image_status else 'pending' end,
    updated_at = now() where i.id = v_ingredient_id and i.image_path is null;
  insert into public.ingredient_image_jobs (ingredient_id)
  select v_ingredient_id where exists (select 1 from public.ingredients i where i.id = v_ingredient_id and i.image_path is null)
    and not exists (select 1 from public.ingredient_image_jobs j where j.ingredient_id = v_ingredient_id and j.status in ('queued','processing'))
  on conflict (ingredient_id) where status in ('queued','processing') do nothing;
  return new;
end;
$function$;
revoke all on function public.queue_missing_ingredient_image() from public, anon, authenticated;
create trigger ingredients_queue_missing_image after insert on public.ingredients
  for each row execute function public.queue_missing_ingredient_image();
create trigger pantry_items_queue_missing_image after insert or update of ingredient_id on public.pantry_items
  for each row when (new.ingredient_id is not null) execute function public.queue_missing_ingredient_image();

create or replace function public.resolve_ingredient(
  p_canonical_name text, p_local_name text, p_scientific_name text,
  p_product_identity text, p_kind text, p_category text, p_aliases jsonb
) returns public.ingredients language plpgsql security invoker set search_path = '' as $function$
declare
  v_user_id uuid := auth.uid(); v_ingredient public.ingredients; v_alias jsonb;
  v_alias_name text; v_alias_language text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if p_canonical_name is null or char_length(btrim(p_canonical_name)) not between 1 and 100
    or p_kind not in ('biological','packaged_product') or p_category not in ('Vegetables','Protein','Pantry')
    or (p_kind = 'packaged_product' and nullif(btrim(p_product_identity),'') is null)
    or (p_aliases is not null and (jsonb_typeof(p_aliases) <> 'array' or jsonb_array_length(p_aliases)>20))
  then raise exception 'Invalid ingredient data' using errcode = '22023'; end if;
  select i.* into v_ingredient from public.ingredients i
  where (p_scientific_name is not null and i.scientific_name is not null and lower(btrim(i.scientific_name))=lower(btrim(p_scientific_name)))
    or (p_kind='packaged_product' and i.kind=p_kind and lower(btrim(i.product_identity))=lower(btrim(p_product_identity)))
    or lower(btrim(i.canonical_name))=lower(btrim(p_canonical_name))
    or exists (select 1 from public.ingredient_aliases a where a.ingredient_id=i.id and a.normalized_alias=lower(btrim(p_canonical_name)))
  order by i.is_published desc,(i.created_by=v_user_id) desc,i.created_at asc limit 1;
  if v_ingredient.id is null then
    insert into public.ingredients (canonical_name,scientific_name,product_identity,kind,local_name,category,created_by)
    values (btrim(p_canonical_name),case when p_kind='biological' then nullif(btrim(p_scientific_name),'') else null end,
      nullif(btrim(p_product_identity),''),p_kind,nullif(btrim(p_local_name),''),p_category,v_user_id) returning * into v_ingredient;
  end if;
  if not v_ingredient.is_published and v_ingredient.created_by=v_user_id and p_aliases is not null then
    for v_alias in select value from jsonb_array_elements(p_aliases) loop
      v_alias_name:=nullif(btrim(v_alias->>'name'),''); v_alias_language:=coalesce(nullif(btrim(v_alias->>'language'),''),'und');
      if v_alias_name is not null and char_length(v_alias_name)<=100 and char_length(v_alias_language) between 2 and 12 then
        insert into public.ingredient_aliases (ingredient_id,alias,language) values (v_ingredient.id,v_alias_name,v_alias_language)
          on conflict (normalized_alias) do nothing;
      end if;
    end loop;
    for v_alias_name,v_alias_language in select btrim(p_canonical_name),'en'
      union all select nullif(btrim(p_local_name),''),'ms' where nullif(btrim(p_local_name),'') is not null loop
      insert into public.ingredient_aliases (ingredient_id,alias,language) values (v_ingredient.id,v_alias_name,v_alias_language)
        on conflict (normalized_alias) do nothing;
    end loop;
  end if;
  return v_ingredient;
end;
$function$;
revoke all on function public.resolve_ingredient(text,text,text,text,text,text,jsonb) from public, anon;
grant execute on function public.resolve_ingredient(text,text,text,text,text,text,jsonb) to authenticated;

create or replace function public.stock_receipt_items(items jsonb)
returns setof public.pantry_items language plpgsql security invoker set search_path = '' as $function$
declare
  item jsonb; v_existing_id uuid; v_ingredient_id uuid; v_user_id uuid := auth.uid();
  v_name text; v_local_name text; v_grams integer; v_days integer; v_category text; v_icon text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>50 then raise exception 'Items must be an array of at most 50 entries' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text,0));
  for item in select value from jsonb_array_elements(items) loop
    v_name:=nullif(btrim(item->>'name'),''); v_local_name:=nullif(btrim(item->>'localName'),'');
    v_grams:=coalesce((item->>'grams')::integer,0); v_days:=coalesce((item->>'days')::integer,5);
    v_category:=item->>'category'; v_icon:=nullif(item->>'icon',''); v_ingredient_id:=nullif(item->>'ingredientId','')::uuid;
    if v_name is null or char_length(v_name)>100 or v_grams<0 or v_grams>10000 or v_days<0 or v_days>365
      or v_category not in ('Vegetables','Protein','Pantry')
      or (v_icon is not null and v_icon !~ '^(tomato|tofu|mushroom|kangkung|eggs|chicken|carrot|cabbage)\.webp$')
      or char_length(coalesce(item->>'originalDescription',''))>200 or char_length(coalesce(item->>'quantityDescription',''))>80
    then raise exception 'Invalid receipt item' using errcode='22023'; end if;
    if v_ingredient_id is not null and not exists (select 1 from public.ingredients i where i.id=v_ingredient_id and (i.is_published or i.created_by=v_user_id))
    then raise exception 'Ingredient is not available to this user' using errcode='42501'; end if;
    select p.id into v_existing_id from public.pantry_items p where p.user_id=v_user_id
      and ((v_ingredient_id is not null and p.ingredient_id=v_ingredient_id)
        or (p.ingredient_id is null and lower(btrim(p.name))=lower(v_name) and p.category=v_category))
      order by (p.ingredient_id=v_ingredient_id) desc nulls last,p.created_at limit 1;
    if v_existing_id is not null then
      update public.pantry_items p set grams=p.grams+v_grams,days=least(p.days,v_days),local_name=coalesce(v_local_name,p.local_name),
        ingredient_id=coalesce(v_ingredient_id,p.ingredient_id),receipt_description=nullif(btrim(item->>'originalDescription'),''),
        quantity_description=nullif(btrim(item->>'quantityDescription'),''),updated_at=now()
        where p.id=v_existing_id and p.user_id=v_user_id;
    else
      insert into public.pantry_items (user_id,name,local_name,grams,days,category,icon,ingredient_id,receipt_description,quantity_description)
      values(v_user_id,v_name,coalesce(v_local_name,v_name),v_grams,v_days,v_category,v_icon,v_ingredient_id,
        nullif(btrim(item->>'originalDescription'),''),nullif(btrim(item->>'quantityDescription'),''));
    end if;
    if v_ingredient_id is not null then update public.ingredients set is_published=true
      where id=v_ingredient_id and created_by=v_user_id and not is_published; end if;
    v_existing_id:=null; v_ingredient_id:=null;
  end loop;
  return query select p.* from public.pantry_items p where p.user_id=v_user_id order by p.created_at desc;
end;
$function$;
revoke all on function public.stock_receipt_items(jsonb) from public, anon;
grant execute on function public.stock_receipt_items(jsonb) to authenticated;
