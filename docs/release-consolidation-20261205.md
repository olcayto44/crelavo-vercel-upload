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
