drop index public.ingredients_scientific_name_unique;
create unique index ingredients_scientific_name_unique on public.ingredients (lower(btrim(scientific_name)))
  where is_published and scientific_name is not null and btrim(scientific_name) <> '';
drop index public.ingredients_product_identity_unique;
create unique index ingredients_product_identity_unique on public.ingredients (lower(btrim(product_identity)))
  where is_published and kind = 'packaged_product' and product_identity is not null;

create or replace function public.resolve_ingredient(
  p_canonical_name text, p_local_name text, p_scientific_name text,
  p_product_identity text, p_kind text, p_category text, p_aliases jsonb
) returns public.ingredients language plpgsql security definer set search_path = '' as $function$
declare
  v_user_id uuid := auth.uid(); v_ingredient public.ingredients; v_alias jsonb;
  v_alias_name text; v_alias_language text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if p_canonical_name is null or char_length(btrim(p_canonical_name)) not between 1 and 100
    or p_kind not in ('biological', 'packaged_product') or p_category not in ('Vegetables', 'Protein', 'Pantry')
    or (p_kind = 'packaged_product' and nullif(btrim(p_product_identity), '') is null)
    or (p_aliases is not null and (jsonb_typeof(p_aliases) <> 'array' or jsonb_array_length(p_aliases) > 20))
  then raise exception 'Invalid ingredient data' using errcode = '22023'; end if;

  select i.* into v_ingredient from public.ingredients i where (i.is_published or i.created_by = v_user_id)
    and ((p_scientific_name is not null and i.scientific_name is not null and lower(btrim(i.scientific_name)) = lower(btrim(p_scientific_name)))
      or (p_kind = 'packaged_product' and i.kind = p_kind and lower(btrim(i.product_identity)) = lower(btrim(p_product_identity)))
      or lower(btrim(i.canonical_name)) = lower(btrim(p_canonical_name))
      or exists (select 1 from public.ingredient_aliases a where a.ingredient_id = i.id and a.normalized_alias = lower(btrim(p_canonical_name))))
  order by i.is_published desc, (i.created_by = v_user_id) desc, i.created_at asc limit 1;

  if v_ingredient.id is null then
    insert into public.ingredients (canonical_name,scientific_name,product_identity,kind,local_name,category,created_by,image_status)
    values (btrim(p_canonical_name),case when p_kind='biological' then nullif(btrim(p_scientific_name),'') else null end,
      nullif(btrim(p_product_identity),''),p_kind,nullif(btrim(p_local_name),''),p_category,v_user_id,'pending') returning * into v_ingredient;
    insert into public.ingredient_image_jobs (ingredient_id) values (v_ingredient.id)
      on conflict (ingredient_id) where status in ('queued','processing') do nothing;
  end if;

  if p_aliases is not null then
    for v_alias in select value from jsonb_array_elements(p_aliases) loop
      v_alias_name := nullif(btrim(v_alias->>'name'),'');
      v_alias_language := coalesce(nullif(btrim(v_alias->>'language'),''),'und');
      if v_alias_name is not null and char_length(v_alias_name)<=100 and char_length(v_alias_language) between 2 and 12 then
        insert into public.ingredient_aliases (ingredient_id,alias,language) values (v_ingredient.id,v_alias_name,v_alias_language)
          on conflict (normalized_alias) do nothing;
      end if;
    end loop;
  end if;
  for v_alias_name,v_alias_language in
    select btrim(p_canonical_name),'en' union all select nullif(btrim(p_local_name),''),'ms' where nullif(btrim(p_local_name),'') is not null
  loop
    insert into public.ingredient_aliases (ingredient_id,alias,language) values (v_ingredient.id,v_alias_name,v_alias_language)
      on conflict (normalized_alias) do nothing;
  end loop;
  return v_ingredient;
end;
$function$;
revoke all on function public.resolve_ingredient(text,text,text,text,text,text,jsonb) from public, anon;
grant execute on function public.resolve_ingredient(text,text,text,text,text,text,jsonb) to authenticated;
