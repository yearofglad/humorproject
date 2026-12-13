begin;
alter table public.profiles
  add column bio text not null default '' check (char_length(bio) <= 160);
grant update (bio) on public.profiles to authenticated;
commit;
