begin;
create table public.weekly_challenges (
  week_start date primary key check(extract(isodow from week_start)=1),
  image_id uuid not null references public.images(id),
  starts_at timestamptz generated always as (week_start::timestamp at time zone 'America/New_York') stored,
  ends_at timestamptz generated always as ((week_start+7)::timestamp at time zone 'America/New_York') stored
);
create index weekly_challenges_image_idx on public.weekly_challenges(image_id);
alter table public.weekly_challenges enable row level security;
revoke all on public.weekly_challenges from public,anon,authenticated;
grant select,insert on public.weekly_challenges to service_role;
alter table public.generations add column challenge_week date references public.weekly_challenges(week_start);
create index generations_challenge_idx on public.generations(challenge_week,user_id,status) where challenge_week is not null;
create table public.weekly_challenge_entries (
  caption_id uuid primary key references public.captions(id) on delete cascade,
  week_start date not null references public.weekly_challenges(week_start),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(week_start,user_id)
);
create index weekly_entries_user_idx on public.weekly_challenge_entries(user_id);
alter table public.weekly_challenge_entries enable row level security;
revoke all on public.weekly_challenge_entries from public,anon,authenticated;
grant select,insert on public.weekly_challenge_entries to service_role;
create table public.weekly_challenge_votes (
  caption_id uuid not null references public.weekly_challenge_entries(caption_id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  value smallint not null check(value in (-1,1)),
  primary key(caption_id,user_id)
);
create index weekly_votes_user_idx on public.weekly_challenge_votes(user_id);
alter table public.weekly_challenge_votes enable row level security;
revoke all on public.weekly_challenge_votes from public,anon,authenticated;
grant select,insert,update on public.weekly_challenge_votes to service_role;

create function public.ensure_weekly_challenge() returns setof public.weekly_challenges
language plpgsql security invoker set search_path='' as $$
declare monday date; photo uuid; photo_count integer;
begin
 monday:=date_trunc('week',now() at time zone 'America/New_York')::date;
 if not exists(select 1 from public.weekly_challenges where week_start=monday) then
  select count(*) into photo_count from public.images where is_published and owner_id is null and storage_path is null
   and url in('/photos/butler.webp','/photos/central-park.webp','/photos/dorm.webp','/photos/pizza.webp','/photos/subway.webp');
  if photo_count=0 then raise exception 'CHALLENGE_PHOTO_UNAVAILABLE'; end if;
  select id into photo from public.images where is_published and owner_id is null and storage_path is null
   and url in('/photos/butler.webp','/photos/central-park.webp','/photos/dorm.webp','/photos/pizza.webp','/photos/subway.webp')
   order by url,id offset mod(mod((monday-date '2026-01-05')/7,photo_count)+photo_count,photo_count) limit 1;
  insert into public.weekly_challenges(week_start,image_id) values(monday,photo) on conflict do nothing;
 end if;
 return query select * from public.weekly_challenges where week_start=monday;
end $$;
revoke all on function public.ensure_weekly_challenge() from public,anon,authenticated;
grant execute on function public.ensure_weekly_challenge() to service_role;

create function public.weekly_challenge_rankings(p_week date)
returns table(caption_id uuid,user_id uuid,likes bigint,place bigint,total bigint)
language sql stable security invoker set search_path='' as $$
 with scores as (
  select e.caption_id,e.user_id,e.created_at,count(v.user_id) filter(where v.value=1) as likes
  from public.weekly_challenge_entries e
  join public.captions c on c.id=e.caption_id and c.is_listed
  join public.images i on i.id=c.image_id and i.is_published
  left join public.weekly_challenge_votes v on v.caption_id=e.caption_id
  where e.week_start=p_week group by e.caption_id,e.user_id,e.created_at
 )
 select s.caption_id,s.user_id,s.likes,row_number() over(order by s.likes desc,s.created_at,s.caption_id),count(*) over()
 from scores s order by s.likes desc,s.created_at,s.caption_id;
$$;
revoke all on function public.weekly_challenge_rankings(date) from public,anon,authenticated;
grant execute on function public.weekly_challenge_rankings(date) to service_role;

create function public.rate_weekly_entry(p_actor uuid,p_caption uuid,p_value smallint) returns smallint
language plpgsql security invoker set search_path='' as $$
declare challenge public.weekly_challenges; entry public.weekly_challenge_entries;
begin
 if p_value is null or p_value not in(-1,1) or p_actor is null then raise exception 'INVALID_VOTE'; end if;
 select * into entry from public.weekly_challenge_entries where caption_id=p_caption;
 if not found then raise exception 'ENTRY_NOT_FOUND'; end if;
 select * into challenge from public.weekly_challenges where week_start=entry.week_start;
 if now()<challenge.starts_at or now()>=challenge.ends_at then raise exception 'CHALLENGE_CLOSED'; end if;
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

create or replace function public.save_generated_draft(p_generation uuid,p_caption text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare g public.generations;
begin
 select * into g from public.generations where id=p_generation for update;
 if not found or g.status<>'pending' or g.image_description is null or g.caption_prompt is null then raise exception 'INVALID_GENERATION'; end if;
 if char_length(btrim(coalesce(p_caption,''))) not between 1 and 240 then raise exception 'INVALID_CAPTION'; end if;
 if g.challenge_week is not null then
  if not exists(select 1 from public.weekly_challenges w join public.images i on i.id=w.image_id and i.is_published
   where w.week_start=g.challenge_week and w.image_id=g.image_id) then raise exception 'INVALID_IMAGE'; end if;
 else
  update public.images set description=g.image_description where id=g.image_id and owner_id=g.user_id and not is_published;
  if not found then raise exception 'INVALID_IMAGE'; end if;
 end if;
 update public.generations set ai_caption=btrim(p_caption),draft_caption=btrim(p_caption),status='ready',draft_updated_at=now() where id=g.id;
 return g.id;
end $$;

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
  select * into challenge from public.weekly_challenges where week_start=g.challenge_week;
  if not found or now()<challenge.starts_at or now()>=challenge.ends_at then raise exception 'CHALLENGE_CLOSED'; end if;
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
