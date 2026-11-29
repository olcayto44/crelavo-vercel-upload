# Nereo — deferred provider evaluation (2026-11-29)

Status: deferred at project owner's direction. No account setup, API key, payment, request, fallback or production activation authorized in this phase.

Source: Nereo support representative River's email supplied by project owner on 2026-11-29; claims below are supplier statements, not independent technical acceptance.

- MAGI-2 endpoints: `sand/magi-2/text-to-video`, `sand/magi-2/image-to-video` (first or first+last frame), `sand/magi-2/reference-to-video` (10 image, 5 video, 5 audio maximum). 1080p, 4–30s, 21:9 / 16:9 / 4:3 / 1:1 / 3:4 / 9:16, native audio, optional seed. $0.10/output second, references free.
- Same API reportedly covers Seedance 2.x, Veo 3.1, Kling, Wan, Hailuo and image models. Coverage of Crelavo's actual categories must be verified individually.
- Paid end-user generation permitted; no standalone resale of raw API/key without written agreement. Downstream terms at least as strict; model-specific terms may apply.
- No free trial; minimum $50 prepaid, credit validity 12 months. `POST /api/v1/estimate/<endpoint>` before paid submission; no auto top-up until explicitly approved.
- Supplier reports no account-level concurrency cap; provider capacity can still queue requests. Volume discounts by quote.
- Docs: https://api.nereo.io/models/sand/magi-2/text-to-video ; terms: https://api.nereo.io/terms-of-service
- Candidate environment key `NEREO_API_KEY` (not created).

Before any launch: verify current docs, exact payload and quote contract, commercial/model rights, provider status/refund/receipt contract, private verified delivery, consent and cost ceiling, single-use durable claim, authenticated owner-approved isolated paid canary. No automatic fallback after uncertain paid submission. Keep current Website acceptance and centralized production work as first priority. PoYo MAGI-2 submissions paused pending support response to HTTP 429; existing reservation remains under review.
