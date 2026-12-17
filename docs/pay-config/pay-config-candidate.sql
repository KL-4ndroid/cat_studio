-- PAY-CFG isolated candidate, not a migration. Do not install on production
-- until disposable Vault/Auth/RPC/security acceptance and explicit release review.
-- Vault stores ONLY a server-sealed AES-GCM envelope; no plaintext ECPay values.
begin;
create schema cat_pay_cfg_private;
revoke all on schema cat_pay_cfg_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_cfg_private to service_role;
create table cat_pay_cfg_private.profiles(
 mode text primary key check(mode in ('stage','production')),
 credential_version integer not null default 0 check(credential_version>=0),
 policy_version integer not null default 0 check(policy_version>=0)
);
insert into cat_pay_cfg_private.profiles(mode) values('stage'),('production');
create table cat_pay_cfg_private.credentials(
 mode text not null references cat_pay_cfg_private.profiles(mode),
 version integer not null check(version>0),
 vault_id uuid not null unique,
 actor uuid not null,
 saved_at timestamptz not null default now(),
 primary key(mode,version)
);
create table cat_pay_cfg_private.policies(
 mode text not null references cat_pay_cfg_private.profiles(mode),
 version integer not null check(version>0),
 policy jsonb not null,
 actor uuid not null,
 saved_at timestamptz not null default now(),
 primary key(mode,version)
);
alter table cat_pay_cfg_private.profiles enable row level security;
alter table cat_pay_cfg_private.credentials enable row level security;
alter table cat_pay_cfg_private.policies enable row level security;
revoke all on all tables in schema cat_pay_cfg_private from public,anon,authenticated,service_role;
-- Never grant direct access to profiles, encrypted credential pointers, or policies.
create function cat_pay_cfg_private.owner_check(p_user uuid,p_session uuid,p_fresh boolean)
returns void language plpgsql security definer set search_path='' as $cfg$
begin
 if p_user is null or p_session is null then raise exception 'cfg_forbidden'; end if;
 perform 1 from auth.users where id=p_user and email_confirmed_at is not null and is_anonymous is false and role='authenticated' and (banned_until is null or banned_until<=now()) for share;
 if not found then raise exception 'cfg_forbidden'; end if;
 perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now())
 and (not p_fresh or (created_at>=now()-interval '5 minutes' and created_at<=now())) for share;
 if not found then raise exception 'cfg_reauthentication_required'; end if;
 if public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'cfg_forbidden'; end if;
 perform 1 from public.studio_members where user_id=p_user and role='owner' and active for share;
 if not found then raise exception 'cfg_forbidden'; end if;
