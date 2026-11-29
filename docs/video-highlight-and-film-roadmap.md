# Video category — long-form film to shorts
Recorded 2026-11-29 from owner request. Priority: include in the AI Video completion package, not as a separate abandoned prototype.

## Long video / film → short clips
- Accept owner-authorized source files and supported authorized links via private storage, with explicit rights confirmation, bounded streaming ingestion, validation and no unrestricted URL fetch.
- Detect scene boundaries and align speech transcript, audio events, motion and semantic context. User can select excitement/suspense, horror, comedy, action, emotional, or best overall highlights. Genre labels must be evidence-based; scene cuts or evenly spaced timestamps alone are not genre detection.
- Rank actual segments, show source timecodes and reasons, preserve punchlines and scene context, enable preview, trim, reject, reorder and combine. Avoid claiming guaranteed virality.
- Desired outputs: independently downloadable clips and optional montage/trailer; suggested 15/30/60-second presets plus custom length, landscape 16:9, vertical 9:16, square 1:1; smart reframing and optional real transcript-based subtitles. Respect source duration, aspect and selected language.
- Long-form processing belongs in a durable background worker: chunked analysis, progress, cancellation, resumable checkpoints, atomic quote/reservation and final settlement, no blind retries after uncertain provider call, private owner-scoped delivery. No automatic paid dispatch before approval.
- Existing src/lib/pipelines/video-clipping-pipeline.ts is a starting point, not acceptance: current probe lacks explicit scene filter, fallback timestamps are evenly spaced, genre labels are prompt-derived, output subtitles are labels rather than speech, source download is unbounded and unrestricted beyond HTTPS. Secure ingest and replace these approximations before customer release.
- Acceptance: rights-cleared long source, actual genre-specific selection checked against source timestamps, no arbitrary labels, preview and edit, verified MP4/audio/subtitles, correct credits and failure recovery, owner-only access and real customer browser test.

## URL-based workflows (owner requirement — same priority)
1. Long video URL → short clips: supported public or user-authorized direct video sources, eligible connected-account imports, or upload fallback when download rights/access are unavailable. Select genres, target segments, number of clips, durations and aspect. Do not circumvent access controls or DRM. No unrestricted URL downloads.
2. Product/web page URL → new short promotional video: accept an authorized product or business page, securely import supported product metadata, let the user verify facts and rights, choose ad angle, hook, CTA, language, presenter or product visuals, storyboard, quote and approval. Do not treat this as clipping an existing video. Current supported product import is planning-only; verify each source and renderer before promising output.
3. Article/blog/landing-page URL → short explainer: authorized content summary, user-approved script and visuals, captions and export. Do not invent claims or assume page content access. Present imported content as untrusted data.
4. Existing user-authorized YouTube/social video → shorts: use permitted provider integrations or upload of a rights-cleared copy; no universal downloader, unsupported private content, or scraping bypass.
5. Job interface: source link/type, eligibility and rights confirmation, analysis preview with grounded timecodes or editable storyboard, quote, explicit approval, private output, status and revisions.
6. Prioritize the two independently verifiable workflows (long source clipping and product-link ad creation) in the central video package before expanding platforms.

## Complementary long-form original film creation (proposal)
Plan story, recurring character bible, reference images, shot list, voice, scenes and episode continuity; generate separately approved shots, assemble with timeline, mix audio and subtitles. No guarantee that any one API generates a complete feature-length film, no unsupported identity lock or model attribution.

## UI
Same assistant/project panel: "Create a film" and "Long video → Shorts" modes, genre selectors, length/format preferences, highlight review and selected clips. Reuse the central video production and credit infrastructure. Add multilingual model/category discovery and examples only when functionality is verified. No change to existing Whop, authentication or hosting policy.

Status: roadmap only; not implemented or deployed by this document.
