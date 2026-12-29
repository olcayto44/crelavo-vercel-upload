# Shared quota load verification (offline only)

Run npm run test:b2b-growth-capacity or the normal build. The test uses a fresh, embedded PGlite database; it installs the actual staged SQL and generates only synthetic .test addresses. It does not access Supabase, Resend, Railway, the live CRM or any provider. No actual sends or commercial permission claims are made.

Acceptance:
- stale verified policy falls back to 500 Business / 0 Space;
- synthetic verified quota 2100 with 100 reserved for transactional messages permits 1000 + 1000;
- 2000 actual queue reservations and ledger rows, backed by real trigger updates, not manually seeded counters;
- cross-category duplicate, overflow attempts, insufficient provider quota, mutation of reservation and unauthorized ledger read rejected;
- unsuccessful reservations consume no new slot; failed/blocked/ambiguous reservations retain their slots.

Limitations: an embedded single-connection test does not measure concurrent PostgreSQL workers, provider API rate, deliverability, message costs, Resend quota/reset timezone, or real end-to-end throughput. It exercises the shared ledger by reserving rows directly under the service role, not by bypassing live policy or claiming actual send throughput.
The legacy Business claim function still has a 500/day guard; the Space claim function reserves one job per call. The current production sender settings remain unchanged. Before any approved rollout, separately reconcile the deployed Business SQL and reminder gate, validate provider-wide consent and suppression, verify actual quota and transactional headroom, and run provider-free concurrency tests in a controlled PostgreSQL environment. Do not register a live schedule or enable sends based on this test.
