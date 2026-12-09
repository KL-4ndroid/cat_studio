-- GAL-07c actual cloud-development transaction; ONLY while Gallery is empty.
-- Synthetic DB/RPC state-machine probe, no HTTP, no real images/proofs, no new account.
-- Run as an authorized SQL operator. Never replace the final ROLLBACK with COMMIT.
BEGIN;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL ROLE service_role;
DO $qa$
DECLARE
 pid uuid:=gen_random_uuid(); request_id uuid:=gen_random_uuid(); lease_id uuid:=gen_random_uuid();
 actor uuid; v jsonb; original jsonb; second_content jsonb;
 mg text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
 wrong text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
 rate_key text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
 pin text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
 design_text text:=$design${"format":"MILUBANBAN-CAT-DESIGN-V4","geometry":{"bottom":{"x":70,"y":62},"bridgeWidth":9,"gapWidth":11,"leftCheek":{"rx":16,"ry":16,"x":34,"y":87},"leftEarDepth":48,"leftInner":{"x":51,"y":60},"leftOuter":{"x":22,"y":68},"mid":{"x":70,"y":48},"muzzle":{"rx":36,"ry":27,"x":70,"y":81},"rightCheek":{"rx":16,"ry":16,"x":106,"y":87},"rightEarDepth":48,"rightInner":{"x":98,"y":60},"rightOuter":{"x":122,"y":68},"seamWave":5,"softness":4.1,"stripeLength":11,"stripeSpread":10,"stripeWidth":3.1,"stripeY":29,"top":{"x":70,"y":25}},"left":{"cols":["cream","cream","cream"],"drawing":[],"finish":"solid","join":"meet","mode":1,"muzzle":0,"stripe":0,"unpaintedBase":true,"zones":{"centerForehead":0,"leftCheek":0,"leftEar":0,"leftForehead":0,"muzzle":0,"rightCheek":0,"rightEar":0,"rightForehead":0}},"palette":[{"enabled":true,"hex":"#E9D9C8","id":"cream","name":"QA"}],"revision":"5.0.1","right":{"cols":["cream","cream","cream"],"drawing":[],"finish":"solid","join":"meet","mode":1,"muzzle":0,"stripe":0,"unpaintedBase":true,"zones":{"centerForehead":0,"leftCheek":0,"leftEar":0,"leftForehead":0,"muzzle":0,"rightCheek":0,"rightEar":0,"rightForehead":0}},"same":true,"version":4}$design$;
 design_hash text; content_text text; content_hash text; second_text text; second_hash text;
