-- COLLECTION-03/04 review candidate. Disposable stack only.
begin;
create table public.cat_account_vault (
 id uuid primary key,
 proof text not null check(proof ~ '^[0-9a-f]{64}$'),
 input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 name text, design jsonb, design_hash text, render jsonb,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '365 days'),
 state text not null default 'private' check(state in ('private','claimed','revoked')),
 owner_user_id uuid, item_id uuid,
 foreign key(item_id,owner_user_id) references public.cat_account_items(id,owner_user_id) on delete restrict,
 check((state='private' and name is not null and design is not null and design_hash is not null and render is not null and item_id is null and owner_user_id is null)
 or (state='claimed' and name is null and design is null and design_hash is null and render is null and item_id is not null and owner_user_id is not null)
 or (state='revoked' and name is null and design is null and design_hash is null and render is null and item_id is null and owner_user_id is null))
);
create table public.cat_account_vault_budget (
 day date not null, bucket text not null, kind text not null check(kind in ('create','access')),
 used integer not null check(used>0), primary key(day,bucket,kind)
);
alter table public.cat_account_vault enable row level security;
alter table public.cat_account_vault_budget enable row level security;
revoke all on public.cat_account_vault,public.cat_account_vault_budget from public,anon,authenticated,service_role;
grant select,insert on public.cat_account_vault to service_role;
grant update(state,name,design,design_hash,render,owner_user_id,item_id) on public.cat_account_vault to service_role;
grant select,insert,update,delete on public.cat_account_vault_budget to service_role;

