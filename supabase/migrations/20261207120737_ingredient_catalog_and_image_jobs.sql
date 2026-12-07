create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null check (char_length(btrim(canonical_name)) between 1 and 100),
  scientific_name text,
  product_identity text,
  kind text not null check (kind in ('biological', 'packaged_product')),
  local_name text,
  category text not null check (category in ('Vegetables', 'Protein', 'Pantry')),
  created_by uuid references auth.users(id) on delete set null,
  is_published boolean not null default false,
  image_path text,
  external_image_url text,
  image_attribution text,
  image_status text not null default 'pending' check (image_status in ('missing', 'pending', 'processing', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'packaged_product' or product_identity is not null),
  check (image_status <> 'ready' or image_path is not null)
);

create unique index ingredients_scientific_name_unique
  on public.ingredients (lower(btrim(scientific_name)))
  where scientific_name is not null and btrim(scientific_name) <> '';
create unique index ingredients_product_identity_unique
  on public.ingredients (lower(btrim(product_identity)))
  where kind = 'packaged_product' and product_identity is not null;
create index ingredients_canonical_name_idx on public.ingredients (lower(btrim(canonical_name)));

create table public.ingredient_aliases (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  alias text not null check (char_length(btrim(alias)) between 1 and 100),
  language text not null default 'und' check (char_length(language) between 2 and 12),
  normalized_alias text generated always as (lower(btrim(alias))) stored,
  created_at timestamptz not null default now()
);
create unique index ingredient_aliases_normalized_unique on public.ingredient_aliases (normalized_alias);
create index ingredient_aliases_ingredient_idx on public.ingredient_aliases (ingredient_id);

alter table public.pantry_items add column ingredient_id uuid references public.ingredients(id) on delete set null;
create index pantry_items_ingredient_id_idx on public.pantry_items (ingredient_id);

create table public.ingredient_image_jobs (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'processing', 'completed', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index ingredient_image_jobs_one_active on public.ingredient_image_jobs (ingredient_id) where status in ('queued', 'processing');
create index ingredient_image_jobs_claim_idx on public.ingredient_image_jobs (available_at, created_at) where status = 'queued';

alter table public.ingredients enable row level security;
alter table public.ingredient_aliases enable row level security;
alter table public.ingredient_image_jobs enable row level security;
create policy "Signed-in users can read published or own ingredient suggestions"
  on public.ingredients for select to authenticated using (is_published or created_by = (select auth.uid()));
create policy "Signed-in users can read aliases of visible ingredients"
  on public.ingredient_aliases for select to authenticated using (exists (
    select 1 from public.ingredients i where i.id = ingredient_id
      and (i.is_published or i.created_by = (select auth.uid()))
  ));
grant select on public.ingredients, public.ingredient_aliases to authenticated;
revoke all on public.ingredient_image_jobs from anon, authenticated;

create or replace function public.resolve_ingredient(
  p_canonical_name text, p_local_name text, p_scientific_name text,
  p_product_identity text, p_kind text, p_category text, p_aliases jsonb
) returns public.ingredients language plpgsql security definer set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_ingredient public.ingredients;
  v_alias jsonb;
  v_alias_name text;
  v_alias_language text;
begin
  if v_user_id is null then raise exception 'Unauthorized' using errcode = '28000'; end if;
  if p_canonical_name is null or char_length(btrim(p_canonical_name)) not between 1 and 100
    or p_kind not in ('biological', 'packaged_product')
    or p_category not in ('Vegetables', 'Protein', 'Pantry')
    or (p_kind = 'packaged_product' and nullif(btrim(p_product_identity), '') is null)
    or (p_aliases is not null and (jsonb_typeof(p_aliases) <> 'array' or jsonb_array_length(p_aliases) > 20))
  then raise exception 'Invalid ingredient data' using errcode = '22023'; end if;

  select i.* into v_ingredient from public.ingredients i
  where (p_scientific_name is not null and i.scientific_name is not null
       and lower(btrim(i.scientific_name)) = lower(btrim(p_scientific_name)))
     or (p_kind = 'packaged_product' and i.kind = p_kind
       and lower(btrim(i.product_identity)) = lower(btrim(p_product_identity)))
     or lower(btrim(i.canonical_name)) = lower(btrim(p_canonical_name))
     or exists (select 1 from public.ingredient_aliases a where a.ingredient_id = i.id
       and a.normalized_alias = lower(btrim(p_canonical_name)))
  order by i.is_published desc, (i.created_by = v_user_id) desc, i.created_at asc limit 1;

  if v_ingredient.id is null then
    insert into public.ingredients (canonical_name, scientific_name, product_identity, kind, local_name, category, created_by, image_status)
    values (btrim(p_canonical_name), nullif(btrim(p_scientific_name), ''), nullif(btrim(p_product_identity), ''),
      p_kind, nullif(btrim(p_local_name), ''), p_category, v_user_id, 'pending') returning * into v_ingredient;
    insert into public.ingredient_image_jobs (ingredient_id) values (v_ingredient.id)
    on conflict (ingredient_id) where status in ('queued', 'processing') do nothing;
  end if;

  if p_aliases is not null then
    for v_alias in select value from jsonb_array_elements(p_aliases) loop
      v_alias_name := nullif(btrim(v_alias->>'name'), '');
      v_alias_language := coalesce(nullif(btrim(v_alias->>'language'), ''), 'und');
      if v_alias_name is not null and char_length(v_alias_name) <= 100 and char_length(v_alias_language) between 2 and 12 then
        insert into public.ingredient_aliases (ingredient_id, alias, language) values (v_ingredient.id, v_alias_name, v_alias_language)
        on conflict (normalized_alias) do nothing;
      end if;
    end loop;
  end if;
  for v_alias_name, v_alias_language in
    select btrim(p_canonical_name), 'en'
    union all select nullif(btrim(p_local_name), ''), 'ms' where nullif(btrim(p_local_name), '') is not null
  loop
    insert into public.ingredient_aliases (ingredient_id, alias, language) values (v_ingredient.id, v_alias_name, v_alias_language)
    on conflict (normalized_alias) do nothing;
  end loop;
  return v_ingredient;
end;
$function$;
revoke all on function public.resolve_ingredient(text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.resolve_ingredient(text, text, text, text, text, text, jsonb) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ingredient-images', 'ingredient-images', true, 5242880, array['image/webp']) on conflict (id) do nothing;
