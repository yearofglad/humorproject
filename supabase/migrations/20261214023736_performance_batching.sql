begin;
create index caption_reports_live_caption_idx on public.caption_reports(caption_id) where caption_id is not null;

create function public.member_activity_stats(p_users uuid[])
returns table (
 user_id uuid, is_banned boolean, entries_count bigint, ratings_count bigint, picks_count bigint,
 weekly_entries bigint, weekly_ratings bigint, weekly_picks bigint, published_captions bigint, received_likes bigint
) language plpgsql stable security invoker set search_path='' as $$
begin
 if coalesce(cardinality(p_users),0)>100 then raise exception 'BATCH_TOO_LARGE'; end if;
 return query
 with week as (
  select date_trunc('week',now() at time zone 'America/New_York')::date as monday
 ), bounds as (
  select monday,monday::timestamp at time zone 'America/New_York' as starts,
   (monday+7)::timestamp at time zone 'America/New_York' as ends from week
 )
 select p.id,p.is_banned,e.total,v.total,m.total,e.this_week,v.this_week,m.this_week,c.total,l.total
 from public.profiles p cross join bounds b
 cross join lateral (
  select count(*) as total,count(*) filter(where x.week_start=b.monday) as this_week
  from public.weekly_challenge_entries x where x.user_id=p.id
 ) e
 cross join lateral (
  select count(*) as total,count(*) filter(where x.created_at>=b.starts and x.created_at<b.ends) as this_week
  from public.caption_votes x where x.user_id=p.id
 ) v
 cross join lateral (
  select count(*) as total,count(*) filter(where x.updated_at>=b.starts and x.updated_at<b.ends) as this_week
  from public.caption_matchup_votes x where x.user_id=p.id
 ) m
 cross join lateral (
  select count(*) as total from public.generations g
  join public.captions x on x.generation_id=g.id and x.is_listed
  join public.images i on i.id=x.image_id and i.is_published where g.user_id=p.id
 ) c
 cross join lateral (
  select count(*) as total from public.generations g
  join public.captions x on x.generation_id=g.id and x.is_listed
  join public.images i on i.id=x.image_id and i.is_published
  join public.caption_votes r on r.caption_id=x.id and r.value=1 and r.user_id<>p.id
  where g.user_id=p.id
 ) l
 where p.id=any(p_users);
end $$;
revoke all on function public.member_activity_stats(uuid[]) from public,anon,authenticated;
grant execute on function public.member_activity_stats(uuid[]) to service_role;
commit;