BEGIN
 IF EXISTS(SELECT 1 FROM public.gallery_works) OR EXISTS(SELECT 1 FROM public.gallery_preview_requests) OR EXISTS(SELECT 1 FROM public.gallery_rate) OR EXISTS(SELECT 1 FROM public.gallery_stages) THEN RAISE EXCEPTION 'qa_requires_empty_gallery'; END IF;
 SELECT user_id INTO actor FROM public.studio_members WHERE role='owner' AND active ORDER BY user_id LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'qa_owner_missing'; END IF;
 design_hash:=encode(sha256(convert_to(design_text,'UTF8')),'hex');
 -- Keys in canonical lexical order, exact validated V4 shape from local fixture.
 content_text:='{"author":"","consent":{"public":true,"remix":true,"version":"gallery-consent-v1"},"design":'||design_text||',"designHash":"'||design_hash||'","render":{"pearls":true,"pigment":"natural","renderer":"catlab-2d-v1"},"story":"","title":"QA cloud rollback"}';
 content_hash:=encode(sha256(convert_to(content_text,'UTF8')),'hex');
 original:=content_text::jsonb;
 v:=public.gallery_submit(pid,request_id,mg,original,content_hash,design_hash,rate_key);
 IF v->>'publicId'<>pid::text OR v->>'revision'<>'1' OR v->>'seq'<>'1' THEN RAISE EXCEPTION 'qa_submit'; END IF;
 IF public.gallery_submit(pid,request_id,mg,original,content_hash,design_hash,rate_key) IS DISTINCT FROM v THEN RAISE EXCEPTION 'qa_replay'; END IF;
 IF public.gallery_public_detail(pid) IS NOT NULL THEN RAISE EXCEPTION 'qa_public_private'; END IF;
 BEGIN PERFORM public.gallery_manage_read(pid,wrong); RAISE EXCEPTION 'qa_wrong_credential_accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'not_found' THEN RAISE; END IF; END;
 IF public.gallery_manage_read(pid,mg)->>'visibility'<>'private' THEN RAISE EXCEPTION 'qa_manage'; END IF;
 BEGIN PERFORM public.gallery_owner_preview(gen_random_uuid(),pid,1,1,pin,true); RAISE EXCEPTION 'qa_foreign_actor_accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'forbidden' THEN RAISE; END IF; END;
 IF public.gallery_owner_preview(actor,pid,1,1,pin,true)->>'state'<>'queued' THEN RAISE EXCEPTION 'qa_queue'; END IF;
 v:=public.gallery_preview_claim(lease_id,pin);
 IF v IS NULL OR v->>'publicId'<>pid::text OR v->>'lease'<>lease_id::text OR v->>'attempt'<>'1' THEN RAISE EXCEPTION 'qa_claim'; END IF;
 IF public.gallery_preview_claim(gen_random_uuid(),pin) IS NOT NULL THEN RAISE EXCEPTION 'qa_double_claim'; END IF;
 v:=public.gallery_render_input(pid,1,1);
 IF v->>'designHash'<>design_hash OR v->>'contentHash'<>content_hash OR v->'design' IS DISTINCT FROM original->'design' THEN RAISE EXCEPTION 'qa_render_input'; END IF;
 BEGIN PERFORM public.gallery_review_verified(actor,pid,1,1,'approve',pin); RAISE EXCEPTION 'qa_unverified_approval_accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'unverified_design' THEN RAISE; END IF; END;
 BEGIN PERFORM public.gallery_publish_verified(pid,1,1,actor,pin); RAISE EXCEPTION 'qa_unverified_publish_accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'unverified_design' THEN RAISE; END IF; END;
 IF public.gallery_preview_fail(pid,1,1,lease_id)->>'state'<>'queued' THEN RAISE EXCEPTION 'qa_retry'; END IF;
 IF public.gallery_preview_claim(gen_random_uuid(),pin) IS NOT NULL THEN RAISE EXCEPTION 'qa_backoff'; END IF;
 second_text:=replace(content_text,'"story":""','"story":"QA second revision"');
 second_content:=second_text::jsonb; second_hash:=encode(sha256(convert_to(second_text,'UTF8')),'hex');
 v:=public.gallery_revise(pid,mg,1,gen_random_uuid(),second_content,second_hash,design_hash);
 IF v->>'revision'<>'2' OR v->>'seq'<>'2' THEN RAISE EXCEPTION 'qa_revise'; END IF;
 BEGIN PERFORM public.gallery_transition(pid,1,'withdraw',null,null,mg,null); RAISE EXCEPTION 'qa_stale_accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'stale_revision' THEN RAISE; END IF; END;
 PERFORM public.gallery_transition(pid,2,'withdraw',null,null,mg,null);
 IF public.gallery_manage_read(pid,mg)->>'visibility'<>'withdrawn' OR public.gallery_public_detail(pid) IS NOT NULL THEN RAISE EXCEPTION 'qa_withdraw'; END IF;
 IF public.gallery_preview_claim(gen_random_uuid(),pin) IS NOT NULL THEN RAISE EXCEPTION 'qa_withdraw_queue'; END IF;
 IF (SELECT count(*) FROM public.gallery_revisions WHERE public_id=pid)<>2 OR (SELECT count(*) FROM public.gallery_events WHERE public_id=pid)<>3 THEN RAISE EXCEPTION 'qa_history'; END IF;
 IF EXISTS(SELECT 1 FROM public.gallery_design_proofs WHERE public_id=pid) THEN RAISE EXCEPTION 'qa_unexpected_proof'; END IF;
END
$qa$;
SELECT 'PASS cloud SQL synthetic submit/replay/credential/owner/lease/verification denial/retry/revise/withdraw' AS result;
RESET ROLE;
ROLLBACK;
