# Active category release acceptance — 2 December 2026

Scope: 28 active categories, 140 localized public paths. Nine retired categories remain excluded. Do not add a new music/song category or change prices without an explicit product decision.

## Changes in this package
- Canonical category connection inventory; priority order starts with AI Video, Video Tools, Video Clipping, Image, Voice Cloning and AI Agents.
- /admin/studio-capabilities links to the canonical public category, Studio, all five language pages, package management and category-filtered /admin/productions.
- Read-only Studio versus legacy production package comparison, by unique normalized label. Matching labels and credits do not establish billing equivalence. Unmapped/different prices require review; no tariff or credit balance changed.
- AI Video shows four central quote-only model options, MAGI-2 observed $0.08/s, other costs unverified. Central quote limits are not per-model capability evidence. No automatic fallback or provider activation.
- scripts/category-connections-smoke.cjs runs in build and checks the active catalogue, 140 paths, links, field contracts, immutable tariffs and fail-closed execution. Old standalone 37-category browser/option/admin audit scripts are stale and still need migration; don't treat them as current acceptance evidence.

## Remaining implementation (in priority order)
1. AI Video: connect ordinary credit-priced Studio to approved central dispatch, per-model input/output/duration/cost capabilities, product and character references, atomic reserve/claim, task polling, result/settlement/download, provider and real user acceptance. Business single-job test worker is separate, not a ready Studio credit dispatcher.
2. Video Tools/Clipping: local editing acceptance, secure MP4, timeline and source-based extraction; paid transformations must have verified costs.
3. Image, Brand Kit, Visual Clone, Virtual Model: editor + real image routes, provider-specific operation/cost, references, layer/project persistence, verified outputs.
4. Voice, Avatar, Lip Sync, Talking Video: authorized references, actual TTS/voice and video providers, per-model options and delivery.
5. AI Agents/Influencer and Campaign: safe reference-aware jobs and account connections; no automatic publishing before separate approval.
6. Music Video: authorized music source and visual assembly. Independent song/music production is not a separate active category; scope/provider/pricing need a product decision.
7. Website: existing central adapter and separate AI test worker, full customer acceptance pending.
8. Remaining specialized categories: actual provider-specific execution and acceptance, not just catalogue features.

## Computer acceptance
- Test latest READY preview, category links and selected Studio identity, five locales, mobile/desktop. Admin category links and filtering, pricing comparisons and form save. Legacy and central tariff decisions before any real charge.
- Existing Business acceptance list remains in docs/business-final-release-checklist.md. No production, payment or production DB mutation in this category package.

## 2 December — AI Video Studio quote wiring
- Previous category connection build 394a7f2 READY; 28/140 inventory regression included in successful build.
- Studio now projects the canonical four model options and existing video packs, with an explicit text-only quote form connected to /api/studio/video-quote. No API keys are serialized, prices and balance come from server; quote results discarded if owner/category/project/settings change. Other model capabilities are not asserted. Reference notes, audio-off and ratios outside 16:9/9:16/1:1 cannot request the current quote. 1080p is a planning label, not verified output for every model. No reserve/claim or dispatch.
- Test preview quote is separately gated by CRELAVO_STUDIO_VIDEO_QUOTE_TEST_ENABLED=1, exact crelavo-test URL and CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID; currently not enabled. Existing production quote path remains read-only. New smoke checks syntax, plan hash and all model/package combinations; actual browser and authenticated balance test pending.
- [ ] Computer acceptance: select each model, package, duration, format, enter quote prompt; compare server credit balance; insufficient credits; change model/brief during request; switch account/category; test disabled reference quote; no credits spent. Real Studio credit reservation/dispatch and provider-specific price/duration/format acceptance remain separate blockers.

## 2 December — Normal Studio video credit hold
- Quote wiring correction 0c885ad READY. Test DB studio_video_test_tariffs and studio_video_test_reservations + reserve/cancel service-only RPCs applied. Transaction fixtures PASS: cost cap, exact replay, changed prompt, other owner, cancel/replay, insufficient credits, credit rollover reconciliation and ledger. Rollback verified: zero tariffs and reservations; client execute/read false. No real balance changes.
- Normal credit_balances row lock and reserve/refund credit events; not Business allowance. One open hold per owner, no debit, claim or provider dispatch. Temporary pilot policy: MAGI-2 only, 4–30s, 3 ratios, existing 600/3300 credit packages, separate approved commercial tariff and cost ceiling. Do not seed an approved tariff based on synthetic fixture. Shared-wallet multi-session race and real credit expiry acceptance outstanding.
- /api/studio/video-reservation and Video Studio explicit hold/list/cancel UI added. Requires exact test project, preview, verified canary, quote and reservation flags; reserve additionally requires CRELAVO_STUDIO_VIDEO_TARIFF_VERIFIED=1 and approved tariff version. Keep flags off. New build and actual authenticated UI not yet verified. No production migration, charge or paid call. If outcome is unknown, check existing reservations before another request.
- [ ] Computer: authenticated test user, approved test tariff, hold/cancel, insufficient credit, exact replay, simultaneous requests, normal Website/image wallet interactions, rollover and no provider call. Real dispatch, result reconciliation, reference transfer and MP4 delivery remain open.
