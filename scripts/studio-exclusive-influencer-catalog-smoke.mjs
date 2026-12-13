import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {exclusiveInfluencers,exclusiveVoiceModes,exclusiveLocations,exclusiveCommercialIdentityStatus} from "../src/lib/studio-agent/exclusive-influencers.ts";
assert.equal(exclusiveInfluencers.length,24);
assert.equal(new Set(exclusiveInfluencers.map(m=>m.slug)).size,24);
assert.equal(exclusiveInfluencers.filter(m=>m.gender==="female").length,12);
assert.equal(exclusiveInfluencers.filter(m=>m.ageGroup==="child").length,4);
assert.equal(exclusiveInfluencers.filter(m=>m.status==="provider_tested").length,9);
assert.ok(exclusiveInfluencers.every(m=>m.productionEnabled===false&&m.voiceStatus==="unassigned"));
assert.ok(exclusiveInfluencers.filter(m=>m.ageGroup==="child").every(m=>m.allowedFormats.length===1&&m.allowedFormats[0]==="reviewed_family_image"&&m.status==="planned"));
assert.ok(exclusiveVoiceModes.includes("own_recording")&&exclusiveVoiceModes.includes("own_voice_clone"));
assert.ok(exclusiveLocations.includes("custom_reference")&&exclusiveLocations.includes("custom_description"));
const route=readFileSync(new URL("../src/app/api/studio/exclusive-influencers/route.ts",import.meta.url),"utf8"),ref=readFileSync(new URL("../src/app/api/studio/reference-context/route.ts",import.meta.url),"utf8"),ui=readFileSync(new URL("../src/lib/studio-agent/conversation-client.ts",import.meta.url),"utf8");
assert.ok(route.includes("productionEnabled:false,spend:false")&&!route.includes("safetensors"));
assert.ok(ref.includes('eq("user_id",c.owner)')&&ref.includes('exclusiveChoices')&&ref.includes('a.metadata?.permission===true'));
assert.ok(ui.includes("m.ageGroup==='child'")&&ui.includes("storageConfirmed!==true")&&ui.includes("exclusiveChoices=1")&&ui.includes("providerAttached!==false"));
console.log("Exclusive catalog: 24 fictional concepts; age restrictions; independent voice/location draft checks; all paid dispatch closed");

const registry=readFileSync(new URL("../src/lib/studio-agent/exclusive-portraits.server.ts",import.meta.url),"utf8");
const portraitRoute=readFileSync(new URL("../src/app/api/studio/exclusive-influencers/portrait/[slug]/route.ts",import.meta.url),"utf8");
const registered=[...registry.matchAll(/"path": "crelavo-exclusive\/([a-z-]+)\/v1\/(?:anchor-|portraits\/0-)([a-f0-9]{64})\.(jpg|png)"/g)];
assert.equal(registered.length,20);
assert.equal(new Set(registered.map(m=>m[1])).size,20);
assert.ok(registered.every(m=>exclusiveInfluencers.some(x=>x.slug===m[1]&&x.age>=18)));
assert.ok(portraitRoute.includes("Object.hasOwn(exclusivePortraits,slug)")&&portraitRoute.includes("!==p.sha256")&&portraitRoute.includes("redirect:\"error\""));
assert.ok(route.includes("portraitUrl:")&&ui.includes("p===expected"));
console.log("Twenty allowlisted adult portraits; checksum verification; no customer references or raw weights.");

