begin;
create table public.caption_matchup_votes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  caption_a uuid not null references public.captions(id) on delete cascade,
  caption_b uuid not null references public.captions(id) on delete cascade,
  winner_id uuid not null references public.captions(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (user_id, caption_a, caption_b),
  check (caption_a < caption_b),
  check (winner_id = caption_a or winner_id = caption_b)
);
alter table public.caption_matchup_votes enable row level security;
revoke all on public.caption_matchup_votes from public, anon, authenticated;
grant select, insert, update on public.caption_matchup_votes to service_role;
create index caption_matchup_pair_idx on public.caption_matchup_votes(caption_a, caption_b, winner_id);

-- Server-only aggregate: never expose another person's individual ratings.
create function public.social_taste_twins(p_user uuid)
returns table(user_id uuid, agreed bigint, shared bigint)
language sql stable security invoker set search_path = '' as $$
  with own as (
    select v.caption_id, v.value from public.caption_votes v
    join public.captions c on c.id=v.caption_id and c.is_listed
    join public.images i on i.id=c.image_id and i.is_published
    where v.user_id=p_user
    order by v.created_at desc, v.caption_id limit 200
  )
  select v.user_id, count(*) filter(where v.value=o.value) as agreed, count(*) as shared
  from own o join public.caption_votes v on v.caption_id=o.caption_id and v.user_id<>p_user
  group by v.user_id
  having count(*)>=3 and count(*) filter(where v.value=o.value)::numeric/count(*)>=0.7
  order by count(*) filter(where v.value=o.value)::numeric/count(*) desc, count(*) desc, v.user_id
  limit 3;
$$;
revoke all on function public.social_taste_twins(uuid) from public, anon, authenticated;
grant execute on function public.social_taste_twins(uuid) to service_role;
commit;
