-- ACC-04 private collection REVIEW CANDIDATE. Apply only after the exact batch A
-- candidate in a disposable stack. No hosted installation, ledger or flags.
begin;
alter table public.cat_account_items add column private_render jsonb;
alter table public.cat_account_items add constraint cat_account_private_render_check check (
 (gallery_public_id is not null and private_render is null) or
 (gallery_public_id is null and private_render is not null and jsonb_typeof(private_render)='object'
  and coalesce(private_render->>'renderer','')='catlab-2d-v1'
  and coalesce(private_render->>'pigment','') in ('natural','flat')
  and jsonb_typeof(private_render->'pearls') is not distinct from 'boolean'
  and (private_render - array['renderer','pigment','pearls'])='{}'::jsonb)
);
-- Request receipts are bounded by explicit writes, not by individual strokes.
-- Keep receipts append-only; the snapshot itself is stored once on the item.
create table public.cat_account_private_requests (
 owner_user_id uuid not null,
 request_id uuid not null,
 item_id uuid not null,
 input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 result_seq integer not null check(result_seq>0),
 operation text not null check(operation in ('save','import','update')),
 created_at timestamptz not null default now(),
 primary key(owner_user_id,request_id),
 foreign key(item_id,owner_user_id) references public.cat_account_items(id,owner_user_id) on delete restrict
);
alter table public.cat_account_private_requests enable row level security;
revoke all on public.cat_account_private_requests from public,anon,authenticated,service_role;
grant select,insert on public.cat_account_private_requests to service_role;
-- Narrow column grants only; never give service_role UPDATE on owner or gallery FK here.
grant update(private_design,private_design_hash,private_render,name,seq,updated_at) on public.cat_account_items to service_role;
create index cat_account_private_page_idx on public.cat_account_items(owner_user_id,created_at desc,id desc) where gallery_public_id is null;

create function public.cat_account_private_write(p_actor uuid,p_session uuid,p_request uuid,p_operation text,p_item uuid,p_expected integer,p_name text,p_design jsonb,p_design_hash text,p_render jsonb,p_input_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.cat_account_items%rowtype; prior public.cat_account_private_requests%rowtype;
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if pg_catalog.current_setting('transaction_isolation')<>'read committed' then raise exception 'account_isolation_required';end if;
 if p_request is null or coalesce(p_operation,'') not in ('save','import','update')
 or (p_operation='update' and (p_item is null or p_expected is null or p_expected<1 or p_expected>=2147483647))
 or (p_operation<>'update' and (p_item is not null or p_expected is not null))
 or p_name is null or char_length(p_name) not between 1 and 40 or btrim(p_name)=''
 or p_design is null or jsonb_typeof(p_design)<>'object'
 or coalesce(p_design->>'format','')<>'MILUBANBAN-CAT-DESIGN-V4' or p_design->'version' is distinct from '4'::jsonb
 or coalesce(p_design_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_input_hash,'') !~ '^[0-9a-f]{64}$'
 or p_render is null or jsonb_typeof(p_render)<>'object' or coalesce(p_render->>'renderer','')<>'catlab-2d-v1'
 or coalesce(p_render->>'pigment','') not in ('natural','flat')
 or jsonb_typeof(p_render->'pearls') is distinct from 'boolean'
 or (p_render-array['renderer','pigment','pearls'])<>'{}'::jsonb
 then raise exception 'invalid_submission';end if;
 if octet_length(p_design::text)>950000 then raise exception 'design_too_large';end if;
 -- Serialize the per-owner quota and private request idempotency. Independent from
 -- the gallery per-work guard. Future member submission must acquire this owner
 -- lock before any item row lock, and keep the same ordering.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,20261212));
 select * into prior from public.cat_account_private_requests where owner_user_id=p_actor and request_id=p_request;
 if found then
  if prior.input_hash is distinct from p_input_hash or prior.operation is distinct from p_operation
    or (p_operation='update' and prior.item_id is distinct from p_item) then raise exception 'request_conflict';end if;
  return jsonb_build_object('itemId',prior.item_id,'seq',prior.result_seq,'status','already_saved');
 end if;
 if exists(select 1 from public.cat_account_items where owner_user_id=p_actor and request_id=p_request)
 or exists(select 1 from public.cat_account_claim_events where actor_id=p_actor and request_id=p_request) then raise exception 'request_conflict';end if;
 if p_operation='update' then
  select * into item from public.cat_account_items where id=p_item and owner_user_id=p_actor and gallery_public_id is null for update;
  if not found then raise exception 'not_found';end if;
  if item.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  update public.cat_account_items set private_design=p_design,private_design_hash=p_design_hash,private_render=p_render,
   name=p_name,seq=seq+1,updated_at=clock_timestamp() where id=item.id returning * into item;
 else
  if (select count(*) from public.cat_account_items where owner_user_id=p_actor and gallery_public_id is null)>=30 then raise exception 'collection_full';end if;
  insert into public.cat_account_items(owner_user_id,private_design,private_design_hash,private_render,name,request_id)
   values(p_actor,p_design,p_design_hash,p_render,p_name,p_request) returning * into item;
 end if;
 insert into public.cat_account_private_requests(owner_user_id,request_id,item_id,input_hash,result_seq,operation)
 values(p_actor,p_request,item.id,p_input_hash,item.seq,p_operation);
 return jsonb_build_object('itemId',item.id,'seq',item.seq,'status','saved');
end $$;

-- Immutable creation-order cursor (not updated_at): edits do not move rows between
-- pages mid-traversal. Only 12 metadata rows plus one lookahead; never V4 in list.
create function public.cat_account_private_list(p_actor uuid,p_session uuid,p_before timestamptz,p_before_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare items jsonb; has_more boolean;
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'invalid_submission';end if;
 with page as (
  select id,name,seq,created_at,updated_at from public.cat_account_items
   where owner_user_id=p_actor and gallery_public_id is null
   and (p_before is null or (created_at,id)<(p_before,p_before_id))
   order by created_at desc,id desc limit 13
 ), visible as (select * from page order by created_at desc,id desc limit 12)
 select coalesce((select jsonb_agg(jsonb_build_object('itemId',v.id,'name',v.name,'seq',v.seq,'createdAt',v.created_at,'updatedAt',v.updated_at,'status','private') order by v.created_at desc,v.id desc) from visible v),'[]'::jsonb),
  (select count(*)>12 from page) into items,has_more;
 return jsonb_build_object('items',items,'hasMore',has_more);
end $$;

create function public.cat_account_private_detail(p_actor uuid,p_session uuid,p_item uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.cat_account_items%rowtype;
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 select * into item from public.cat_account_items where id=p_item and owner_user_id=p_actor and gallery_public_id is null;
 if not found then raise exception 'not_found';end if;
 return jsonb_build_object('itemId',item.id,'name',item.name,'seq',item.seq,'design',item.private_design,
 'designHash',item.private_design_hash,'render',item.private_render,'createdAt',item.created_at,'updatedAt',item.updated_at,'status','private');
end $$;

revoke all on function public.cat_account_private_write(uuid,uuid,uuid,text,uuid,integer,text,jsonb,text,jsonb,text),
 public.cat_account_private_list(uuid,uuid,timestamptz,uuid),public.cat_account_private_detail(uuid,uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.cat_account_private_write(uuid,uuid,uuid,text,uuid,integer,text,jsonb,text,jsonb,text),
 public.cat_account_private_list(uuid,uuid,timestamptz,uuid),public.cat_account_private_detail(uuid,uuid,uuid)
 to service_role;
commit;