const poseRegistry=readFileSync(new URL("../src/lib/studio-agent/exclusive-poses.server.ts",import.meta.url),"utf8");
const poseRoute=readFileSync(new URL("../src/app/api/studio/exclusive-influencers/pose/[slug]/[pose]/route.ts",import.meta.url),"utf8");
const poseEntries=[...poseRegistry.matchAll(/"path": "crelavo-exclusive\/([a-z-]+)\/v1\/poses\/accepted\/([a-z0-9_]+)-([a-f0-9]{64})\.jpg"/g)];
assert.equal(poseEntries.length,130);
assert.equal(new Set(poseEntries.map(m=>m[1]+"/"+m[2])).size,130);
assert.ok(poseEntries.every(m=>exclusiveInfluencers.some(x=>x.slug===m[1]&&x.age>=18)));
const slotsSource=readFileSync(new URL("../src/lib/studio-agent/exclusive-pose-contract.ts",import.meta.url),"utf8");
const poseIds=new Set([...slotsSource.matchAll(/\["([a-z0-9_]+)",/g)].map(m=>m[1]));
assert.equal(poseIds.size,18);
assert.ok(poseEntries.every(m=>poseIds.has(m[2])));
for(const slug of ['sofia','amara','kwame','yuna','min-jun']) assert.equal(new Set(poseEntries.filter(m=>m[1]===slug).map(m=>m[2])).size,18);
assert.ok(ui.includes("/^[a-z0-9_]+$/"));
assert.ok(!poseRegistry.includes("/poses/review/"));
assert.ok(poseRoute.includes("Object.hasOwn(exclusiveAcceptedPoses,id)")&&poseRoute.includes("!==p.sha256"));
assert.ok(route.includes("exclusivePoseSlots")&&route.includes("poseTargets:")&&ui.includes("poseGallery.children.length"));
for(const slug of ['camila','matteo','camille','marcus']) assert.equal(new Set(poseEntries.filter(m=>m[1]===slug).map(m=>m[2])).size,10);
console.log("130 screened adult pose assets; private review exclusions; checksum delivery and gallery count.");

assert.equal(exclusiveCommercialIdentityStatus("camila"),"correction_required");
assert.equal(exclusiveCommercialIdentityStatus("marcus"),"correction_required");
assert.equal(exclusiveCommercialIdentityStatus("unknown"),"review_required");
assert.ok(exclusiveInfluencers.every(m=>m.productionEnabled===false));
assert.ok(route.includes("commercialIdentityStatus:exclusiveCommercialIdentityStatus(slug)")&&ui.includes("m.commercialIdentityStatus==='correction_required'"));
console.log("Training success is separate from commercial identity acceptance; corrections fail closed.");

const library=readFileSync(new URL("../src/app/dashboard/character-library/page.tsx",import.meta.url),"utf8");
const media=readFileSync(new URL("../src/app/dashboard/studio-elements/page.tsx",import.meta.url),"utf8");
const discovery=readFileSync(new URL("../src/components/StudioDiscovery.tsx",import.meta.url),"utf8");
assert.ok(library.includes('m.age>=18&&m.status==="provider_tested"')&&library.includes("exclusiveAcceptedPoses")&&library.includes("exclusiveCommercialIdentityStatus"));
assert.ok(library.includes("exclusiveModel=")&&library.includes("index:false,follow:false")&&!library.includes("safetensors"));
assert.ok(media.includes('/dashboard/character-library')&&discovery.includes('/dashboard/character-library'));
assert.ok(ui.includes("requestedExclusiveModel")&&ui.includes("m.slug===requestedExclusiveModel&&m.ageGroup!=='child'&&m.status==='provider_tested'"));
console.log("Trained adult character library, private media navigation and read-only draft preselection.");

const archives=readFileSync(new URL("../src/lib/studio-agent/exclusive-model-archives.server.ts",import.meta.url),"utf8");
const archiveSlugs=[...archives.matchAll(/"manifestPath": "crelavo-exclusive\/([a-z-]+)\/v1\/manifest-([a-f0-9]{64})\.json"/g)].map(m=>m[1]);
assert.deepEqual(archiveSlugs.sort(),exclusiveInfluencers.filter(m=>m.status==="provider_tested").map(m=>m.slug).sort());
assert.ok(archives.includes('import "server-only"')&&library.includes("exclusiveModelArchives[m.slug].version===m.identityVersion"));
assert.ok(route.includes("archiveRegistered:")&&!route.includes("manifestPath"));
console.log("Nine exact versioned archive registrations; paths and model data remain server-only.");

const studioView=readFileSync(new URL("../src/lib/studio-agent/studio-view.ts",import.meta.url),"utf8");
assert.ok(ui.includes("$('.preview-well').append(canvasRoot)")&&ui.includes("canvasRoot.append(canvasToolbar,canvasStatus,profile,previewTitle,previewFrame,canvasVoice,poseNote,poseGallery)"));
assert.ok(ui.includes("tile.onclick=()=>")&&ui.includes("setPose(m,a)")&&ui.includes("exclusive-header-button")&&ui.includes("exclusiveCanvasSelection?.owner===owner"));
assert.ok(ui.includes("m.archiveRegistered===true")&&ui.includes("These tools are independent of the selected Crelavo Exclusive character."));
assert.ok(studioView.includes("#exclusive-character-canvas .exclusive-preview-frame")&&studioView.includes("object-fit:contain"));
assert.ok(library.includes('name="country"')&&library.includes('name="gender"')&&library.includes('name="age"')&&library.includes('name="sector"')&&library.includes('uiLang'));
console.log("Exclusive Canvas shows selectable real pose references, independent draft controls, and localized server-side library filters.");

const consent=readFileSync(new URL("../src/components/GoogleAdsConversion.tsx",import.meta.url),"utf8"),gate=readFileSync(new URL("../src/components/auth/RequireFreeAccount.tsx",import.meta.url),"utf8"),frame=readFileSync(new URL("../src/components/StudioConversationFrame.tsx",import.meta.url),"utf8");
const tag=consent.slice(consent.indexOf("export function GoogleAdsTag"),consent.indexOf("export function AdvertisingPreferences"));
assert.ok(tag.includes("return null;")&&!tag.includes("<aside")&&tag.includes('next === "granted"')&&tag.includes("if (!permitted) return;"));
assert.ok(consent.includes('id="advertising-preferences"')&&consent.includes('setAdsChoice(next)'));
assert.ok(library.includes('id="character-poses"')&&!library.includes("<details>")&&library.includes("libraryUrl(m.slug)"));
assert.ok(gate.includes('"/dashboard/character-library"')&&frame.includes("crelavo-studio-open-character-library")&&ui.includes("crelavo-studio-open-character-library"));
assert.ok(studioView.includes("flex-shrink:0;min-height:clamp")&&studioView.includes("color-scheme:dark")&&ui.includes("labeled(ev"));
console.log("No global consent banner; explicit advertising opt-in; full-width pose gallery and free account navigation.");

const exclusiveContract=readFileSync(new URL("../src/lib/studio-agent/exclusive-production-contract.ts",import.meta.url),"utf8");
assert.ok(exclusiveContract.includes("ad_image_generation")&&exclusiveContract.includes("lip_sync")&&exclusiveContract.includes("live_avatar_binding"));
assert.ok(exclusiveContract.includes("model.age<18")&&exclusiveContract.includes("model.identityVersion!==p.version")&&exclusiveContract.includes("productionEnabled:false,spend:false,providerAttached:false"));
assert.ok(ref.includes('p.action==="prepare_exclusive"')&&ref.includes("archive.manifestSha256")&&ref.includes("pose.sha256")&&ref.includes('eq("user_id",owner)')&&ref.includes("tariffCredits:null")&&ref.includes("reservedCredits:0"));
assert.ok(ui.includes("action:'prepare_exclusive'")&&ui.includes("proof.manifestVerified!==true")&&ui.includes("proof.reservedCredits!==0"));
console.log("Exclusive preflight binds adult identity/version, verified private references and available wallet credits; provider dispatch and debits remain closed.");

const siteCss=readFileSync(new URL("../src/app/globals.css",import.meta.url),"utf8"),libraryCss=readFileSync(new URL("../src/app/dashboard/character-library/character-library.css",import.meta.url),"utf8");
for(const color of ["#070b18","#f8fbff","#aeb8cc","#7c5cff","#22d3ee"])assert.ok(siteCss.includes(color)&&studioView.includes(color),color);
assert.ok(!studioView.includes("#0b0a14")&&libraryCss.includes("var(--cyan)")&&libraryCss.includes("var(--purple)"));
assert.ok(library.includes("character-pose-preview")&&library.includes("preview?.[0]===id")&&!library.includes('target="_blank"'));
assert.ok(ui.includes("studioCategoryLabel(current)")&&ui.includes("studioCountryLabel(m.country)")&&ui.includes("m.niches.map(studioSectorLabel)")&&ui.includes("Asistan kredisi: "));
console.log("Shared brand palette, Turkish navigation and credits, same-page pose preview.");

const libraryI18n=readFileSync(new URL("../src/lib/studio-agent/character-library-i18n.ts",import.meta.url),"utf8"),languageControl=readFileSync(new URL("../src/components/CharacterLibraryLanguage.tsx",import.meta.url),"utf8"),siteLanguageLinks=readFileSync(new URL("../src/components/LanguagePageLinks.tsx",import.meta.url),"utf8");
for(const locale of ["en","de","fr","tr","zh"])assert.ok(libraryI18n.includes('code:"'+locale+'"')&&studioView.includes('value="'+locale+'"'));
assert.ok(libraryI18n.includes(':"en"')&&languageControl.includes('url.searchParams.set("uiLang",next)')&&languageControl.includes("clipora_language")&&languageControl.includes("aria-pressed={lang===l.code}"));
assert.ok(library.includes("libraryTranslate(lang,t,e)")&&library.includes("libraryCounts(lang,models.length,total)")&&siteLanguageLinks.includes('rememberLanguage("en")'));
console.log("Five matching public-site language controls, explicit English default, saved selection, localized library labels and retained filter/pose URL.");

const {runInNewContext}=await import("node:vm");
const localeStart=ui.indexOf("const studioUiTranslations=");
const localeEnd=ui.indexOf("function updateStudioLanguage(){",localeStart);
assert.ok(localeStart>=0&&localeEnd>localeStart);
const labels=runInNewContext("let language='en';\n"+ui.slice(localeStart,localeEnd)+"\n({translate:(value,lang)=>{language=lang;return localizedUi(value)},sector:(value,lang)=>{language=lang;return studioSectorLabel(value)},count:Object.keys(studioZhLabels).length})");
assert.ok(labels.count>=300);
for(const [en,zh] of [["Open video editor","打开视频编辑器"],["Download MP4","下载 MP4"],["Check Wan credit quote","查询 Wan 点数报价"],["Train model · 1000 credits","训练模型 · 1000 点数"],["Save reference","保存参考素材"],["Confirm and generate","确认并生成"],["Production has not started. No credits spent.","尚未开始制作，未扣除点数。"]]){
 assert.equal(labels.translate(en,"zh"),zh);
 assert.equal(labels.translate(zh,"en"),en);
 assert.equal(labels.translate(zh,"zh"),zh);
}
assert.equal(labels.translate("Create website","de"),"Website erstellen");
assert.equal(labels.translate("创建网站","fr"),"Créer un site web");
assert.equal(labels.translate("Download ZIP","es"),"Descargar ZIP");
assert.equal(labels.translate("下载 ZIP","ar"),"تنزيل ZIP");
assert.equal(labels.translate("下载 ZIP","tr"),"ZIP indir");
assert.equal(labels.sector("beauty","zh"),"美容");
assert.equal(labels.sector("beauty","en"),"beauty");
console.log("Chinese Studio production control translations, reverse switching and existing locale mappings.");

for(const [en,tr,zh] of [["Website Preview","Web sitesi önizlemesi","网站预览"],["Edit pages","Sayfaları düzenle","编辑多个页面"],["Responsive preview","Duyarlı tasarım önizlemesi","响应式预览"]]){assert.equal(labels.translate(en,"tr"),tr);assert.equal(labels.translate(en,"zh"),zh);assert.equal(labels.translate(zh,"en"),en);}
assert.ok(studioView.includes('src="/crelavo-minimal-logo.svg"'));
console.log("Website controls and official Studio logo checked.");

for(const [en,tr,zh] of [["Variations (0)","Varyasyonlar (0)","变体（0）"],["Character References & Consistency","Karakter referansları ve tutarlılık","角色参考与一致性"]]){assert.equal(labels.translate(en,"tr"),tr);assert.equal(labels.translate(en,"zh"),zh);}
console.log("Character workspace labels checked.");

assert.equal(labels.translate("Virtual Model Studio","tr"),"Sanal karakter stüdyosu");
assert.equal(labels.translate("Canvas","tr"),"Çalışma alanı");
assert.equal(labels.translate("Virtual Model Studio","zh"),"虚拟角色工作室");
console.log("Virtual model workspace title and Canvas translations checked.");
