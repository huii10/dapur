create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

insert into public.categories (name)
select distinct btrim(category)
from (
  select category from public.pantry_items
  union all
  select category from public.ingredients
) existing_categories
where nullif(btrim(category), '') is not null
on conflict (name) do nothing;

alter table public.categories enable row level security;
create policy "Authenticated users can read categories"
  on public.categories for select to authenticated using (true);
grant select on public.categories to authenticated;

alter table public.pantry_items add column category_id uuid;
alter table public.ingredients add column category_id uuid;

update public.pantry_items p set category_id = c.id
from public.categories c where lower(btrim(c.name)) = lower(btrim(p.category));
update public.ingredients i set category_id = c.id
from public.categories c where lower(btrim(c.name)) = lower(btrim(i.category));

do $migration$
begin
  if exists (select 1 from public.pantry_items where category_id is null)
    or exists (select 1 from public.ingredients where category_id is null) then
    raise exception 'Could not map every existing row to a category';
  end if;
end;
$migration$;

alter table public.pantry_items alter column category_id set not null;
alter table public.ingredients alter column category_id set not null;
alter table public.pantry_items add constraint pantry_items_category_id_fkey
  foreign key (category_id) references public.categories(id) on delete restrict;
alter table public.ingredients add constraint ingredients_category_id_fkey
  foreign key (category_id) references public.categories(id) on delete restrict;
create index pantry_items_category_id_idx on public.pantry_items(category_id);
create index ingredients_category_id_idx on public.ingredients(category_id);

create or replace function public.resolve_ingredient(
  p_canonical_name text, p_local_name text, p_scientific_name text,
  p_product_identity text, p_kind text, p_category_id uuid, p_aliases jsonb
) returns public.ingredients language plpgsql security invoker set search_path = '' as $function$
declare
  v_user_id uuid := auth.uid(); v_ingredient public.ingredients; v_alias jsonb;
  v_alias_name text; v_alias_language text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if p_canonical_name is null or char_length(btrim(p_canonical_name)) not between 1 and 100
    or p_kind not in ('biological','packaged_product')
    or not exists (select 1 from public.categories c where c.id = p_category_id)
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
    insert into public.ingredients (canonical_name,scientific_name,product_identity,kind,local_name,category_id,created_by)
    values (btrim(p_canonical_name),case when p_kind='biological' then nullif(btrim(p_scientific_name),'') else null end,
      nullif(btrim(p_product_identity),''),p_kind,nullif(btrim(p_local_name),''),p_category_id,v_user_id) returning * into v_ingredient;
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
revoke all on function public.resolve_ingredient(text,text,text,text,text,uuid,jsonb) from public, anon;
grant execute on function public.resolve_ingredient(text,text,text,text,text,uuid,jsonb) to authenticated;
drop function public.resolve_ingredient(text,text,text,text,text,text,jsonb);

