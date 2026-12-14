begin;
create table public.caption_reports (
 id uuid primary key default gen_random_uuid(),
 caption_id uuid references public.captions(id) on delete set null,
 original_caption_id uuid not null,
 reporter_id uuid references public.profiles(id) on delete set null,
 poster_id uuid references public.profiles(id) on delete set null,
 poster_name text not null,
 caption_content text not null,
 image_url text not null,
 image_storage_path text,
 reason text not null check(reason in('harassment','hate','sexual','violence','privacy','spam','other')),
 details text not null default '' check(char_length(details)<=1000),
 status text not null default 'open' check(status in('open','dismissed','removed')),
 created_at timestamptz not null default now(),
 resolved_at timestamptz,
 resolved_by uuid references public.profiles(id) on delete set null,
 unique(reporter_id,original_caption_id),
 check((status='open')=(resolved_at is null))
);
create index caption_reports_queue_idx on public.caption_reports(status,created_at desc);
create index caption_reports_caption_idx on public.caption_reports(original_caption_id);
create index caption_reports_reporter_idx on public.caption_reports(reporter_id,created_at desc);
create index caption_reports_poster_idx on public.caption_reports(poster_id);
create index caption_reports_resolver_idx on public.caption_reports(resolved_by);
alter table public.caption_reports enable row level security;
revoke all on public.caption_reports from public,anon,authenticated;
grant select,insert,update on public.caption_reports to service_role;
create trigger ban_guard before insert on public.caption_reports for each row execute function humor_private.guard_member_activity('reporter_id');

create function public.submit_caption_report(p_actor uuid,p_caption uuid,p_reason text,p_details text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare caption public.captions; photo public.images; author uuid; author_name text; existing uuid; result uuid;
begin
 perform 1 from public.profiles where id=p_actor and not is_banned for share;
 if not found then raise exception 'ACCOUNT_BANNED'; end if;
 if p_reason is null or p_reason not in('harassment','hate','sexual','violence','privacy','spam','other')
  or p_details is null or char_length(p_details)>1000 or (p_reason='other' and length(btrim(p_details))=0) then raise exception 'INVALID_REPORT'; end if;
 perform pg_advisory_xact_lock(hashtextextended('report-user:'||p_actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('report-caption:'||p_caption::text,0));
 select id into existing from public.caption_reports where reporter_id=p_actor and original_caption_id=p_caption;
 if existing is not null then return existing; end if;
 if (select count(*) from public.caption_reports where reporter_id=p_actor and created_at>now()-interval '24 hours')>=10 then raise exception 'REPORT_LIMIT'; end if;
 select * into caption from public.captions where id=p_caption and is_listed for share;
 if not found then raise exception 'CAPTION_UNAVAILABLE'; end if;
 select * into photo from public.images where id=caption.image_id and is_published;
 if not found then raise exception 'CAPTION_UNAVAILABLE'; end if;
 select user_id into author from public.generations where id=caption.generation_id;
 if author is null then
  select actor_id into author from public.admin_media_events where caption_id=p_caption and action='create' order by created_at limit 1;
 end if;
 if author is not null then
  select coalesce(nullif(btrim(concat_ws(' ',first_name,last_name)),''),'Member') into author_name from public.profiles where id=author;
 else
  author_name:=case when caption.editorial_generation_id is not null then 'Editorial collection' else 'Starter example' end;
 end if;
 insert into public.caption_reports(caption_id,original_caption_id,reporter_id,poster_id,poster_name,caption_content,image_url,image_storage_path,reason,details)
 values(p_caption,p_caption,p_actor,author,author_name,caption.content,photo.url,photo.storage_path,p_reason,btrim(p_details)) returning id into result;
 return result;
end $$;
revoke all on function public.submit_caption_report(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.submit_caption_report(uuid,uuid,text,text) to service_role;

create function public.admin_resolve_caption_report(p_actor uuid,p_report uuid,p_action text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare report public.caption_reports; old_caption public.captions; target uuid; final_status text;
begin
 perform 1 from public.profiles where id=p_actor and is_superadmin and not is_banned for share;
 if not found then raise exception 'ADMIN_REQUIRED'; end if;
 if p_action is null or p_action not in('dismiss','remove') then raise exception 'INVALID_ACTION'; end if;
 select original_caption_id into target from public.caption_reports where id=p_report;
 if not found then raise exception 'REPORT_NOT_FOUND'; end if;
 perform pg_advisory_xact_lock(hashtextextended('report-caption:'||target::text,0));
 select * into report from public.caption_reports where id=p_report for update;
 if report.status='removed' or (report.status='dismissed' and p_action='dismiss') then return report.id; end if;
 if report.status<>'open' then raise exception 'REPORT_ALREADY_REVIEWED'; end if;
 if p_action='remove' and report.caption_id is not null then
  select * into old_caption from public.captions where id=report.caption_id for update;
  if found then
   if old_caption.generation_id is not null or old_caption.editorial_generation_id is not null then
    perform public.admin_manage_caption(p_actor,'delete',jsonb_build_object('id',old_caption.id));
   else
    delete from public.captions where id=old_caption.id;
    insert into public.admin_media_events(actor_id,action,caption_id,before_data,after_data)
    values(p_actor,'delete',old_caption.id,to_jsonb(old_caption),null);
   end if;
  end if;
 end if;
 final_status:=case when p_action='remove' or report.caption_id is null then 'removed' else 'dismissed' end;
 if final_status='removed' then
  update public.caption_reports set status='removed',resolved_at=now(),resolved_by=p_actor
   where original_caption_id=target and status='open';
 else
  update public.caption_reports set status='dismissed',resolved_at=now(),resolved_by=p_actor where id=p_report;
 end if;
 insert into public.admin_catalog_events(actor_id,entity,action,record_id,before_data,after_data)
 values(p_actor,'caption_reports','update',p_report,jsonb_build_object('status','open','caption_id',target),
  jsonb_build_object('status',final_status,'caption_id',target));
 return p_report;
end $$;
revoke all on function public.admin_resolve_caption_report(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.admin_resolve_caption_report(uuid,uuid,text) to service_role;
commit;