-- Bounded daily counters; the global lock keeps bucket growth bounded.
-- Return errors rather than raise after incrementing: denied attempts count too.
create function cat_account_internal.vault_budget(p_bucket text,p_kind text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare d date:=(clock_timestamp() at time zone 'UTC')::date; g integer; n integer;
begin
 if p_bucket is null or p_bucket !~ '^[0-9a-f]{64}$' or p_kind not in ('create','access') then return false;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cat-vault-budget-v1',20261212));
 delete from public.cat_account_vault_budget where day<d;
 select used into g from public.cat_account_vault_budget where day=d and bucket='global' and kind=p_kind;
 if coalesce(g,0)>=(case when p_kind='create' then 60 else 1200 end) then return false;end if;
 insert into public.cat_account_vault_budget(day,bucket,kind,used) values(d,'global',p_kind,1)
 on conflict(day,bucket,kind) do update set used=public.cat_account_vault_budget.used+1;
 select used into n from public.cat_account_vault_budget where day=d and bucket=p_bucket and kind=p_kind;
 if coalesce(n,0)>=(case when p_kind='create' then 6 else 60 end) then return false;end if;
 insert into public.cat_account_vault_budget(day,bucket,kind,used) values(d,p_bucket,p_kind,1)
 on conflict(day,bucket,kind) do update set used=public.cat_account_vault_budget.used+1;
 return true;
end $$;
revoke all on function cat_account_internal.vault_budget(text,text) from public,anon,authenticated,service_role;
grant execute on function cat_account_internal.vault_budget(text,text) to service_role;

create function public.cat_account_vault_create(p_id uuid,p_proof text,p_bucket text,p_name text,p_design jsonb,p_design_hash text,p_render jsonb,p_input_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v public.cat_account_vault%rowtype;
begin
 if pg_catalog.current_setting('transaction_isolation')<>'read committed' then return jsonb_build_object('error','account_unavailable');end if;
 if not cat_account_internal.vault_budget(p_bucket,'create') then return jsonb_build_object('error','rate_limited');end if;
 if p_id is null or coalesce(p_proof,'') !~ '^[0-9a-f]{64}$' or coalesce(p_input_hash,'') !~ '^[0-9a-f]{64}$'
 or p_name is null or char_length(p_name) not between 1 and 40 or btrim(p_name)=''
 or coalesce(p_design->>'format','')<>'MILUBANBAN-CAT-DESIGN-V4' or p_design->'version' is distinct from '4'::jsonb
 or octet_length(p_design::text)>950000 or coalesce(p_design_hash,'') !~ '^[0-9a-f]{64}$'
 or coalesce(p_render->>'renderer','')<>'catlab-2d-v1' or coalesce(p_render->>'pigment','') not in ('natural','flat')
 or jsonb_typeof(p_render->'pearls') is distinct from 'boolean' or (p_render-array['renderer','pigment','pearls'])<>'{}'::jsonb
 then return jsonb_build_object('error','invalid_submission');end if;
 select * into v from public.cat_account_vault where id=p_id for update;
 if found then
  if v.proof<>p_proof or v.state<>'private' or v.expires_at<=now() then return jsonb_build_object('error','not_found');end if;
  if v.input_hash<>p_input_hash then return jsonb_build_object('error','request_conflict');end if;
  return jsonb_build_object('id',v.id,'status','saved','expiresAt',v.expires_at);
 end if;
 -- Hard total-row cap includes tombstones; no silent token reuse. Owner review before raising.
 if (select count(*) from public.cat_account_vault)>=1000 or (select coalesce(sum(octet_length(design::text)),0) from public.cat_account_vault where state='private')+octet_length(p_design::text)>40*1024*1024 then return jsonb_build_object('error','collection_full');end if;
 insert into public.cat_account_vault(id,proof,input_hash,name,design,design_hash,render)
 values(p_id,p_proof,p_input_hash,p_name,p_design,p_design_hash,p_render) returning * into v;
 return jsonb_build_object('id',v.id,'status','saved','expiresAt',v.expires_at);
end $$;

create function public.cat_account_vault_access(p_id uuid,p_proof text,p_bucket text,p_operation text,p_actor uuid,p_session uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v public.cat_account_vault%rowtype; item public.cat_account_items%rowtype;
begin
 if pg_catalog.current_setting('transaction_isolation')<>'read committed' then return jsonb_build_object('error','account_unavailable');end if;
 if p_operation is null or p_operation not in ('read','claim','revoke') then return jsonb_build_object('error','invalid_fields');end if;
 if p_operation='claim' then
  if not cat_account_internal.session_valid(p_actor,p_session) then return jsonb_build_object('error','unauthorized');end if;
  -- Same ordering as existing private/member writes.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,20261212));
 elsif p_actor is not null or p_session is not null then return jsonb_build_object('error','invalid_fields');end if;
 if not cat_account_internal.vault_budget(p_bucket,'access') then return jsonb_build_object('error','rate_limited');end if;
 select * into v from public.cat_account_vault where id=p_id for update;
 if not found or v.proof is distinct from p_proof then return jsonb_build_object('error','not_found');end if;
 if p_operation='claim' and v.state='claimed' and v.owner_user_id=p_actor then
  return jsonb_build_object('itemId',v.item_id,'status','already_joined');
 end if;
 if p_operation='revoke' and v.state='revoked' then return jsonb_build_object('id',v.id,'status','revoked');end if;
 if v.state<>'private' or (v.expires_at<=now() and p_operation<>'revoke') then return jsonb_build_object('error','not_found');end if;
 if p_operation='read' then return jsonb_build_object('id',v.id,'name',v.name,'design',v.design,'designHash',v.design_hash,'render',v.render,'expiresAt',v.expires_at);end if;
 if p_operation='revoke' then
  update public.cat_account_vault set state='revoked',name=null,design=null,design_hash=null,render=null where id=p_id;
  return jsonb_build_object('id',v.id,'status','revoked');
 end if;
 if (select count(*) from public.cat_account_items where owner_user_id=p_actor and gallery_public_id is null)>=30 then return jsonb_build_object('error','collection_full');end if;
 if exists(select 1 from public.cat_account_items where owner_user_id=p_actor and request_id=p_id)
 or exists(select 1 from public.cat_account_private_requests where owner_user_id=p_actor and request_id=p_id)
 or exists(select 1 from public.cat_account_claim_events where actor_id=p_actor and request_id=p_id)
 or exists(select 1 from public.cat_account_submission_requests where owner_user_id=p_actor and request_id=p_id)
 then return jsonb_build_object('error','request_conflict');end if;
 insert into public.cat_account_items(owner_user_id,private_design,private_design_hash,private_render,name,request_id)
 values(p_actor,v.design,v.design_hash,v.render,v.name,p_id) returning * into item;
 update public.cat_account_vault set state='claimed',name=null,design=null,design_hash=null,render=null,owner_user_id=p_actor,item_id=item.id where id=p_id;
 return jsonb_build_object('itemId',item.id,'status','claimed');
end $$;
revoke all on function public.cat_account_vault_create(uuid,text,text,text,jsonb,text,jsonb,text),public.cat_account_vault_access(uuid,text,text,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_account_vault_create(uuid,text,text,text,jsonb,text,jsonb,text),public.cat_account_vault_access(uuid,text,text,text,uuid,uuid) to service_role;
-- Owner-only metadata receipt lookup. No snapshots, credentials or foreign owner data.
create function public.cat_account_collection_import_status(p_actor uuid,p_session uuid,p_hashes text[])
returns jsonb language plpgsql security invoker set search_path='' as $receipt$
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if p_hashes is null or cardinality(p_hashes)>30 or exists(select 1 from unnest(p_hashes) h where h is null or h !~ '^[0-9a-f]{64}$') then raise exception 'invalid_fields';end if;
 return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('hash',s.input_hash,'itemId',s.item_id)) from (
  select distinct on (input_hash) input_hash,item_id from (
   select input_hash,item_id from public.cat_account_private_requests where owner_user_id=p_actor and operation='import' and input_hash=any(p_hashes)
   union all
   select input_hash,item_id from public.cat_account_vault where owner_user_id=p_actor and state='claimed' and input_hash=any(p_hashes)
  ) x order by input_hash,item_id
 ) s),'[]'::jsonb));
end $receipt$;
revoke all on function public.cat_account_collection_import_status(uuid,uuid,text[]) from public,anon,authenticated,service_role;
grant execute on function public.cat_account_collection_import_status(uuid,uuid,text[]) to service_role;
commit;
