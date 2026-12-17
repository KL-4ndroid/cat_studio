// Generate a disposable local Supabase fixture SQL file. Does NOT connect, install, or create accounts.
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PAY_TX_LOCAL!=='1')throw Error('explicit_disposable_candidate_required');
const emails=['cat-member-a@example.invalid','cat-member-b@example.invalid','cat-owner@example.invalid'];
const paletteId='0ca70000-0000-4000-8000-000000000001';
const design=syntheticCheckoutSnapshot(normalizeGeometry({})).design;
const palette=design.palette.map(p=>({...p,code:'SYNTHETIC-001'}));
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const authority=[
 'begin;',
 'do $fixture$ begin',
 " if current_database()<>'postgres' then raise exception 'disposable_local_database_required'; end if;",
 " if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p','v','m','f')) or to_regnamespace('cat_pay_tx_private') is not null or to_regnamespace('cat_pay_local_fixture') is not null or to_regprocedure('public.cat_account_session_active(uuid,uuid)') is not null then raise exception 'database_not_empty'; end if;",
 " if (select count(*) from auth.users)<>3 or (select count(*) from auth.users where email in ("+emails.map(lit).join(',')+") and email_confirmed_at is not null and is_anonymous is false and role='authenticated')<>3 then raise exception 'synthetic_accounts_required'; end if;",
 'end; $fixture$;',
 'create schema cat_pay_local_fixture;',
 'revoke all on schema cat_pay_local_fixture from public,anon,authenticated,service_role;',
 'grant usage on schema cat_pay_local_fixture to service_role;',
 'create table public.studio_members(user_id uuid primary key references auth.users(id),role text not null,active boolean not null);',
 'create table public.studio_palette_versions(id uuid primary key,palette jsonb not null,geometry jsonb not null);',
 'create table public.studio_config(singleton boolean primary key check(singleton),active_version uuid not null references public.studio_palette_versions(id));',
 'alter table public.studio_config enable row level security;',
 'revoke all on public.studio_config from public,anon,authenticated,service_role;',
 'alter table public.studio_members enable row level security;',
 'alter table public.studio_palette_versions enable row level security;',
 'revoke all on public.studio_members,public.studio_palette_versions from public,anon,authenticated,service_role;',
 "insert into public.studio_members select id,'owner',true from auth.users where email='cat-owner@example.invalid';",
 "insert into public.studio_palette_versions values("+lit(paletteId)+","+lit(palette)+"::jsonb,"+lit(design.geometry)+"::jsonb);",
 "insert into public.studio_config values(true,"+lit(paletteId)+");",
 "create function cat_pay_local_fixture.session_active(p_actor uuid,p_session uuid) returns boolean language sql stable security definer set search_path='' as $fixture$ select exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=p_session and s.user_id=p_actor and (s.not_after is null or s.not_after>now()) and u.email_confirmed_at is not null and u.is_anonymous is false and u.role='authenticated' and (u.banned_until is null or u.banned_until<=now()) and u.email in ("+emails.map(lit).join(',')+")) $fixture$;",
 'revoke all on function cat_pay_local_fixture.session_active(uuid,uuid) from public,anon,authenticated,service_role;',
 'grant execute on function cat_pay_local_fixture.session_active(uuid,uuid) to service_role;',
 "create function public.cat_account_session_active(p_actor uuid,p_session uuid) returns boolean language sql stable security invoker set search_path='' as $fixture$ select cat_pay_local_fixture.session_active(p_actor,p_session) $fixture$;",
 'revoke all on function public.cat_account_session_active(uuid,uuid) from public,anon,authenticated,service_role;',
 'grant execute on function public.cat_account_session_active(uuid,uuid) to service_role;',
 'commit;'
];
const policy=[
 'begin;',
 "do $fixture$ begin if to_regnamespace('cat_pay_local_fixture') is null or to_regnamespace('cat_pay_tx_private') is null or (select count(*) from auth.users)<>3 or (select count(*) from auth.users where email in ("+emails.map(lit).join(',')+"))<>3 then raise exception 'disposable_fixture_required'; end if; end; $fixture$;",
 "insert into cat_pay_tx_private.policies(version,unit,home,manual,max_quantity,delivery,payments,active) values('synthetic-tx-v1',800,80,0,5,array['home','manual'],array['Credit','ATM'],true);",
 "notify pgrst, 'reload schema';",
 'commit;'
];
const mode=process.argv[2];if(!['authority','policy'].includes(mode))throw Error('choose_authority_or_policy');
console.log('-- DISPOSABLE LOCAL ONLY. DO NOT INSTALL ON AN EXISTING OR HOSTED PROJECT.');
console.log((mode==='authority'?authority:policy).join('\n'));