end;$cfg$;
create function cat_pay_cfg_private.status(p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $cfg$
declare r cat_pay_cfg_private.profiles%rowtype; d jsonb;
begin
 select * into r from cat_pay_cfg_private.profiles where mode=p_mode;
 if not found then raise exception 'cfg_invalid'; end if;
 select policy into d from cat_pay_cfg_private.policies where mode=p_mode and version=r.policy_version;
 return jsonb_build_object('mode',p_mode,'version',r.credential_version,'configured',r.credential_version>0,'policyVersion',r.policy_version,'policy',d,'verification','not_verified','productionAvailable',false,'acceptNewPayments',false,'manufacturingReleased',false);
end;$cfg$;
create function cat_pay_cfg_private.read_config(p_user uuid,p_session uuid,p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $cfg$
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 return cat_pay_cfg_private.status(p_mode);
end;$cfg$;
create function cat_pay_cfg_private.save_credentials(p_user uuid,p_session uuid,p_mode text,p_expected integer,p_envelope jsonb)
returns jsonb language plpgsql security definer set search_path='' as $cfg$
declare r cat_pay_cfg_private.profiles%rowtype; v integer; secret_id uuid;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_envelope is null or jsonb_typeof(p_envelope)<>'object' then raise exception 'cfg_invalid'; end if;
 if (select count(*) from jsonb_object_keys(p_envelope))<>5 or not (p_envelope ?& array['format','keyId','iv','tag','ciphertext'])
 or p_envelope->'format' is distinct from '1'::jsonb
 or jsonb_typeof(p_envelope->'keyId') is distinct from 'string' or (p_envelope->>'keyId') !~ '^[A-Za-z0-9_-]{1,32}$'
 or jsonb_typeof(p_envelope->'iv') is distinct from 'string' or (p_envelope->>'iv') !~ '^[A-Za-z0-9_-]{16}$'
 or jsonb_typeof(p_envelope->'tag') is distinct from 'string' or (p_envelope->>'tag') !~ '^[A-Za-z0-9_-]{22}$'
 -- PostgreSQL ARE repetition bounds are limited to 255; check length separately.
 or jsonb_typeof(p_envelope->'ciphertext') is distinct from 'string' or length(p_envelope->>'ciphertext') not between 1 and 512 or (p_envelope->>'ciphertext') !~ '^[A-Za-z0-9_-]+$'
 then raise exception 'cfg_invalid'; end if;
 select * into r from cat_pay_cfg_private.profiles where mode=p_mode for update;
 if not found then raise exception 'cfg_invalid'; end if;
 if r.credential_version is distinct from p_expected then raise exception 'cfg_conflict'; end if;
 if r.credential_version>=1000 or (select count(*) from cat_pay_cfg_private.credentials where mode=p_mode and saved_at>now()-interval '1 hour')>=10 then raise exception 'cfg_limit'; end if;
 v:=r.credential_version+1;
 -- No name or description contains credential content; immutable revisions.
 secret_id:=vault.create_secret(p_envelope::text,null,'CAT PAY CFG sealed revision');
 insert into cat_pay_cfg_private.credentials(mode,version,vault_id,actor) values(p_mode,v,secret_id,p_user);
 update cat_pay_cfg_private.profiles set credential_version=v where mode=p_mode;
 return cat_pay_cfg_private.status(p_mode);
end;$cfg$;
create function cat_pay_cfg_private.valid_policy(d jsonb)
returns boolean language plpgsql immutable set search_path='' as $cfg$
declare k text; n numeric; methods jsonb;
begin
 if d is null or jsonb_typeof(d)<>'object' then return false; end if;
 if (select count(*) from jsonb_object_keys(d))<>8 or not (d ?& array['unitPrice','homeShipping','freeShippingThreshold','maxQuantity','leadDaysMin','leadDaysMax','atmExpiryDays','paymentMethods']) then return false; end if;
 foreach k in array array['unitPrice','homeShipping','freeShippingThreshold','maxQuantity','leadDaysMin','leadDaysMax','atmExpiryDays'] loop
  if k='freeShippingThreshold' and d->k='null'::jsonb then continue; end if;
  if jsonb_typeof(d->k) is distinct from 'number' or (d->>k) !~ '^[0-9]{1,7}$' then return false; end if;
  n:=(d->>k)::numeric;
  if (k='unitPrice' and n not between 1 and 100000)
  or (k='homeShipping' and n not between 0 and 10000)
  or (k='freeShippingThreshold' and n not between 1 and 1000000)
  or (k='maxQuantity' and n not between 1 and 100)
  or (k in ('leadDaysMin','leadDaysMax') and n not between 1 and 365)
  or (k='atmExpiryDays' and n not between 1 and 60) then return false; end if;
 end loop;
 if (d->>'leadDaysMin')::integer>(d->>'leadDaysMax')::integer then return false; end if;
 methods:=d->'paymentMethods';
 if jsonb_typeof(methods) is distinct from 'array' then return false; end if;
 if jsonb_array_length(methods) not between 1 and 2 or exists(select 1 from jsonb_array_elements(methods) e where e not in ('"Credit"'::jsonb,'"ATM"'::jsonb)) or (select count(distinct e) from jsonb_array_elements(methods) e)<>jsonb_array_length(methods) then return false; end if;
 return true;
end;$cfg$;
create function cat_pay_cfg_private.save_policy(p_user uuid,p_session uuid,p_mode text,p_expected integer,p_policy jsonb)
returns jsonb language plpgsql security definer set search_path='' as $cfg$
declare r cat_pay_cfg_private.profiles%rowtype; v integer;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if not cat_pay_cfg_private.valid_policy(p_policy) then raise exception 'cfg_invalid'; end if;
 select * into r from cat_pay_cfg_private.profiles where mode=p_mode for update;
 if not found then raise exception 'cfg_invalid'; end if;
 if r.policy_version is distinct from p_expected then raise exception 'cfg_conflict'; end if;
 if r.policy_version>=1000 or (select count(*) from cat_pay_cfg_private.policies where mode=p_mode and saved_at>now()-interval '1 hour')>=10 then raise exception 'cfg_limit'; end if;
 v:=r.policy_version+1;
 insert into cat_pay_cfg_private.policies(mode,version,policy,actor) values(p_mode,v,p_policy,p_user);
 update cat_pay_cfg_private.profiles set policy_version=v where mode=p_mode;
 return cat_pay_cfg_private.status(p_mode);
end;$cfg$;
revoke all on all functions in schema cat_pay_cfg_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_cfg_private.read_config(uuid,uuid,text),cat_pay_cfg_private.save_credentials(uuid,uuid,text,integer,jsonb),cat_pay_cfg_private.save_policy(uuid,uuid,text,integer,jsonb) to service_role;
-- Public wrappers are INVOKER and callable by service role only; no plaintext read RPC.
create function public.cat_pay_cfg_status(p_user uuid,p_session uuid,p_mode text)
returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_cfg_private.read_config(p_user,p_session,p_mode) $cfg$;
create function public.cat_pay_cfg_save_credentials(p_user uuid,p_session uuid,p_mode text,p_expected integer,p_envelope jsonb)
returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_cfg_private.save_credentials(p_user,p_session,p_mode,p_expected,p_envelope) $cfg$;
create function public.cat_pay_cfg_save_policy(p_user uuid,p_session uuid,p_mode text,p_expected integer,p_policy jsonb)
returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_cfg_private.save_policy(p_user,p_session,p_mode,p_expected,p_policy) $cfg$;
revoke all on function public.cat_pay_cfg_status(uuid,uuid,text),public.cat_pay_cfg_save_credentials(uuid,uuid,text,integer,jsonb),public.cat_pay_cfg_save_policy(uuid,uuid,text,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_cfg_status(uuid,uuid,text),public.cat_pay_cfg_save_credentials(uuid,uuid,text,integer,jsonb),public.cat_pay_cfg_save_policy(uuid,uuid,text,integer,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
