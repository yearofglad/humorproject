begin;
alter table public.profiles add column is_banned boolean not null default false;

create policy "Banned profiles are unavailable to their sessions" on public.profiles as restrictive
for select to authenticated using(not is_banned);

create policy "Banned members cannot edit profiles" on public.profiles as restrictive
for update to authenticated using(not is_banned) with check(not is_banned);

-- Apply to existing browser access paths without replacing their ownership rules.
do $$
declare target text;
begin
 foreach target in array array['images','captions','generations','caption_votes'] loop
  execute format('create policy "Banned members have no access" on public.%I as restrictive for all to authenticated
    using(exists(select 1 from public.profiles where id=(select auth.uid()) and not is_banned))
    with check(exists(select 1 from public.profiles where id=(select auth.uid()) and not is_banned))',target);
 end loop;
end $$;
create policy "Banned members have no storage access" on storage.objects as restrictive
for all to authenticated
using(exists(select 1 from public.profiles where id=(select auth.uid()) and not is_banned))
with check(exists(select 1 from public.profiles where id=(select auth.uid()) and not is_banned));

create function humor_private.guard_member_activity() returns trigger
language plpgsql security invoker set search_path='' as $$
declare actor uuid; blocked boolean;
begin
 if tg_table_name='captions' then
  select user_id into actor from public.generations where id=new.generation_id;
 else
  actor:=nullif(to_jsonb(new)->>tg_argv[0],'')::uuid;
 end if;
 if actor is not null then
  select is_banned into blocked from public.profiles where id=actor for share;
  if blocked then
   if tg_table_name in('generations','studio_runs') and tg_op='UPDATE' and to_jsonb(new)->>'status'='failed' then return new; end if;
   raise exception 'ACCOUNT_BANNED';
  end if;
 end if;
 return new;
end $$;
revoke all on function humor_private.guard_member_activity() from public,anon,authenticated;

create trigger ban_guard before insert or update on public.generations for each row execute function humor_private.guard_member_activity('user_id');
create trigger ban_guard before insert or update on public.caption_votes for each row execute function humor_private.guard_member_activity('user_id');
create trigger ban_guard before insert or update on public.caption_matchup_votes for each row execute function humor_private.guard_member_activity('user_id');
create trigger ban_guard before insert or update on public.weekly_challenge_entries for each row execute function humor_private.guard_member_activity('user_id');
create trigger ban_guard before insert or update on public.weekly_challenge_votes for each row execute function humor_private.guard_member_activity('user_id');
create trigger ban_guard before insert on public.images for each row execute function humor_private.guard_member_activity('owner_id');
create trigger ban_guard before insert on public.captions for each row execute function humor_private.guard_member_activity('user_id');
create trigger ban_guard before insert on public.admin_catalog_events for each row execute function humor_private.guard_member_activity('actor_id');
create trigger ban_guard before insert on public.admin_media_events for each row execute function humor_private.guard_member_activity('actor_id');
create trigger ban_guard before insert or update on public.studio_runs for each row execute function humor_private.guard_member_activity('actor_id');

create function public.admin_set_member_ban(p_actor uuid,p_target uuid,p_banned boolean) returns boolean
language plpgsql security invoker set search_path='' as $$
declare old_value boolean;
begin
 if p_banned is null or p_actor is null or p_target is null then raise exception 'INVALID_REQUEST'; end if;
 -- Serialize competing bans so two administrators cannot lock each other out.
 perform 1 from public.profiles where id in(p_actor,p_target) order by id for update;
 if not exists(select 1 from public.profiles where id=p_actor and is_superadmin and not is_banned) then raise exception 'FORBIDDEN'; end if;
 if p_actor=p_target and p_banned then raise exception 'SELF_BAN'; end if;
 select is_banned into old_value from public.profiles where id=p_target;
 if not found then raise exception 'MEMBER_NOT_FOUND'; end if;
 if old_value=p_banned then return p_banned; end if;
 update public.profiles set is_banned=p_banned,updated_at=now() where id=p_target;
 insert into public.admin_catalog_events(actor_id,entity,action,record_id,before_data,after_data)
 values(p_actor,'member_bans','update',p_target,jsonb_build_object('is_banned',old_value),jsonb_build_object('is_banned',p_banned));
 return p_banned;
end $$;
revoke all on function public.admin_set_member_ban(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.admin_set_member_ban(uuid,uuid,boolean) to service_role;
commit;
