begin;
alter table public.weekly_challenges
  add column id uuid not null default gen_random_uuid() unique,
  add column closed_at timestamptz check(closed_at is null or closed_at between starts_at and ends_at);
grant update(image_id,closed_at) on public.weekly_challenges to service_role;

create function public.admin_manage_weekly_challenge(p_actor uuid,p_action text,p_week date,p_image uuid default null)
returns date language plpgsql security invoker set search_path='' as $$
declare old_row public.weekly_challenges; new_row public.weekly_challenges; monday date; created boolean:=false;
begin
 if not exists(select 1 from public.profiles where id=p_actor and is_superadmin) then raise exception 'FORBIDDEN'; end if;
 if p_week is null or extract(isodow from p_week)<>1 then raise exception 'MONDAY_REQUIRED'; end if;
 monday:=date_trunc('week',now() at time zone 'America/New_York')::date;
 if p_action='schedule' then
  if p_week<monday then raise exception 'PAST_CHALLENGE'; end if;
  if not exists(select 1 from public.images where id=p_image and is_published and owner_id is null and storage_path is null
    and url in('/photos/butler.webp','/photos/central-park.webp','/photos/dorm.webp','/photos/pizza.webp','/photos/subway.webp')) then raise exception 'INVALID_PHOTO'; end if;
  insert into public.weekly_challenges(week_start,image_id) values(p_week,p_image) on conflict do nothing returning * into new_row;
  created:=found;
  select * into old_row from public.weekly_challenges where week_start=p_week for update;
  if old_row.closed_at is not null or exists(select 1 from public.generations where challenge_week=p_week)
    or exists(select 1 from public.weekly_challenge_entries where week_start=p_week) then raise exception 'PHOTO_LOCKED'; end if;
  update public.weekly_challenges set image_id=p_image where week_start=p_week returning * into new_row;
 elsif p_action='close' then
  select * into old_row from public.weekly_challenges where week_start=p_week for update;
  if not found or now()<old_row.starts_at then raise exception 'CHALLENGE_NOT_OPEN'; end if;
  if old_row.closed_at is not null then return p_week; end if;
  update public.weekly_challenges set closed_at=least(now(),ends_at) where week_start=p_week returning * into new_row;
 else raise exception 'INVALID_ACTION';
 end if;
 insert into public.admin_catalog_events(actor_id,entity,action,record_id,before_data,after_data)
 values(p_actor,'weekly_challenges',case when created then 'create' else 'update' end,new_row.id,case when created then null else to_jsonb(old_row) end,to_jsonb(new_row));
 return p_week;
end $$;
revoke all on function public.admin_manage_weekly_challenge(uuid,text,date,uuid) from public,anon,authenticated;
grant execute on function public.admin_manage_weekly_challenge(uuid,text,date,uuid) to service_role;

create or replace function public.rate_weekly_entry(p_actor uuid,p_caption uuid,p_value smallint) returns smallint
language plpgsql security invoker set search_path='' as $$
declare challenge public.weekly_challenges; entry public.weekly_challenge_entries;
begin
 if p_value is null or p_value not in(-1,1) or p_actor is null then raise exception 'INVALID_VOTE'; end if;
 select * into entry from public.weekly_challenge_entries where caption_id=p_caption;
 if not found then raise exception 'ENTRY_NOT_FOUND'; end if;
 select * into challenge from public.weekly_challenges where week_start=entry.week_start for share;
 if now()<challenge.starts_at or now()>=coalesce(challenge.closed_at,challenge.ends_at) then raise exception 'CHALLENGE_CLOSED'; end if;
 if entry.user_id=p_actor then raise exception 'OWN_CHALLENGE_ENTRY'; end if;
 if not exists(select 1 from public.captions c join public.images i on i.id=c.image_id
  where c.id=p_caption and c.is_listed and i.is_published) then raise exception 'ENTRY_NOT_FOUND'; end if;
 insert into public.weekly_challenge_votes(caption_id,user_id,value) values(p_caption,p_actor,p_value)
 on conflict(caption_id,user_id) do update set value=excluded.value;
 -- Keep gallery ratings and saved captions in sync, without using editable browser votes for challenge rankings.
 insert into public.caption_votes(caption_id,user_id,value) values(p_caption,p_actor,p_value)
 on conflict(caption_id,user_id) do update set value=excluded.value;
 return p_value;
end $$;
revoke all on function public.rate_weekly_entry(uuid,uuid,smallint) from public,anon,authenticated;
grant execute on function public.rate_weekly_entry(uuid,uuid,smallint) to service_role;

create or replace function public.manage_generated_draft(p_actor uuid,p_generation uuid,p_caption text,p_publish boolean)
returns uuid language plpgsql security invoker set search_path='' as $$
declare g public.generations; result uuid; challenge public.weekly_challenges;
begin
 select * into g from public.generations where id=p_generation and user_id=p_actor for update;
 if not found then raise exception 'DRAFT_NOT_FOUND'; end if;
 if p_publish and g.status='complete' then
  select id into result from public.captions where generation_id=g.id;
  if result is not null then return result; end if;
 end if;
 if g.status<>'ready' then raise exception 'DRAFT_NOT_READY'; end if;
 if char_length(btrim(coalesce(p_caption,''))) not between 1 and 240 then raise exception 'INVALID_CAPTION'; end if;
 if not p_publish then
  update public.generations set draft_caption=btrim(p_caption),draft_updated_at=now() where id=g.id;
  return g.id;
 end if;
 if g.challenge_week is not null then
  select * into challenge from public.weekly_challenges where week_start=g.challenge_week for share;
  if not found or now()<challenge.starts_at or now()>=coalesce(challenge.closed_at,challenge.ends_at) then raise exception 'CHALLENGE_CLOSED'; end if;
  if g.image_id is distinct from challenge.image_id or not exists(select 1 from public.images where id=challenge.image_id and is_published) then raise exception 'INVALID_IMAGE'; end if;
  if exists(select 1 from public.weekly_challenge_entries where week_start=g.challenge_week and user_id=p_actor) then raise exception 'CHALLENGE_ALREADY_ENTERED'; end if;
 else
  update public.images set description=g.image_description,is_published=true where id=g.image_id and owner_id=p_actor;
  if not found then raise exception 'INVALID_IMAGE'; end if;
 end if;
 insert into public.captions(image_id,content,generation_id,topic,edited_by_creator)
 values(g.image_id,btrim(p_caption),g.id,g.topic,btrim(p_caption) is distinct from g.ai_caption) returning id into result;
 if g.challenge_week is not null then
  insert into public.weekly_challenge_entries(caption_id,week_start,user_id) values(result,g.challenge_week,p_actor);
 end if;
 update public.generations set status='complete',draft_caption=btrim(p_caption),draft_updated_at=now() where id=g.id;
 return result;
end $$;

commit;
