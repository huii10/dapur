create or replace function public.claim_ingredient_image_jobs(p_limit integer default 5)
returns table (job_id uuid, ingredient_id uuid, canonical_name text, scientific_name text, kind text, product_identity text, attempt integer)
language plpgsql security definer set search_path = '' as $function$
begin
  update public.ingredient_image_jobs j
  set status = case when j.attempts >= j.max_attempts then 'failed' else 'queued' end,
      locked_at = null, available_at = case when j.attempts >= j.max_attempts then j.available_at else now() end, updated_at = now()
  where j.status = 'processing' and j.locked_at < now() - interval '10 minutes';
  return query
  with picked as (
    select j.id from public.ingredient_image_jobs j where j.status = 'queued'
      and j.available_at <= now() and j.attempts < j.max_attempts
    order by j.available_at, j.created_at for update skip locked limit greatest(1, least(coalesce(p_limit, 5), 5))
  ), claimed as (
    update public.ingredient_image_jobs j set status = 'processing', attempts = j.attempts + 1, locked_at = now(), updated_at = now()
    from picked where j.id = picked.id returning j.id, j.ingredient_id, j.attempts
  )
  select c.id, i.id, i.canonical_name, i.scientific_name, i.kind, i.product_identity, c.attempts
  from claimed c join public.ingredients i on i.id = c.ingredient_id;
end;
$function$;
revoke all on function public.claim_ingredient_image_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_ingredient_image_jobs(integer) to service_role;
