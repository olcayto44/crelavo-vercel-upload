import { websiteCreditDeliveryProof } from '../src/lib/assistant-work/website-paid-delivery.ts';
import { stripTypeScriptTypes, createRequire } from "node:module";
import { websiteHasAdminPackage, websiteDeliveryVersion, websiteDeliveryVersionMatches } from '../src/lib/website-customer-delivery.ts';
const require = createRequire(import.meta.url);
const buildWebsiteSelfHostedBundle = (raw: unknown) => require('./studio-agent-test-loader.cjs').load('src/lib/website-selfhost-bundle.ts').buildWebsiteSelfHostedBundle(raw);
import { sanitizeWebsiteContent, validateWebsiteSettings, websiteContentFromSource, websiteVersionHistory } from "../src/lib/website-content.ts";
import { readFileSync } from 'node:fs';
import { handleWebsiteAssistant } from '../src/lib/assistant-work/website.ts';
import { generateWebsiteArtifact } from '../src/lib/website-engine.ts';
import { buildDeliveryEntries, buildDeliveryZip, buildPreviewHtml } from '../src/lib/automatic-delivery-builder.ts';
import { normalizeAssistantWebsiteBrief, converseWebsiteBrief, explicitWebsiteBriefPatch } from '../src/lib/assistant-work/website-brief.ts';
import { websitePreviewDocument } from '../src/lib/website-preview.ts';
delete process.env.OPENAI_API_KEY;
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
const brief = { brand: 'Ortak Marka', brief: 'Small business providing reliable team scheduling services.', audience: 'Small business teams', siteType: 'Business website', style: 'Clean and minimal', pages: ['Home', 'About', 'Services', 'Contact'], features: ['Responsive layout', 'FAQ'], locale: 'en' };
function environment() {
  const rows = new Map<string, any>(); const ledger = new Set<string>(); const settledProofs = new Map<string, any>(); let balance = 2000; let generates = 0; let charges = 0; let failGeneration = false; let failPayment = false; let failFinalize = false; let packageCredits = 1500;
  const db = { from: (_table: string) => {
    let insert: any; let patch: any; const filters: Array<[string, unknown]> = [];
    const read = (row: any, path: string) => path.split(/->>?/).reduce((value, key) => value?.[key], row);
    const query: any = { select: () => query, eq: (key: string, value: unknown) => { filters.push([key, value]); return query; }, insert: (value: any) => { insert = value; return query; }, update: (value: any) => { patch = value; return query; }, single: async () => query.maybeSingle(), maybeSingle: async () => {
      if (insert) { const row = { ...structuredClone(insert), id: 'website-' + (rows.size + 1), updated_at: 'initial' }; rows.set(row.id, row); return { data: structuredClone(row), error: null }; }
      const sourceRows = _table === "website_credit_reservations" ? settledProofs : rows;
      const row = Array.from(sourceRows.values()).find((r) => filters.every(([key, value]) => read(r, key) === value));
      if (!row) return { data: null, error: null };
      if (patch?.status === 'ready' && failFinalize) { failFinalize = false; return { data: null, error: { message: 'forced finalization failure' } }; }
      const next = patch ? { ...row, ...structuredClone(patch) } : row; rows.set(row.id, next); return { data: structuredClone(next), error: null };
    } }; return query;
  } };
  const deps = { db, pack: (id: string) => id === 'business' ? { label: 'Business Website', credits: packageCredits } : id === 'website_basic_admin' ? { label: 'Website + Basic Admin', credits: 3500 } : undefined, balance: async () => balance, spend: async (amount: number, session: string) => { if (ledger.has(session)) return { ok: true, balance, charged: 0 }; if (failPayment) return { ok: false, balance, error: 'forced_payment_failure' }; if (balance < amount) return { ok: false, balance, error: 'insufficient_credits' }; ledger.add(session); balance -= amount; charges++; return { ok: true, balance, charged: amount }; }, generate: async (...args: Parameters<typeof generateWebsiteArtifact>) => { generates++; if (failGeneration) throw new Error('forced_generation_failure'); return generateWebsiteArtifact(...args); } };
  const call = (body: Record<string, unknown>, user = 'owner') => handleWebsiteAssistant({ category: 'website', type: 'Website', packId: 'business', ...body }, { id: user }, deps);
  const prepare = async () => { const draft = await call({ action: 'revise', prompt: 'Please prepare our business website.', websiteBrief: brief }); assert(draft.status === 200, 'brief preparation failed'); const id = draft.payload.productionId!; const hash = (draft.payload as any).website.planHash; return { id, hash, draft }; };
  return { rows, settledProofs, db, call, prepare, counts: () => ({ generates, charges, balance }), controls: { price: (n: number) => packageCredits = n, balance: (n: number) => balance = n, generation: (value: boolean) => failGeneration = value, payment: (value: boolean) => failPayment = value, finalize: () => failFinalize = true } };
}
const selection=environment();
const unpriced=await selection.call({action:"revise",prompt:"Prepare a corporate website.",websiteBrief:brief,packId:""});
const selectedId=unpriced.payload.productionId!;
assert(!(unpriced.payload as any).website.review.ready,"package must be selected");
assert((await selection.call({action:"website_select_package",productionId:selectedId,packId:"business"},"stranger")).status===404,"package selection must verify owner");
assert((await selection.call({action:"website_select_package",productionId:selectedId,packId:"invalid"})).status===422,"invalid package must be rejected");
const selected=await selection.call({action:"website_select_package",productionId:selectedId,packId:"business"});
assert(selected.status===200&&(selected.payload as any).website.packId==="business"&&(selected.payload as any).website.credits===1500&&(selected.payload as any).spend===false,"package must save immediately without charge");
assert((selected.payload as any).website.review.ready,"selected package should unblock plan");
assert(selection.rows.size===1&&selection.counts().charges===0&&selection.counts().generates===0,"selection must retain same project and avoid production");
const reloaded=await selection.call({action:"website_open",productionId:selectedId});
assert((reloaded.payload as any).website.packId==="business","selection must persist after reopen");
console.log("PASS Website package selection: owner check, no new project, no debit, persisted plan");
const moduleEnv=environment();const moduleDraft=await moduleEnv.prepare();
assert((await moduleEnv.call({action:"website_select_modules",productionId:moduleDraft.id,modules:["customer accounts"]})).status===422,"static pack must reject operational module selection");
const adminDraft=await moduleEnv.call({action:"website_select_package",productionId:moduleDraft.id,packId:"website_basic_admin"});
assert(adminDraft.status===200&&(adminDraft.payload as any).website.credits===3500,"admin package selection failed");
const oldAdminHash=(adminDraft.payload as any).website.planHash;
assert((await moduleEnv.call({action:"website_approve",productionId:moduleDraft.id,planHash:oldAdminHash})).status===200,"admin approval failed");
assert((await moduleEnv.call({action:"website_select_modules",productionId:moduleDraft.id,modules:["customer accounts"]},"stranger")).status===404,"cross-owner module change accepted");
assert((await moduleEnv.call({action:"website_select_modules",productionId:moduleDraft.id,modules:["live checkout"]})).status===422,"unsupported paid checkout accepted");
const moduleResult=await moduleEnv.call({action:"website_select_modules",productionId:moduleDraft.id,modules:["customer accounts","order requests"]});
assert(moduleResult.status===200&&(moduleResult.payload as any).website.approvedHash===null&&(moduleResult.payload as any).website.planHash!==oldAdminHash,"module changes must invalidate old approval");
assert((moduleResult.payload as any).website.brief.features.includes("FAQ"),"unrelated features lost");
assert((moduleResult.payload as any).website.brief.features.includes("customer accounts")&&(moduleResult.payload as any).website.brief.features.includes("order requests"),"module options not persisted");
assert((await moduleEnv.call({action:"website_approve",productionId:moduleDraft.id,planHash:oldAdminHash})).status===409,"stale module plan approved");
const downgraded=await moduleEnv.call({action:"website_select_package",productionId:moduleDraft.id,packId:"business"});
assert(!(downgraded.payload as any).website.review.ready,"static package must block selected dynamic modules");
assert(moduleEnv.counts().charges===0&&moduleEnv.counts().generates===0&&moduleEnv.rows.size===1,"module configuration must not produce or spend");
console.log("PASS Website module scope: owner, package, allowlist, stored features, approval invalidation, no charge");
const env = environment(); const { id, hash, draft } = await env.prepare();
assert(env.counts().charges === 0 && env.counts().generates === 0, 'conversation must not charge or generate');
assert((draft.payload as any).body !== 'Please prepare our business website.', 'assistant must reply rather than echo');
assert((await env.call({ action: 'render', render: true, productionId: id, planHash: hash, planApproved: true })).status === 409, 'client boolean must not bypass server approval');
assert((await env.call({ action: 'website_approve', productionId: id, planHash: 'tampered' })).status === 409, 'tampered approval hash accepted');
assert((await env.call({ action: 'website_approve', productionId: id, planHash: hash })).status === 200, 'server approval failed');
assert((await env.call({ action: 'website_open', productionId: id }, 'stranger')).status === 404, 'cross-user access allowed');
const delivered = await env.call({ action: 'render', render: true, productionId: id, planHash: hash });
assert(delivered.status === 200 && (delivered.payload as any).status === 'ready', 'approved generation failed');
assert(env.rows.size === 1 && env.counts().generates === 1 && env.counts().charges === 1, 'production must remain single and charge once');
let row = env.rows.get(id); const paths = row.output_json.websiteFiles.map((f: any) => f.path);
for (const page of ['index.html', 'about.html', 'services.html', 'contact.html']) assert(paths.includes(page), 'missing real page: ' + page);
assert(buildPreviewHtml(row, 'contact.html').includes('id="contact"'), 'per-page preview failed');
const routeSource = readFileSync('src/app/api/website-content/[id]/route.ts', 'utf8').replace(/^import .*;\r?\n/gm, '').replace(/export async function /g, 'async function ');
const contentFactory = new Function('requireVerifiedRequestUser', 'supabaseAdmin', 'rejectSuspiciousText', 'clientIpFromRequest', 'rateLimit', 'rateLimitResponse', 'sanitizeWebsiteContent', 'validateWebsiteSettings', 'websiteContentFromSource', 'websiteVersionHistory', 'websiteCreditDeliveryProof', stripTypeScriptTypes(routeSource) + '; return { GET, PUT, POST };');
const editor = contentFactory(async () => ({ ok: true }), () => env.db, () => ({ ok: true }), () => 'local', () => ({ allowed: true }), () => Response.json({}, { status: 429 }), sanitizeWebsiteContent, validateWebsiteSettings, websiteContentFromSource, websiteVersionHistory, websiteCreditDeliveryProof);
const params = { params: Promise.resolve({ id }) };
const contentRequest = (body: unknown) => new Request('https://local.test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
assert((await editor.GET(new Request('https://local.test?user_id=owner'), params)).status === 409, 'a legacy ready marker without settled proof must not open the editor');
// Explicit synthetic independent settlement fixture for the actual HTTP handlers.
// The mocked legacy generator above is not evidence of a real atomic charge.
assert((await env.call({ action: 'render', render: true, productionId: id, planHash: hash })).status === 200 && env.counts().charges === 1 && env.counts().generates === 1, 'repeat render must be idempotent');
row.output_json.websiteBillingMode = 'atomic_v1';
row.reserved_credits = 0;
env.settledProofs.set(id,{production_id:id,user_id:'owner',state:'settled',credits:1500,plan_hash:hash});
assert((await editor.POST(contentRequest({ user_id: 'owner', action: 'revision', instruction: 'Hakkımızda başlığını Birleşik hakkında olarak değiştir.' }), params)).status === 200, 'assistant project must use the actual revision API');
assert((await editor.PUT(contentRequest({ user_id: 'owner', content: { contactTitle: 'Revised contact' } }), params)).status === 200, 'assistant project must use the shared manual editor');
const reopened = await (await editor.GET(new Request('https://local.test?user_id=owner'), params)).json();
assert(reopened.history.length === 2 && reopened.content.contactTitle === 'Revised contact', 'reopen/history must work on the same assistant production');
row = env.rows.get(id);
assert(buildPreviewHtml(row, 'contact.html').includes('Revised contact'), 'page preview missing revision');
const entries = buildDeliveryEntries(row);
for (const page of ['index.html', 'about.html', 'services.html', 'contact.html']) assert(entries.some((entry) => entry.name === 'source/' + page), 'ZIP excludes generated page: ' + page);
assert(entries.find((e) => e.name === 'source/contact.html')?.content.includes('Revised contact'), 'ZIP and preview must use the same revised production');
assert(new TextDecoder().decode(buildDeliveryZip(entries)).includes('Revised contact'), 'real ZIP bytes do not contain revision');
assert((await env.call({ action: 'render', render: true, productionId: id, planHash: hash })).status === 409 && env.counts().charges === 1 && env.counts().generates === 1, 'atomic settled projects must reject the legacy render path without another charge');
assert((await editor.POST(contentRequest({ user_id: 'owner', action: 'rollback', revision: 0 }), params)).status === 200, 'actual rollback must work on assistant-produced files');
assert(!buildPreviewHtml(env.rows.get(id), 'contact.html').includes('Revised contact'), 'rollback must affect preview and delivery overlays');
const concurrent = environment(); const cp = await concurrent.prepare(); await concurrent.call({ action: 'website_approve', productionId: cp.id, planHash: cp.hash });
const simultaneous = await Promise.all([concurrent.call({ action: 'render', render: true, productionId: cp.id, planHash: cp.hash }), concurrent.call({ action: 'render', render: true, productionId: cp.id, planHash: cp.hash })]);
assert(simultaneous.some((result) => result.status === 200) && concurrent.counts().generates === 1 && concurrent.counts().charges === 1, 'concurrent render must acquire a single production lock');
const stale = environment(); const sp = await stale.prepare(); await stale.call({ action: 'website_approve', productionId: sp.id, planHash: sp.hash }); await stale.call({ action: 'revise', productionId: sp.id, prompt: 'Change the style.', websiteBrief: { ...brief, style: 'Editorial' } });
assert((await stale.call({ action: 'render', render: true, productionId: sp.id, planHash: sp.hash })).status === 409, 'changed brief must invalidate prior approval');const low = environment(); const lp = await low.prepare(); await low.call({ action: 'website_approve', productionId: lp.id, planHash: lp.hash }); low.controls.balance(0);
assert((await low.call({ action: 'render', render: true, productionId: lp.id, planHash: lp.hash })).status === 402 && low.counts().generates === 0, 'insufficient funds must block generation');
const failed = environment(); const fp = await failed.prepare(); await failed.call({ action: 'website_approve', productionId: fp.id, planHash: fp.hash }); failed.controls.generation(true);
assert((await failed.call({ action: 'render', render: true, productionId: fp.id, planHash: fp.hash })).status === 502 && failed.counts().charges === 0, 'failed generation must not charge');
failed.controls.generation(false); assert((await failed.call({ action: 'render', render: true, productionId: fp.id, planHash: fp.hash })).status === 200 && failed.rows.size === 1, 'retry must retain project');
const payment = environment(); const pp = await payment.prepare(); await payment.call({ action: 'website_approve', productionId: pp.id, planHash: pp.hash }); payment.controls.payment(true);
assert((await payment.call({ action: 'render', render: true, productionId: pp.id, planHash: pp.hash })).status === 402, 'forced payment failure not surfaced');
assert(payment.rows.get(pp.id).output_json.websiteBillingPending === true, 'unpaid delivery must be gated');
payment.controls.payment(false); assert((await payment.call({ action: 'render', render: true, productionId: pp.id, planHash: pp.hash })).status === 200 && payment.counts().generates === 1, 'payment retry must reuse saved files');
const finalization = environment(); const zp = await finalization.prepare(); await finalization.call({ action: 'website_approve', productionId: zp.id, planHash: zp.hash }); finalization.controls.finalize();
assert((await finalization.call({ action: 'render', render: true, productionId: zp.id, planHash: zp.hash })).status === 502, 'forced finalize failure not surfaced');
assert((await finalization.call({ action: 'render', render: true, productionId: zp.id, planHash: zp.hash })).status === 200 && finalization.counts().charges === 1 && finalization.counts().generates === 1, 'charged production must finalize without a second charge even with lower remaining balance');
const missing = await converseWebsiteBrief(normalizeAssistantWebsiteBrief({}), [], 'Bir web sitesi istiyorum.', undefined);
assert(missing.reply.toLocaleLowerCase('tr-TR').includes('eksik') && !missing.brief.brand, 'missing facts must be asked, not invented');
const document = websitePreviewDocument('<html><head></head><body><a href="./about.html">About</a></body></html>');
assert(document.includes('crelavo-website-page') && document.includes('form-action'), 'safe preview navigation missing');
const directRoute = readFileSync('src/app/api/websites/generate/route.ts', 'utf8'); const localEngine = readFileSync('src/lib/assistant-work/runLocalEngine.ts', 'utf8');
assert(directRoute.includes('executePaidWebsiteProduction') && !directRoute.includes('generateWebsiteArtifact(') && !localEngine.includes('function websitePack('), 'two competing website generators still present');
const paused = environment(); const interrupted = await paused.prepare(); await paused.call({ action: 'website_approve', productionId: interrupted.id, planHash: interrupted.hash });
const interruptedRow = paused.rows.get(interrupted.id); interruptedRow.output_json.websiteAssistant.phase = 'generating'; interruptedRow.output_json.websiteAssistant.generationStartedAt = new Date().toISOString();
assert((await paused.call({ action: 'website_retry', productionId: interrupted.id })).status === 409, 'live generation must not be recovered early');
interruptedRow.output_json.websiteAssistant.generationStartedAt = new Date(Date.now() - 240000).toISOString();
assert((await paused.call({ action: 'website_retry', productionId: interrupted.id })).status === 200, 'interrupted generation must be recoverable on the same record');
const workRoute = readFileSync('src/app/api/assistant-work/route.ts', 'utf8');
assert(workRoute.indexOf('handleWebsiteAssistant(body') < workRoute.indexOf('if (body.render !== true)'), 'website must be dispatched before generic plan echo/local engine');
const deliverySource = readFileSync("src/app/api/productions/[id]/delivery/route.ts", "utf8").replace(/^import .*;\r?\n/gm, "").replace(/export async function /g, "async function ");
const deliveryFactory = new Function("buildDeliveryEntries", "buildDeliveryManifest", "buildDeliveryReadme", "buildDeliveryZip", "buildPreviewHtml", "buildSourceGuide", "isAdminRequest", "requireVerifiedRequestUser", "supabaseAdmin", "billingAccess", "websiteCreditDeliveryProof", "websiteHasAdminPackage", "websiteDeliveryVersionMatches", "buildWebsiteSelfHostedBundle", stripTypeScriptTypes(deliverySource) + "; return GET;");
const deliveryGet = deliveryFactory(buildDeliveryEntries, () => ({}), () => "README", buildDeliveryZip, buildPreviewHtml, () => "Source", () => false, async (request: Request) => request.headers.get("authorization") === "Bearer owner" ? { ok: true } : { ok: false, response: Response.json({}, { status: 401 }) }, ( ) => env.db, async () => ({ status: "active" }), websiteCreditDeliveryProof, websiteHasAdminPackage, websiteDeliveryVersionMatches, buildWebsiteSelfHostedBundle);
const deliveryRequest = (query: string, token = "owner") => new Request("https://local.test/api/productions/" + id + "/delivery?" + query, { headers: { Authorization: "Bearer " + token } });
const contactResponse = await deliveryGet(deliveryRequest("file=preview&page=contact.html"), params);
assert(contactResponse.status === 200 && (await contactResponse.text()).includes("id=\"contact\""), "actual delivery API must select the requested page");
for (const page of ["missing.html", "../index.html", "admin/index.html", "https://evil.test/x.html"]) assert((await deliveryGet(deliveryRequest("file=preview&page=" + encodeURIComponent(page)), params)).status === 404, "delivery API accepted invalid/missing page: " + page);
assert((await deliveryGet(deliveryRequest("file=zip", "stranger"), params)).status === 401, "delivery API must enforce authenticated ownership");
const storedRow = env.rows.get(id); storedRow.output_json.websiteBillingPending = true;
for (const file of ["preview", "zip", "source", "readme"]) assert((await deliveryGet(deliveryRequest("file=" + file), params)).status === 409, "unpaid website delivery leaked: " + file);
storedRow.output_json.websiteBillingPending = false;
const currentDeliveryVersion = websiteDeliveryVersion(storedRow.output_json);
assert((await deliveryGet(deliveryRequest("file=zip&version=" + (currentDeliveryVersion.version + 1) + "&cmsVersion=" + currentDeliveryVersion.cmsVersion), params)).status === 409, "stale design version must block ZIP");
assert((await deliveryGet(deliveryRequest("file=zip&version=" + currentDeliveryVersion.version + "&cmsVersion=" + (currentDeliveryVersion.cmsVersion + 1)), params)).status === 409, "stale CMS version must block ZIP");
const zipResponse = await deliveryGet(deliveryRequest("file=zip&version=" + currentDeliveryVersion.version + "&cmsVersion=" + currentDeliveryVersion.cmsVersion), params);
assert(zipResponse.status === 200 && new TextDecoder().decode(await zipResponse.arrayBuffer()).includes("source/contact.html"), "actual delivery API ZIP must contain generated subpages");
const cleared = environment(); const clearPlan = await cleared.prepare();
const clearedReply = await cleared.call({ action: 'revise', productionId: clearPlan.id, prompt: 'Please review the brief.', uiAction: true, packId: '' });
assert(clearedReply.status === 200 && !(clearedReply.payload as any).website.review.ready && (clearedReply.payload as any).website.packId === '' && (clearedReply.payload as any).website.credits === null, 'cleared package must not silently restore the old selection');
assert((clearedReply.payload as any).website.messages.filter((m: any) => m.role === 'user').length === 1, 'UI actions must not enter the user conversation history');
assert((await cleared.call({ action: 'website_approve', productionId: clearPlan.id, planHash: (clearedReply.payload as any).website.planHash })).status === 422, 'missing package must block approval');
const pricing = environment(); const priced = await pricing.prepare(); pricing.controls.price(1600);
const repriced = await pricing.call({ action: 'website_open', productionId: priced.id });
assert(!(repriced.payload as any).website.review.ready && (repriced.payload as any).website.review.blockers.includes('price'), 'price changes must invalidate review');
assert((await pricing.call({ action: 'website_approve', productionId: priced.id, planHash: priced.hash })).status === 409 && pricing.counts().charges === 0, 'changed price must not be approved without review');
const languages = environment(); const turkishDraft = await languages.call({ action: 'revise', prompt: 'Bir film sitesi istiyorum, site İngilizce olsun.', websiteBrief: brief });
for (let i = 0; i < 2; i++) {
 const updated = await languages.call({ action: 'revise', productionId: turkishDraft.payload.productionId, prompt: 'Please review the website brief.', uiAction: true });
 assert(languages.rows.get(turkishDraft.payload.productionId).output_json.websiteAssistant.replyLanguage === 'tr' && (updated.payload as any).website.messages.filter((m: any) => m.role === 'user').length === 1, 'repeated UI actions must retain the substantive chat language');
}
const filmRequest = 'FilmAtlas adında bir film keşif sitesi istiyorum. Site İngilizce olsun ama benimle Türkçe konuş. Modern bir tasarım istiyorum. Hedef kitle filmseverler. Ana sayfa, Filmler, Hakkımızda ve İletişim sayfaları olsun. Şimdilik yalnızca statik demo ve örnek film kartları istiyorum; üyelik, ödeme ve gerçek kullanıcı yorumları olmasın.';
assert(explicitWebsiteBriefPatch('Site Türkçe olsun ama benimle İngilizce konuş.').locale === 'tr', 'Turkish website language must not be inferred from chat language');
assert(explicitWebsiteBriefPatch('Please build a Turkish website and reply in English.').locale === 'tr', 'English requests must support a separately named website language');
assert(!explicitWebsiteBriefPatch('Benimle Türkçe konuş.').locale, 'chat-only language must not change website locale');
assert(!explicitWebsiteBriefPatch('Bir site istiyorum.').brief, 'vague requests must still ask for purpose');
const film = environment();
const filmResult = await film.call({ action: 'revise', prompt: filmRequest, packId: '' });
assert(filmResult.status === 200, 'FilmAtlas natural request failed');
const filmWebsite = (filmResult.payload as any).website;
assert(filmWebsite.brief.brand === 'FilmAtlas' && filmWebsite.brief.brief === filmRequest && filmWebsite.brief.locale === 'en', 'explicit description and website language must survive without a provider');
assert(filmWebsite.brief.audience === 'filmseverler' && filmWebsite.brief.style === 'Modern' && filmWebsite.brief.pages.length === 4, 'explicit user facts must populate the brief without fabrication');
assert(!filmWebsite.missing.length && !filmWebsite.unsupported.length && filmWebsite.review.blockers.join(',') === 'package', 'only the unselected package should block this complete static brief');
assert(film.counts().charges === 0 && film.counts().generates === 0 && !(filmResult.payload as any).body.includes('site açıklaması'), 'complete chat must not claim missing description or generate');
const oldFilm = environment(); const old = await oldFilm.prepare();
const replaced = await oldFilm.call({ action: 'revise', productionId: old.id, prompt: filmRequest, packId: '', websiteBrief: { ...brief, locale: 'tr' } });
assert((replaced.payload as any).website.brief.locale === 'en' && (replaced.payload as any).website.brief.brand === 'FilmAtlas', 'latest explicit facts must override stale form and project facts');
// Reproduce the actual persisted conversation, not just a fresh single-message request.
const referenceRequest = 'https://dizipablo.org/ bu tarz bir site olacak ayrıca katagoriler kısmı yıll kısmı ve ülkeler kısmı olacak';
const legacy = environment();
const legacyInitial = await legacy.call({ action: 'revise', prompt: filmRequest, packId: '' });
const legacyId = legacyInitial.payload.productionId;
const legacyState = legacy.rows.get(legacyId).output_json.websiteAssistant;
legacyState.brief.brief = ''; legacyState.brief.locale = 'tr';
legacyState.messages.push({ role: 'assistant', content: 'Eksik bilgiler: site açıklaması, paket' });
const emptySnapshot = normalizeAssistantWebsiteBrief({});
for (const prompt of ['sana referans site örneği yazayım mı', referenceRequest, 'Tamam devam edelim']) {
 const result = await legacy.call({ action: 'revise', productionId: legacyId, prompt, websiteBrief: emptySnapshot, packId: '' });
 const website = (result.payload as any).website;
 assert(result.status === 200 && !website.missing.length && website.brief.locale === 'en', 'legacy chat facts must repair empty persisted brief despite a stale empty form snapshot');
 assert(website.review.blockers.join(',') === 'package', 'legacy follow-up must only ask for the unselected package');
}
const recoveredLegacy = legacy.rows.get(legacyId).output_json.websiteAssistant.brief;
assert(recoveredLegacy.brief.includes(filmRequest) && recoveredLegacy.brief.includes(referenceRequest), 'reference URL and categories/year/country request must survive subsequent turns');
assert(legacy.counts().charges === 0 && legacy.counts().generates === 0, 'legacy recovery must neither charge nor generate');
const editForm = await converseWebsiteBrief(normalizeAssistantWebsiteBrief(brief), [{ role: 'user', content: filmRequest }], 'Review form.', { ...brief, brief: '' }, { form_submission: true });
assert(!editForm.brief.brief, 'intentional Setup clearing must not be silently restored from history');
const originalFetch = globalThis.fetch; process.env.OPENAI_API_KEY = 'local-test-key'; let conversationalCalls = 0;
try {
  globalThis.fetch = (async () => { conversationalCalls++; return Response.json({ choices: [{ message: { content: JSON.stringify({ reply: 'We can prepare a static services website and keep revisions on the same project.', brief }) } }] }); }) as typeof fetch;
  const answer = await converseWebsiteBrief(normalizeAssistantWebsiteBrief({}), [], 'Can this be a services website?', undefined);
  assert(conversationalCalls === 1 && answer.reply.startsWith('We can prepare') && answer.brief.brand === brief.brand, 'actual conversation adapter must parse reply and structured brief');
  globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: JSON.stringify({ reply: 'Bilgileri güncelledim.', brief: { brand: '', brief: '', audience: '', style: '', pages: [], features: [], locale: 'tr' } }) } }] })) as typeof fetch;
  const incompleteProvider = environment();
  const recovered = await incompleteProvider.call({ action: 'revise', prompt: filmRequest, packId: '' });
  const recoveredWebsite = (recovered.payload as any).website;
  assert(recovered.status === 200 && !recoveredWebsite.missing.length && recoveredWebsite.brief.locale === 'en' && recoveredWebsite.brief.brief === filmRequest, 'empty provider fields and chat-language locale must not erase explicit facts');
  assert(recoveredWebsite.review.blockers.join(',') === 'package' && recoveredWebsite.messages.at(-1).content.includes('paket') && !recoveredWebsite.messages.at(-1).content.includes('site açıklaması'), 'provider omissions must not become false missing-field notices');
  globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: JSON.stringify({ reply: 'Referans talebini aldım.', brief: { brief: 'Kısa', locale: 'tr' } }) } }] })) as typeof fetch;
  const preservedReference = await legacy.call({ action: 'revise', productionId: legacyId, prompt: 'Bu bilgilerle devam.', websiteBrief: emptySnapshot, packId: '' });
  assert(!(preservedReference.payload as any).website.missing.length && (preservedReference.payload as any).website.brief.brief.includes(referenceRequest), 'short provider summaries must not erase supplied description and reference requirements');
  const contradictoryReplies = [
    'FilmAtlas için mevcut brief güncellenmiştir. Ancak, site açıklaması eksik. Lütfen site hakkında daha fazla bilgi verin, böylece brief tamamlanabilir. Diğer bilgiler doğru ve güncel.',
    'The site description is missing. Please describe the website.',
    'Die Website-Beschreibung fehlt. Bitte beschreiben Sie Ihre Website.',
    'Falta la descripción del sitio.',
    'La description du site est manquante.',
    'وصف الموقع مفقود',
    'Lütfen site açıklamasını yazın.',
  ];
  for (const contradictory of contradictoryReplies) {
    globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: JSON.stringify({ reply: contradictory, brief: {} }) } }] })) as typeof fetch;
    const checked = await legacy.call({ action: 'revise', productionId: legacyId, prompt: 'Mevcut brief bilgilerini kontrol et.', packId: '' });
    const checkedWebsite = (checked.payload as any).website;
    const checkedReply = checkedWebsite.messages.at(-1).content;
    assert(!checkedWebsite.missing.length && checkedWebsite.review.blockers.join(',') === 'package', 'server must retain complete brief with package as only blocker');
    assert(!checkedReply.includes(contradictory) && !/site açıklaması eksik|bilgi verin|description is missing/i.test(checkedReply), 'contradictory model missing-field claims must never reach the displayed or persisted reply');
    assert(checkedReply.includes('FilmAtlas') && checkedReply.includes('İngilizce') && checkedReply.includes('Eksik bilgiler: paket'), 'server reply must show actual project and website language with only true missing fields');
    assert(checked.payload.body === checkedReply, 'response body and stored chat must use the same validated reply');
  }
  globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: JSON.stringify({ reply: 'Evet, referans site adresini paylaşabilirsiniz.', brief: {} }) } }] })) as typeof fetch;
  const usefulAnswer = await legacy.call({ action: 'revise', productionId: legacyId, prompt: 'Referans paylaşabilir miyim?', packId: '' });
  assert((usefulAnswer.payload as any).body.includes('Evet, referans site adresini paylaşabilirsiniz.'), 'useful conversational answers must survive the state guard');
  globalThis.fetch = (async () => Response.json({ choices: [{ message: { content: JSON.stringify({ reply: 'Bilgileri korudum.', brief: { brief: '', brand: '', pages: [], locale: 'tr' } }) } }] })) as typeof fetch;
  const preserve = await converseWebsiteBrief(normalizeAssistantWebsiteBrief(brief), [], 'Keep the existing brief.', undefined);
  assert(preserve.brief.locale === brief.locale, 'provider must not change website language without a user request');
  assert(preserve.brief.brand === brief.brand && preserve.brief.brief === brief.brief && preserve.brief.pages.length === brief.pages.length, 'empty provider values must preserve existing facts');

} finally { globalThis.fetch = originalFetch; delete process.env.OPENAI_API_KEY; }console.log('website-assistant-integration-smoke ok');
