# Crelavo release consolidation — 2026-12-05

Scope freeze: integration, database/worker compatibility, Studio acceptance only. No new feature expansion.

## Source history
- Production remains fd01285a48c46a7e4cebdb48dca3f97ecbe53ebb unless separately promoted after acceptance.
- Current Business/Analytics base: f9fb6688928301d769723d1eb981557327df9549.
- Studio source: f482ff337470e49d6bbaef39537e34d55861192b.
- Common ancestor: 115437eb5494d3e6f04878687058db7afada281c.
- Three-way blob comparison: 306 non-overlapping Studio paths (302 integrated initially, 4 CI workflows in this merge), 16 identical changes, 24 shared paths.
- Conflict resolution: retain current managed-service Business pricing, checkout, webhook, customer and admin flows, navigation, localized public content and SEO metadata. Do not reactivate the older Studio-branch Business autonomous ordering or pilot checkout in public navigation. Keep release package build and add Studio offline smoke checks; adapt legacy test/cost callers to package-aware pricing. Earlier Studio implementations remain in source history. This is a candidate merge, not production acceptance.
- Image editor, 12-category and FFmpeg workflows use the integration branch. The isolated dependency candidate workflow remains restricted to its original feature branch.

## Verified evidence
- Vercel candidate 12cfaf0 passed all 24 additional Studio smoke commands; TypeScript then caught legacy pricing-call mismatch. Four caller files corrected at 7aa85bc. Full revised build status must be checked before promotion.
- Railway staging deployment c075d4c0-a565-43ec-b4c5-4121fb39a7fe (2026-12-04) logs: connection_verified, invalid secret denied, processed=0, paidDispatch=false, creditsChanged=false. Not a production worker acceptance.
- Test DB: delivery verified (1), ElevenLabs artifact_verified (1), image auth verified (1), Stability artifact_verified (4), FFmpeg media fixture verified (1), narration fixture verified (1). Video test artifacts and video edit artifacts: 0. Retain evidence; do not repeat paid work without a reason.
- Stage environment explicitly restricts legacy estimate-based settlement to isolated test scope. Do not bypass to enable real customer billing.

## Three fixed closure packages
1. Source consolidation: candidate merge; require successful compile/typecheck and CI before release.
2. Database and worker: compare exact production-required schema/RPC/storage contracts, migrate only reviewed live requirements; prove integration-worker authentication and verified-cost settlement. Never copy test users, pilot wallets or artifacts into production.
3. Studio acceptance: one controlled end-to-end workflow each for video, image, audio, Website; immutable quote, one dispatch, actual cost, reservation/settlement/refund, private verified artifact and customer delivery. No live paid customer dispatch until guards pass.

Existing Business, Analytics and payment release must remain unchanged until the candidate meets these criteria. Commercial acceptance and general customer acceptance remain the separate packages already agreed.

## Consolidated closure evidence (5 December 2026)

- Railway configuration review: 19 pending settings reviewed; old MP4 and Website source changes not applied as a batch. Separate staged video result worker not enabled. Existing staging model-rehearsal worker pinned to consolidated branch commit a79ab647ab802158165a113ab3beef734f8733e7 for the read-only acceptance run, with restart NEVER and no cron.
- Secure integration preview handshake: deployment 1bafb8db-7b98-44a0-be0a-31708d438de7 succeeded (connection_verified, invalidSecretDenied=true, processed=0, paidDispatch=false, creditsChanged=false). Temporary share and connection flags cleared.
- Live DB migration studio_image_ledger_dark_launch: four private tables, six RPCs; tariff CHECK(NOT enabled); no records; anon/authenticated denied. Missing reservation, settlement and reviewed refund calls denied. This is infrastructure, not actual live customer settlement.
- Railway deployment 80fbe513-aff6-497f-8da8-4d7f9817b74a: CLOSURE_AUDIT 7/7. Existing real artifacts freshly downloaded and decoded, private access, public denial, signed download and digest verified: MAGI-2 1920x1080 4s audio 3,611,069 bytes (64 provider credits, invoice not verified); ElevenLabs MP3 23,448 bytes, 1.393197s; Stability core 1024x1024, remove_background 512x512, erase_object 512x512, upscale 2048x2048. Independent actual cost flags false for ElevenLabs and all four Stability receipts. Website settled isolated record: 8 files, reviewed cost present; no new ZIP download. Audit flag reset to 0; no paid dispatch or wallet mutations.
- One older storyboard remains reconciliation_required. Do not retry it. The category connections smoke explicitly asserts executionReady=false/providerTransferReady=false for 28 categories, so this test is route and catalogue coverage, not actual generation coverage.
- Production remains separate SEO-fixed deployment dpl_FG8xqpDJq2XHbehk9FctwsrXSzv9. No production provider activation, commercial activation or live credit modification during the closure audit. Automatic paid worker, normal customer Studio release, independent cost reconciliation, real avatar/lipsync/influencer/video enhancement and customer ZIP acceptance remain unverified; do not mark as closed.

### Verified-cost production settlement — actual deployment
- Supabase live migration studio_stage_verified_cost installed after confirming zero live stage jobs. Two append-only RLS-protected tariff/cost evidence tables; stage_finish no longer settles an estimated-cost receipt or automatically refunds an ambiguous provider rejection. Independent evidence is bound to owner, claim token, plan hash, provider, request ID, artifact digest, tariff and approved maximum.
- Isolated PostgreSQL transaction test passed: missing evidence holds the reservation; wrong owner denied; over-budget proof held; valid proof charges once; replay cannot double-charge; browser roles denied; transaction/schema rolled back. No persisted test wallet changes.
- Live studio_stage_reconcile_next() returned idle, processed=0; no approved tariffs or evidence rows yet; authenticated role cannot execute. No customer wallet modified.
- Authenticated production cron code connected in both branches; smoke test passed. Vercel production deployment dpl_Ggr45GMfnSomBXcWZHJiv7ByMtXH (f14df0e4ce2a9cd37e93b9de2d4055d95840dab3) READY and promoted to www.crelavo.com. Public home and Website Builder 200, unauthenticated worker 401 and admin API 403; SEO Service schema retained. Scheduled invocation not yet independently observed in runtime logs. No new paid provider dispatch enabled.
- Important correction: older settled Website test's reviewed_cost source is metered_policy_estimate, invoicePending=true; not independent actual cost. MAGI-2 64 credits at documented $0.005 per credit corresponds to $0.32 standard-rate usage, not a verified invoice. Do not mark those as actual-invoice reconciliation.
