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