create or replace function public.stock_receipt_items(items jsonb)
returns setof public.pantry_items language plpgsql security invoker set search_path = '' as $function$
declare
  item jsonb; v_existing_id uuid; v_ingredient_id uuid; v_category_id uuid; v_user_id uuid := auth.uid();
  v_name text; v_local_name text; v_grams integer; v_days integer; v_icon text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>50 then raise exception 'Items must be an array of at most 50 entries' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text,0));
  for item in select value from jsonb_array_elements(items) loop
    v_name:=nullif(btrim(item->>'name'),''); v_local_name:=nullif(btrim(item->>'localName'),'');
    v_grams:=coalesce((item->>'grams')::integer,0); v_days:=coalesce((item->>'days')::integer,5);
    v_category_id:=nullif(item->>'categoryId','')::uuid; v_icon:=nullif(item->>'icon','');
    v_ingredient_id:=nullif(item->>'ingredientId','')::uuid;
    if v_name is null or char_length(v_name)>100 or v_grams<0 or v_grams>10000 or v_days<0 or v_days>365
      or not exists (select 1 from public.categories c where c.id=v_category_id)
      or (v_icon is not null and v_icon !~ '^(tomato|tofu|mushroom|kangkung|eggs|chicken|carrot|cabbage)\.webp$')
      or char_length(coalesce(item->>'originalDescription',''))>200 or char_length(coalesce(item->>'quantityDescription',''))>80
    then raise exception 'Invalid receipt item' using errcode='22023'; end if;
    if v_ingredient_id is not null and not exists (select 1 from public.ingredients i where i.id=v_ingredient_id
      and i.category_id=v_category_id and (i.is_published or i.created_by=v_user_id))
    then raise exception 'Ingredient is not available to this user or category' using errcode='42501'; end if;
    select p.id into v_existing_id from public.pantry_items p where p.user_id=v_user_id
      and ((v_ingredient_id is not null and p.ingredient_id=v_ingredient_id)
        or (p.ingredient_id is null and lower(btrim(p.name))=lower(v_name) and p.category_id=v_category_id))
      order by (p.ingredient_id=v_ingredient_id) desc nulls last,p.created_at limit 1;
    if v_existing_id is not null then
      update public.pantry_items p set grams=p.grams+v_grams,days=least(p.days,v_days),local_name=coalesce(v_local_name,p.local_name),
        ingredient_id=coalesce(v_ingredient_id,p.ingredient_id),category_id=v_category_id,
        receipt_description=nullif(btrim(item->>'originalDescription'),''),quantity_description=nullif(btrim(item->>'quantityDescription'),''),updated_at=now()
        where p.id=v_existing_id and p.user_id=v_user_id;
    else
      insert into public.pantry_items (user_id,name,local_name,grams,days,category_id,icon,ingredient_id,receipt_description,quantity_description)
      values(v_user_id,v_name,coalesce(v_local_name,v_name),v_grams,v_days,v_category_id,v_icon,v_ingredient_id,
        nullif(btrim(item->>'originalDescription'),''),nullif(btrim(item->>'quantityDescription'),''));
    end if;
    if v_ingredient_id is not null then update public.ingredients set is_published=true
      where id=v_ingredient_id and created_by=v_user_id and not is_published; end if;
    v_existing_id:=null; v_ingredient_id:=null; v_category_id:=null;
  end loop;
  return query select p.* from public.pantry_items p where p.user_id=v_user_id order by p.created_at desc;
end;
$function$;
revoke all on function public.stock_receipt_items(jsonb) from public, anon;
grant execute on function public.stock_receipt_items(jsonb) to authenticated;

create or replace function public.update_pantry_items(items jsonb)
returns void language plpgsql security invoker set search_path = '' as $function$
declare item jsonb; v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>100 then raise exception 'Invalid pantry updates' using errcode='22023'; end if;
  for item in select value from jsonb_array_elements(items) loop
    update public.pantry_items p set
      name=coalesce(item->>'name',p.name),
      local_name=coalesce(item->>'localName',p.local_name),
      grams=coalesce((item->>'grams')::numeric,p.grams),
      days=coalesce((item->>'days')::integer,p.days),
      category_id=coalesce(nullif(item->>'category_id','')::uuid,p.category_id),
      icon=coalesce(item->>'icon',p.icon), updated_at=now()
    where p.id=(item->>'id')::uuid and p.user_id=v_user_id;
    if not found then raise exception 'Pantry item not found or access denied' using errcode='42501'; end if;
  end loop;
end;
$function$;
revoke all on function public.update_pantry_items(jsonb) from public, anon;
grant execute on function public.update_pantry_items(jsonb) to authenticated;

do $seed_migration$
declare v_definition text;
begin
  select pg_catalog.pg_get_functiondef('public.seed_user_data(uuid)'::regprocedure) into v_definition;
  v_definition := replace(v_definition, '    category,', '    category_id,');
  v_definition := replace(v_definition, '''Vegetables''', '(select id from public.categories where name = ''Vegetables'')');
  v_definition := replace(v_definition, '''Protein''', '(select id from public.categories where name = ''Protein'')');
  v_definition := replace(v_definition, '''Pantry''', '(select id from public.categories where name = ''Pantry'')');
  execute v_definition;
end;
$seed_migration$;

alter table public.pantry_items drop column category;
alter table public.ingredients drop column category;
