import { studioWorkspaceStyles, studioWorkspaceScript } from './workspace';
// Shared Studio shell for all 37 catalog categories. No demo media or generated-result placeholders.
export const studioViewTemplate=String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crelavo AI Studio</title><style>
:root{--bg:#0b0a14;--surface:#100e1d;--panel:#181326;--line:#2a253b;--muted:#a99fb9;--accent:#bd64ff;--text:#f4f0ff}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,system-ui,sans-serif;font-size:13px}button,input,textarea,select{font:inherit;color:inherit}button{cursor:pointer;border:1px solid var(--line);border-radius:8px;background:#201a2d;padding:8px 11px}button:hover:not(:disabled){background:#30223f}button:disabled{opacity:.43;cursor:not-allowed}button:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:3px}[hidden]{display:none!important}.studio{display:grid;grid-template-columns:196px minmax(0,1fr) 340px;grid-template-rows:62px minmax(0,1fr);height:100dvh;overflow:hidden}.studio-header{grid-column:1/-1;display:flex;align-items:center;gap:24px;padding:0 20px;border-bottom:1px solid var(--line);background:#110e1c}.brand{width:160px;font-weight:800;font-size:25px;letter-spacing:-1px;white-space:nowrap}.brand span{color:var(--accent)}.header-title{display:flex;align-items:center;gap:11px;flex:1}.header-title strong{font-size:16px}.header-title small{display:block;color:var(--muted);font-size:10px;margin-top:3px}.global-modes{display:flex;gap:4px;padding:3px;border:1px solid var(--line);border-radius:10px}.primary{background:linear-gradient(115deg,#a246f5,#6728e3);border-color:#9250db;color:white}.sidebar{background:var(--surface);border-right:1px solid var(--line);min-height:0;display:flex;flex-direction:column;padding:18px 10px;gap:14px}.sidebar-heading{font-size:10px;text-transform:uppercase;letter-spacing:1.5px;color:var(--muted);margin:8px 9px}.sidebar-main{background:linear-gradient(115deg,#a246f5,#6728e3);border:none;text-align:left;font-weight:650;padding:11px}.categories{overflow:auto;min-height:0;flex:1;scrollbar-width:thin;scrollbar-color:#49345e transparent}.group-title{font-size:10px;letter-spacing:1px;color:var(--muted);margin:19px 9px 7px}.category{display:flex;align-items:center;gap:9px;padding:9px 10px;width:100%;border:0;background:transparent;text-align:left;font-size:11px;color:#c6bed5;margin:2px 0}.category.active{background:#352047;color:white;border-left:2px solid var(--accent)}.category i{font-style:normal;color:#c49be7;width:15px;text-align:center}.project-nav{border-top:1px solid var(--line);padding-top:12px;max-height:210px;overflow:auto;flex-shrink:0}.project-nav>button{width:100%;text-align:left;background:transparent}.saved-list{display:grid;gap:5px;margin-top:8px}.saved-list button{text-align:left;font-size:11px;overflow-wrap:anywhere}.sidebar-note{font-size:10px;color:var(--muted);line-height:1.6;padding:0 8px}.work{min-width:0;min-height:0;padding:16px;display:flex;flex-direction:column;gap:8px}.workspace-title{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px}.workspace-title h1{font-size:17px;margin:0 0 4px}.workspace-title small{color:var(--muted);font-size:10px}.quiet{font-size:10px;color:var(--muted);white-space:nowrap}.tabs{display:flex;gap:4px;align-items:center;border-bottom:1px solid var(--line);padding-bottom:9px;flex-shrink:0}.tabs button{border:0;background:transparent;font-size:11px;color:var(--muted);padding:8px 11px}.tabs button.active{color:white;background:#2d203d}.tabs .space{flex:1}.canvas{position:relative;flex:1;min-height:0;min-width:0;background:radial-gradient(ellipse at 50% 38%,#1e172b,#110e1b 70%);border:1px solid var(--line);border-radius:12px;overflow:hidden}.empty{height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;padding:30px;gap:13px}.empty-symbol{display:grid;place-items:center;width:58px;height:58px;border:1px solid #60427c;border-radius:16px;color:var(--accent);font-size:26px;background:#271a36}.empty h2{font-size:21px;margin:4px 0}.empty p{color:var(--muted);line-height:1.7;max-width:370px;margin:0;font-size:12px}.empty .empty-actions{display:flex;gap:8px;margin-top:9px}.canvas-state{position:absolute;left:12px;top:12px;font-size:10px;background:#181121e8;border:1px solid var(--line);padding:6px 8px;border-radius:7px;z-index:2;pointer-events:none}.site-stage{height:100%;width:100%;padding:38px 12px 12px;display:flex;justify-content:center;align-items:flex-start;overflow:hidden}.site-wrapper{position:relative;flex-shrink:0}.site-wrapper iframe{border:0;background:white;display:block;transform-origin:top left}.aux-panel{position:absolute;inset:0;padding:25px;overflow:auto;background:var(--surface)}.aux-panel h2{font-size:17px}.aux-panel p,.aux-panel dd{color:var(--muted);line-height:1.8}.aux-panel dl{display:grid;grid-template-columns:130px minmax(0,1fr);gap:12px}.aux-panel dt{font-weight:600}.aux-panel dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.category-tools{display:flex;align-items:center;gap:7px;flex-shrink:0;min-height:42px;flex-wrap:wrap}.category-tools strong{font-size:10px;color:var(--muted);font-weight:500;margin-right:4px}.category-tools button{font-size:10px;padding:7px 9px}.website-controls{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.website-controls select{background:#21192d;border:1px solid var(--line);border-radius:7px;padding:6px;max-width:150px}.website-controls button[aria-pressed=true]{color:white;border-color:#8654ae;background:#39244d}.assistant{border-left:1px solid var(--line);background:var(--surface);display:flex;flex-direction:column;min-height:0;padding:0 16px}.assistant-header{display:flex;align-items:center;gap:10px;padding:18px 0 12px;flex-shrink:0;position:relative}.assistant-avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:linear-gradient(130deg,#c16aff,#6931c5);font-size:20px}.assistant-header strong{font-size:13px}.assistant-header small{display:block;font-size:10px;color:var(--muted);margin-top:4px}.assistant-header .assistant-details{margin-left:auto}.assistant-details summary{cursor:pointer;list-style:none;font-size:19px;padding:4px}.assistant-details summary::-webkit-details-marker{display:none}.assistant-popover{position:absolute;right:0;top:58px;width:290px;max-height:min(440px,65dvh);overflow:auto;z-index:20;box-shadow:0 18px 40px #0008;background:#21172e;border:1px solid #503665;border-radius:10px;padding:15px;display:grid;gap:11px;font-size:11px}.assistant-popover label{display:grid;gap:6px}.assistant-popover select{background:#30213d;border:1px solid #5b3d72;border-radius:7px;padding:7px}.b2-context{font-size:10px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--muted);max-height:120px;overflow:auto}.b2-notice{font-size:10px;color:var(--muted);line-height:1.6}.b2-card{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 0 13px;border-bottom:1px solid var(--line);flex-shrink:0}.b2-wallets{display:flex;gap:6px;flex-wrap:wrap}.b2-wallets span{font-size:9px;color:#c9bbd9;border:1px solid #382944;border-radius:6px;padding:5px 6px}.mode-badge{font-size:9px;color:#c6a6e2}.chat{flex:1;min-height:0;overflow:auto;padding:17px 0;scrollbar-width:thin;scrollbar-color:#49345e transparent}.message{border:1px solid #342b44;background:#21192e;border-radius:11px;padding:13px 12px;font-size:12px;line-height:1.75;margin-bottom:12px;white-space:pre-wrap;overflow-wrap:anywhere}.message.user{margin-left:27px;background:#352047;border-color:#503265}.message.error{border-color:#876358}.b2-choices{display:flex;gap:6px;flex-wrap:wrap}.b2-choices button{font-size:10px;padding:7px 9px;background:transparent;border-color:#654081}.composer{border-top:1px solid var(--line);padding:13px 0 14px;flex-shrink:0}.composer-box{border:1px solid #514066;border-radius:11px;background:#1b1427;padding:10px}.composer textarea{display:block;width:100%;height:53px;min-height:53px;max-height:110px;resize:vertical;border:none;background:transparent;outline:none!important;font-size:12px;line-height:1.6}.composer-actions{display:flex;align-items:center;gap:9px;margin-top:7px}.composer-actions button{font-size:11px;padding:7px 9px}.composer-actions #send{margin-left:auto}.composer-footnote{font-size:9px;color:var(--muted);padding-top:7px}.mobile{display:none}
@media(min-width:1600px){.studio{grid-template-columns:208px minmax(0,1fr) 355px}.work{padding:18px}.canvas{border-radius:14px}}
@media(max-width:1100px) and (min-width:901px){.studio{grid-template-columns:172px minmax(0,1fr) 310px}.studio-header{gap:12px}.brand{width:138px}.work{padding:12px;gap:9px}.category{font-size:10px}}
@media(max-width:900px){.studio{grid-template-columns:minmax(0,1fr);grid-template-rows:56px 43px minmax(0,1fr)}.studio-header{padding:0 12px;gap:12px}.brand{font-size:21px;width:auto}.header-title strong{font-size:12px}.header-title small,.global-modes{display:none}.mobile{grid-row:2;grid-column:1;display:flex;gap:5px;padding:6px 10px;border-bottom:1px solid var(--line)}.mobile button{flex:1;font-size:11px;padding:5px}.mobile button.active{background:#39244d;border-color:#8654ae}.sidebar,.work,.assistant{grid-row:3;grid-column:1;display:none}.studio[data-panel=categories] .sidebar{display:flex}.studio[data-panel=canvas] .work{display:flex}.studio[data-panel=assistant] .assistant{display:flex}.sidebar{padding:12px}.work{padding:10px;gap:9px}.assistant{padding:0 14px}.empty{padding:18px}.tabs button{padding:7px;font-size:10px}.workspace-title h1{font-size:15px}.category-tools{gap:5px}.category-tools strong{width:100%}.category-tools button{padding:6px 8px}.assistant-popover{max-height:55dvh}.aux-panel dl{grid-template-columns:1fr}.aux-panel dd{padding-bottom:8px}}
.studio-locale-control{display:flex;align-items:center;gap:7px;margin-left:auto;white-space:nowrap;color:var(--muted);font-size:11px}.studio-locale-control select{background:#201a2d;border:1px solid #503265;color:var(--text);border-radius:8px;padding:7px;max-width:135px}.studio-beta{white-space:nowrap}.studio-header{min-width:0}.header-title{min-width:80px}.global-modes{flex-shrink:1;min-width:0;overflow-x:auto}.global-modes button{flex-shrink:0}@media(max-width:1060px){.studio-header{gap:8px;padding:0 12px}.brand{width:auto;font-size:20px}.header-title{display:none}.studio-beta{display:none}.studio-locale-control{margin-left:auto}}@media(max-width:700px){.studio-locale-control span{display:none}.studio-locale-control select{max-width:100px}.global-modes{max-width:44vw}}/* Reference Studio layout: one coherent editing surface, no appended panels. */
.studio{grid-template-columns:210px minmax(0,1fr) 390px;background:#0d0b17}
.studio-header{gap:14px;padding:0 18px}
.studio-header .global-modes{max-width:min(49vw,680px)}
.sidebar{padding:14px 10px;background:#100e1a}
.work{padding:12px 14px;gap:9px;background:#0e0c17}
.assistant{background:#110e1b;border-left:1px solid #30243c}
.tabs{border-bottom:1px solid #332641;gap:5px}
.tabs button.active{background:linear-gradient(110deg,#963de2,#6930b6);color:#fff;border-radius:9px;font-weight:650}
.canvas{background:radial-gradient(ellipse at 55% 40%,#21152d 0%,#110d1c 72%)}
.canvas-rail{width:42px;gap:8px;background:#151020}
.canvas-rail button{width:33px;height:33px}
.workspace-lower{background:#130f20;padding:11px;border-color:#342641}
.workspace-lower .studio-video-strip{padding:8px 2px}
.assistant-header{border-bottom:1px solid #32253d}
.studio-website-progress,.studio-category-plan{box-shadow:none!important}
@media(min-width:1560px){.studio{grid-template-columns:220px minmax(0,1fr) 415px}.work{padding:14px 18px}.assistant{padding:0 18px}}
@media(min-width:901px) and (max-width:1200px){.studio{grid-template-columns:188px minmax(0,1fr) 318px}.work{padding:10px}.assistant{padding:0 10px}.studio-header .global-modes{max-width:50vw}}
@media(max-width:900px){.studio{grid-template-columns:1fr;grid-template-rows:114px 43px minmax(0,1fr)}.work{padding:8px}.assistant{padding:0 12px}}
/* Header is one coherent Studio toolbar. Never clip half a control. */
.studio-header{box-sizing:border-box;min-width:0;gap:12px;padding-inline:14px}
.studio-header .brand{flex:0 0 132px;width:132px}
.studio-header .header-title{flex:0 0 116px;min-width:0}
.studio-header .global-modes{flex:0 1 auto;max-width:none;min-width:0;overflow:visible;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:4px}
.studio-header .global-modes button{white-space:nowrap;overflow:visible;text-overflow:clip;flex-shrink:0;font-size:11px;padding:7px 10px;line-height:1.2}
.studio-header .studio-locale-control{flex:0 0 auto;margin-left:auto}
.studio-header .studio-beta{flex:0 0 auto}
@media(min-width:901px) and (max-width:1550px){
 .studio{grid-template-rows:86px minmax(0,1fr)}
 .studio-header{display:grid;grid-template-columns:1fr auto auto;grid-template-rows:36px 34px;align-content:center;gap:2px 12px}
 .studio-header .brand{grid-column:1;grid-row:1;align-self:center}
 .studio-header .header-title{display:none}
 .studio-header .studio-locale-control{grid-column:2;grid-row:1}
 .studio-header .studio-beta{grid-column:3;grid-row:1}
 .studio-header .global-modes{grid-column:1/-1;grid-row:2;max-width:100%;width:100%;align-self:center;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;scroll-snap-type:x proximity}
 .studio-header .global-modes button{scroll-snap-align:start}
}
@media(max-width:900px){
 .studio-header .global-modes{overflow:visible;max-width:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));width:100%}
 .studio-header .global-modes button{min-width:0;font-size:10px;padding:6px 3px;white-space:normal;word-break:normal}
 .studio-header .brand{flex:0 0 auto;width:auto}
}
${studioWorkspaceStyles}
.studio[data-category="website"] .site-stage{padding:10px 8px 12px}
.studio[data-category="website"] .canvas-source{display:none}
.studio[data-category="website"][data-website-focus="true"]{grid-template-columns:minmax(0,1fr)}
.studio[data-category="website"][data-website-focus="true"] .sidebar,.studio[data-category="website"][data-website-focus="true"] .assistant,.studio[data-category="website"][data-website-focus="true"] .canvas-rail,.studio[data-category="website"][data-website-focus="true"] .category-tools{display:none}
.studio[data-category="website"][data-website-focus="true"] .work{grid-column:1/-1;padding:8px;display:flex;min-height:0}
.studio[data-category="website"][data-website-focus="true"] .workspace-lower{padding:6px}
/* Website focus is an edge-to-edge landscape workbench, not a resized grid column. */
.studio[data-category="website"][data-website-focus="true"] .work{position:fixed;inset:0;z-index:50;width:100%;height:100dvh;max-width:none;max-height:none;display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:6px;background:#100e1b;overflow:hidden}
.studio[data-category="website"][data-website-focus="true"] .workspace-title{flex:0 0 auto;min-height:30px;margin:0;padding:0 8px}
.studio[data-category="website"][data-website-focus="true"] .workspace-title h1{font-size:16px;margin:0}
.studio[data-category="website"][data-website-focus="true"] .workspace-title small{display:none}
.studio[data-category="website"][data-website-focus="true"] .tabs{flex:0 0 auto;margin:0;padding:2px 8px}
.studio[data-category="website"][data-website-focus="true"] .canvas-row{flex:1 1 0;min-height:0;min-width:0;width:100%;max-width:none;overflow:hidden}
.studio[data-category="website"][data-website-focus="true"] .canvas{flex:1 1 0;align-self:stretch;width:100%;height:100%;max-width:none;max-height:none;min-height:0;border:0;border-radius:6px;justify-content:flex-start}
.studio[data-category="website"][data-website-focus="true"] .preview-well{flex:1 1 0;min-height:0;min-width:0;width:100%;height:100%;max-width:none;max-height:none;aspect-ratio:auto}
.studio[data-category="website"][data-website-focus="true"] .site-stage{width:100%;height:100%;max-width:none;min-height:0;padding:0;align-items:flex-start;justify-content:center}
.studio[data-category="website"][data-website-focus="true"] .canvas-caption{display:none}
.studio[data-category="website"][data-website-focus="true"] .workspace-lower{flex:0 0 auto;padding:4px 8px;border:0;border-radius:0}
.studio[data-category="website"][data-website-focus="true"] .workspace-lower>h3,.studio[data-category="website"][data-website-focus="true"] .workspace-lower .lower-actions{display:none}
.studio[data-category="website"][data-website-focus="true"] .website-workbench{display:block}
.studio[data-category="website"][data-website-focus="true"] .website-controls{display:flex;align-items:center;gap:6px;min-height:32px}
.studio[data-category="website"][data-website-focus="true"] #website-focus{margin-left:auto;white-space:nowrap}
@media(max-width:900px){.studio[data-category="website"][data-website-focus="true"] .work{padding:4px;gap:3px}.studio[data-category="website"][data-website-focus="true"] .website-controls{flex-wrap:wrap}.studio[data-category="website"][data-website-focus="true"] #website-focus{margin-left:0}}

/* Give the video canvas priority without changing other categories or mobile tabs. */
@media(min-width:901px){
 .studio[data-kind="video"]{grid-template-columns:210px minmax(0,1fr) clamp(260px,21vw,310px)}
 .studio[data-kind="video"] .assistant{min-width:0;padding-inline:12px}
 .studio[data-kind="video"] .assistant-header{gap:7px}
 .studio[data-kind="video"] .assistant-popover{width:min(280px,100%)}
 .studio[data-kind="video"] .work{padding-inline:10px;gap:6px}
 .studio[data-kind="video"] .canvas-rail{width:36px}
 .studio[data-kind="video"] .canvas-rail button{width:29px;height:29px}
 .studio[data-kind="video"] .workspace-lower{padding:7px}
 .studio[data-kind="video"] .workspace-lower .studio-video-strip{padding-block:4px}
 .studio[data-kind="video"] .studio-video-strip button{min-height:58px}
}
@media(min-width:901px) and (max-width:1200px){
 .studio[data-kind="video"]{grid-template-columns:188px minmax(0,1fr) 260px}
}
@media(min-width:1560px){
 .studio[data-kind="video"]{grid-template-columns:220px minmax(0,1fr) 310px}
}

/* Desktop video workspace: one compact title/reference/tab row above the player. */
.workspace-toolbar{display:contents}
@media(min-width:901px){
 .studio[data-kind="video"] .workspace-toolbar{display:flex;align-items:center;gap:12px;min-width:0;flex-shrink:0;border-bottom:1px solid var(--line);padding:0 0 4px}
 .studio[data-kind="video"] .workspace-title{min-width:0;min-height:28px;gap:7px;flex:0 1 auto}
 .studio[data-kind="video"] .workspace-title>div{min-width:0}
 .studio[data-kind="video"] .workspace-title h1{font-size:14px;line-height:1.3;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px}
 .studio[data-kind="video"] .workspace-title small{display:none}
 .studio[data-kind="video"] #add-reference{font-size:10px;padding:5px 7px;white-space:nowrap;flex-shrink:0}
 .studio[data-kind="video"] .tabs{flex:1;min-width:0;gap:2px;overflow-x:auto;scrollbar-width:thin;border:0;padding:0}
 .studio[data-kind="video"] .tabs button{flex-shrink:0;padding:5px 8px}
 .studio[data-kind="video"] .tabs .quiet{font-size:10px;min-width:0;max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .studio[data-kind="video"] .canvas-row{min-height:0;flex:1 1 0}
 .studio[data-kind="video"] .canvas{min-height:0;justify-content:flex-start}
 .studio[data-kind="video"] .preview-well{flex:1 1 0;min-height:0;min-width:0;width:100%;max-width:100%;max-height:none;height:auto;aspect-ratio:auto;border:0}
 .studio[data-kind="video"] .site-stage,.studio[data-kind="video"] .site-wrapper{min-height:0;max-height:100%}
 .studio[data-kind="video"] .studio-video{width:100%;height:100%;max-height:100%;object-fit:contain}
}
@media(min-width:1201px){
 .studio[data-kind="video"]{grid-template-rows:52px minmax(0,1fr)}
 .studio[data-kind="video"] .studio-header{display:flex;flex-wrap:nowrap;gap:12px}
 .studio[data-kind="video"] .studio-header .header-title{display:none}
 .studio[data-kind="video"] .studio-header .global-modes{display:flex;flex:1 1 auto;width:auto;min-width:0;max-width:none;flex-wrap:nowrap;overflow-x:auto}
 .studio[data-kind="video"] .studio-header .studio-locale-control{margin-left:auto}
}

/* AI Video: actual workspace tabs live in the main header on desktop.
 * No duplicate reference button or inactive rail. The composer and Assets
 * keep file selection and reference library available. */
.studio[data-category="video"] .canvas-rail,
.studio[data-category="video"] #category-tools,
.studio[data-category="video"] #add-reference{display:none!important}
.studio[data-category="video"] .canvas-row{gap:0}
.studio[data-category="video"] .canvas-caption{display:none}
.studio[data-category="video"] .workspace-toolbar{min-width:0}
@media(min-width:901px){
 .studio[data-category="video"]{grid-template-rows:52px minmax(0,1fr)}
 .studio[data-category="video"] .studio-header{display:flex;flex-wrap:nowrap;gap:8px;padding-inline:10px}
 .studio[data-category="video"] .studio-header .brand{flex:0 0 auto;width:auto;font-size:22px}
 .studio[data-category="video"] .studio-header .header-title,
 .studio[data-category="video"] .studio-header .studio-beta{display:none}
 .studio[data-category="video"] .studio-header .global-modes{display:flex;flex:0 1 auto;width:auto;min-width:190px;max-width:none;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}
 .studio[data-category="video"] .studio-header .global-modes button{padding:6px 8px}
 .studio[data-category="video"] .studio-header .workspace-toolbar{display:flex;align-items:center;flex:1 1 340px;min-width:150px;border:0;padding:0;gap:0}
 .studio[data-category="video"] .studio-header .workspace-title{display:none}
 .studio[data-category="video"] .studio-header .tabs{flex:1;min-width:0;display:flex;align-items:center;overflow-x:auto;scrollbar-width:thin;padding:0;gap:3px;border:0}
 .studio[data-category="video"] .studio-header .tabs button{flex-shrink:0;padding:6px 8px;font-size:11px}
 .studio[data-category="video"] .studio-header .tabs .space{display:none}
 .studio[data-category="video"] .studio-header #view-status{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
 .studio[data-category="video"] .studio-header .studio-locale-control{margin-left:0;flex-shrink:0}
 .studio[data-category="video"] .studio-header .studio-locale-control select{max-width:105px}
 .studio[data-category="video"] .work{padding-top:5px;gap:6px}
 .studio[data-category="video"] .canvas-row{flex:1 1 0;min-height:0}
 .studio[data-category="video"] .preview-well{flex:1 1 0;width:100%;height:auto;min-height:0;max-height:none;aspect-ratio:auto}
 .studio[data-category="video"] .studio-video-clip-actions [data-studio-clip-editor]{display:none}
}


.studio-nav-head,.studio-assistant-toggle{display:none}
@media(min-width:901px){
.studio:not([data-website-focus="true"]){grid-template-columns:52px minmax(0,1fr) clamp(260px,23vw,340px)}
.studio:not([data-website-focus="true"])[data-nav-pinned="true"]{grid-template-columns:244px minmax(0,1fr) clamp(260px,23vw,340px)}
.studio:not([data-website-focus="true"])[data-assistant-hidden="true"]{grid-template-columns:52px minmax(0,1fr) 0}
.studio:not([data-website-focus="true"])[data-assistant-hidden="true"][data-nav-pinned="true"]{grid-template-columns:244px minmax(0,1fr) 0}
.studio:not([data-website-focus="true"]) .sidebar{grid-column:1;grid-row:2;position:relative;z-index:35;width:52px;padding:8px 5px;gap:8px;overflow:hidden;align-self:stretch}
.studio:not([data-website-focus="true"]) .sidebar:hover,.studio:not([data-website-focus="true"]) .sidebar:focus-within,.studio[data-nav-open="true"]:not([data-website-focus="true"]) .sidebar,.studio[data-nav-pinned="true"]:not([data-website-focus="true"]) .sidebar{width:244px;padding:10px;box-shadow:12px 0 28px #0005}
.studio-nav-head{display:flex;align-items:center;gap:6px;flex-shrink:0}
.studio-nav-trigger{width:40px;height:38px;padding:0;font-size:19px;flex-shrink:0}
.studio-nav-pin{margin-left:auto;padding:6px 9px;white-space:nowrap}
.studio:not([data-nav-open="true"]):not([data-nav-pinned="true"]) .sidebar:not(:hover):not(:focus-within)>:not(.studio-nav-head):not(.studio-nav-shortcuts),.studio:not([data-nav-open="true"]):not([data-nav-pinned="true"]) .sidebar:not(:hover):not(:focus-within) .studio-nav-pin{visibility:hidden;pointer-events:none}
.studio .sidebar .category{font-size:12px;min-height:34px}
.studio .sidebar .category-group>summary{font-size:11px}
.studio .work{grid-column:2;grid-row:2}
.studio .assistant{grid-column:3;grid-row:2;min-width:0}
.studio[data-assistant-hidden="true"] .assistant{display:none}
.studio-header .studio-assistant-toggle{display:block;flex-shrink:0;white-space:nowrap;padding:6px 8px}
.studio[data-category="website"][data-website-focus="true"] .work{grid-column:1/-1}
}

/* The editor has its own media library and inspector; no nested sidebars. */
.studio[data-video-editor="true"] .sidebar,.studio[data-video-editor="true"] .assistant,.studio[data-video-editor="true"] .workspace-lower,.studio[data-video-editor="true"] .category-tools,.studio[data-video-editor="true"] .website-controls,.studio[data-video-editor="true"] .canvas-rail,.studio[data-video-editor="true"] .work>.workspace-toolbar{display:none!important}
.studio[data-video-editor="true"] .work{grid-column:1/-1!important;min-height:0;padding:5px!important;gap:0!important}
.studio[data-video-editor="true"] .canvas-row,.studio[data-video-editor="true"] .canvas{flex:1 1 0!important;min-height:0!important;max-height:none!important;width:100%!important;overflow:hidden}
.studio[data-video-editor="true"] #aux-panel{display:flex;flex-direction:column;inset:0;z-index:10;padding:0!important;overflow:hidden!important}
.studio-editor-return-bar{display:flex;align-items:center;gap:14px;padding:5px 10px;border-bottom:1px solid var(--line);flex:none;background:#171321}
.studio-editor-return-bar button{padding:5px 10px;font-size:11px}
@media(max-width:900px){.studio[data-video-editor="true"] .work{grid-row:3;display:flex!important}.studio[data-video-editor="true"] .mobile{visibility:hidden}}

.studio[data-video-editor="true"] #studio-video-production-settings{display:none!important}
.studio[data-video-editor="true"] .studio-header{display:none!important}
.studio[data-video-editor="true"]{grid-template-rows:minmax(0,1fr)!important}
.studio[data-video-editor="true"] .work{grid-row:1!important;padding:0!important}
.studio[data-video-editor="true"] .canvas{border:0!important;border-radius:0!important}
.studio[data-video-editor="true"] .studio-editor-return-bar{position:relative;min-height:34px;padding:4px 10px}
.studio[data-video-editor="true"] .studio-editor-return-bar strong{font-size:11px;color:var(--muted)}
@media(max-width:900px){.studio[data-video-editor="true"] .mobile{display:none!important}}

/* Compact shortcuts remain available while the shared category drawer is closed. */
.studio-nav-shortcuts{display:none}
@media(min-width:901px){
.studio:not([data-website-focus="true"]) .sidebar{padding-inline:5px}
.studio:not([data-nav-pinned="true"]) .sidebar:not(:hover):not(:focus-within)>.studio-nav-shortcuts{visibility:visible;pointer-events:auto;display:flex}
.studio-nav-shortcuts{flex-direction:column;gap:5px;flex-shrink:0;align-items:center}
.studio-nav-shortcuts button{width:39px;height:38px;padding:0;display:grid;place-items:center;background:transparent;border-color:transparent;color:#c9b4e3}
.studio-nav-shortcuts button[aria-current="true"]{color:#fff;background:#352047;border-color:#67428b}
.studio-nav-shortcuts svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.studio .sidebar:hover>.studio-nav-shortcuts,.studio .sidebar:focus-within>.studio-nav-shortcuts,.studio[data-nav-open="true"] .sidebar>.studio-nav-shortcuts,.studio[data-nav-pinned="true"] .sidebar>.studio-nav-shortcuts{display:flex;flex-direction:row;flex-wrap:wrap;justify-content:flex-start;gap:3px}
}
.studio .aux-panel{color:var(--text);padding:clamp(12px,2vw,24px);scrollbar-width:thin}
.studio .aux-panel>h2{margin:0 0 14px;font-size:18px;font-weight:650;letter-spacing:-.2px}
.studio .aux-panel>h3{margin:16px 0 8px;font-size:13px;color:var(--text)}
.studio .aux-panel>p{max-width:80ch;font-size:13px;color:var(--muted);line-height:1.65}
.studio .aux-panel>dl{padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.studio .aux-panel button{min-height:30px}

@media(min-width:901px){
.studio .sidebar>.studio-nav-shortcuts{visibility:visible!important;pointer-events:auto!important;display:flex!important;position:relative;flex-shrink:0}
.studio:not([data-nav-pinned="true"]):not([data-nav-open="true"]) .sidebar:not(:hover):not(:focus-within)>.studio-nav-shortcuts{flex-direction:column;align-items:center}
}
</style></head><body><div class="studio" data-panel="canvas"><header class="studio-header"><div class="brand"><span>✦</span> Crelavo</div><div class="header-title"><div><strong>AI Studio</strong><small>Create, edit and produce</small></div></div><nav class="global-modes" aria-label="Çalışma menüsü"><button class="primary" data-global="create" disabled title="Gerçek üretim bu aşamada kapalı">＋ Create</button><button data-global="edit" disabled title="Düzenleme aracı bağlı değil">Edit</button><button data-global="enhance" disabled title="Geliştirme aracı bağlı değil">Enhance</button><button data-global="upscale" disabled title="Büyütme aracı bağlı değil">Upscale</button><button data-global="translate" disabled title="Çeviri aracı bağlı değil">Translate</button><button data-global="export" disabled title="Dışa aktarma aracı bağlı değil">Export</button></nav><label class="studio-locale-control" for="studio-ui-language"><span id="studio-language-label">Language</span><select id="studio-ui-language" aria-label="Studio interface language"><option value="en">EN · English</option><option value="tr">TR · Türkçe</option><option value="de">DE · Deutsch</option><option value="es">ES · Español</option><option value="fr">FR · Français</option><option value="ar">AR · العربية</option></select></label><button type="button" class="studio-assistant-toggle" aria-pressed="false" title="Hide assistant">✦ AI</button><span class="quiet studio-beta">Studio V2</span></header><nav class="mobile" aria-label="Studio panelleri"><button data-panel="categories">Categories</button><button data-panel="canvas" class="active">Canvas</button><button data-panel="assistant">Assistant</button></nav><aside class="sidebar" aria-label="Studio navigation"><div class="studio-nav-head"><button type="button" class="studio-nav-trigger" aria-label="Toggle navigation" aria-expanded="false" title="Toggle navigation">☰</button><button type="button" class="studio-nav-pin" aria-pressed="false" title="Pin navigation">Pin</button></div><nav class="studio-nav-shortcuts" aria-label="Quick categories"></nav><button class="sidebar-main" id="studio-home">✦ AI Studio</button><div id="categories" class="categories"></div><section class="project-nav"><button id="b2-saved-sites">▤ Projelerim</button><div id="saved-websites" class="saved-list" hidden></div><label class="sidebar-note">Chat projects<select id="b2-projects" aria-label="Kayıtlı sohbetler" style="width:100%;margin-top:6px;background:#201a2d;border:1px solid #382944;padding:6px;border-radius:6px"><option>Saved chats</option></select></label></section><div class="sidebar-note">One workspace for all your projects.<br>Production is not enabled for all tools.</div></aside><main class="work"><div class="workspace-toolbar"><div class="workspace-title"><div><h1 id="project-title">New project</h1><small id="category-title">Website workspace</small></div><button id="add-reference">＋ Referans</button></div><nav class="tabs" aria-label="Çalışma alanı sekmeleri"><button data-view="canvas" class="active">Canvas</button><button data-view="brief">Brief & Plan</button><button data-view="assets">References</button><span class="space"></span><span class="quiet" id="view-status">No output yet</span></nav></div><div class="canvas-row"><aside class="canvas-rail" aria-label="Canvas düzenleme araçları"></aside><section class="canvas" aria-label="Proje Canvas" data-state="empty"><div id="canvas-caption" class="canvas-caption"></div><div class="preview-well"><div id="empty" class="empty"><div class="empty-symbol">▧</div><h2 id="empty-title">Your website Canvas is empty</h2><p id="empty-description">Describe your website to the assistant or open a saved project.</p><div class="empty-actions"><button id="start-conversation" class="primary">Start with assistant</button><button id="open-projects">Open project</button></div></div><div id="site-stage" class="site-stage" hidden><div id="site-wrapper" class="site-wrapper"></div></div><span id="canvas-source" class="canvas-state" hidden>Existing website · read only</span></div><div id="playback" class="playback" hidden><button disabled aria-label="Video oynat">▶</button><span>00:00 / —</span><span class="seek" aria-hidden="true"></span><button disabled aria-label="Video sesini aç">♫</button><button disabled aria-label="Video ayarları">⚙</button><button disabled aria-label="Video tam ekran">⛶</button></div><section id="aux-panel" class="aux-panel" hidden></section></section></div><div class="website-controls" id="website-controls"><select id="website-pages" aria-label="Website sayfası" disabled><option>Sayfa yok</option></select><button data-device="desktop" aria-pressed="true">Desktop</button><button data-device="tablet" aria-pressed="false">Tablet</button><button data-device="mobile" aria-pressed="false">Mobile</button><button id="refresh-preview">↻ Yenile</button><button id="website-focus" type="button" aria-pressed="false">⛶ Geniş çalışma alanı</button><span id="preview-scale" class="quiet"></span></div><section id="workspace-lower" class="workspace-lower" aria-label="Kategori çalışma alanı"></section><div class="category-tools" id="category-tools"></div></main><aside class="assistant" aria-label="AI Assistant"><div class="assistant-header"><div class="assistant-avatar">✦</div><div><strong>Crelavo AI Assistant</strong><small>Your creative partner</small></div><details class="assistant-details"><summary aria-label="Sohbet ayarları">•••</summary><div class="assistant-popover"><label>Conversation language<select id="b2-language"></select></label><label>Workspace mode<select id="b2-mode"></select></label><button id="b2-new-project">New chat project</button><p class="b2-notice" id="b2-mode-note"></p><button class="workspace-brief" data-view="brief">Brief & Plan</button><strong>Project context</strong><div id="b2-context" class="b2-context"></div><button id="b2-defaults">Use defaults</button></div></details></div><section id="b2-card" class="b2-card" aria-label="Kredi göstergeleri"><div class="b2-wallets"><span id="b2-assistant-balance">Assistant Credits: —</span><span id="b2-production-balance">Production Credits: —</span></div><span id="mode-badge" class="mode-badge">Demo · simülasyon</span></section><div class="chat"><div id="messages" aria-live="polite"></div><div id="b2-choices" class="b2-choices"></div></div><footer class="composer"><div class="composer-box"><textarea id="prompt" aria-label="Asistana mesaj" placeholder="Bir mesaj yazın…"></textarea><div class="composer-actions"><button id="b2-file-button" aria-label="Dosya seç">＋ File</button><button id="send" class="primary">Send message ↗</button></div><div id="b2-attachment" class="b2-notice"></div></div><div class="composer-footnote">A chat response is not a generated file or website.</div></footer></aside></div><input type="file" id="file" hidden><div id="settings" hidden></div><!--STUDIO_SCRIPT--></body></html>`;
export const studioViewController=String.raw`
const config=JSON.parse(document.querySelector('#studio-config').textContent),byId=new Map(config.categories.map(c=>[c.id,c]));let current;
const icon={website:'▧',app:'▦',image:'◇',character:'♧',audio:'♫',video:'▷',document:'▤',report:'▥'};
function setPanel(panel){document.querySelector('.studio').dataset.panel=panel;document.querySelectorAll('.mobile button').forEach(b=>b.classList.toggle('active',b.dataset.panel===panel))}
function selectCategory(id,historyMode){current=byId.get(id)||config.categories[0];document.querySelector('.studio').dataset.category=current.id;document.querySelector('.canvas').dataset.category=current.id;document.querySelectorAll('.category-group').forEach(g=>{if(g.dataset.group===current.group)g.open=true;});document.querySelectorAll('.category').forEach(b=>b.classList.toggle('active',b.dataset.category===current.id));document.querySelector('#category-title').textContent=current.label+' workspace';document.querySelector('#project-title').textContent=current.label;if(historyMode==='push'){const url=new URL(parent.location.href);url.pathname='/dashboard/studio/'+current.id.replace(/_/g,'-');url.searchParams.delete('category');url.searchParams.delete('chatProject');parent.history.pushState(null,'',url)}setPanel('canvas')}
function send(){}
config.groups.forEach(group=>{const members=config.categories.filter(c=>c.group===group.id),section=document.createElement('details');section.className='category-group';section.dataset.group=group.id;const title=document.createElement('summary');title.textContent=group.label;const count=document.createElement('span');count.textContent=members.length;title.appendChild(count);section.appendChild(title);members.forEach(c=>{const button=document.createElement('button');button.className='category';button.dataset.category=c.id;const i=document.createElement('i');i.textContent=icon[c.kind]||'◇';button.append(i,document.createTextNode(c.label));button.onclick=()=>selectCategory(c.id,'push');section.appendChild(button)});document.querySelector('#categories').appendChild(section)});
document.querySelectorAll('.mobile button').forEach(b=>b.onclick=()=>setPanel(b.dataset.panel));selectCategory((parent.location.pathname.startsWith('/dashboard/studio/')?parent.location.pathname.split('/')[3]?.replace(/-/g,'_'):null)||new URLSearchParams(parent.location.search).get('category')||'website');
${studioWorkspaceScript}

const navShell=document.querySelector('.studio'),navTrigger=navShell.querySelector('.studio-nav-trigger'),navPin=navShell.querySelector('.studio-nav-pin'),assistantToggle=navShell.querySelector('.studio-assistant-toggle');
function syncStudioNav(){const pinned=navShell.dataset.navPinned==='true',open=pinned||navShell.dataset.navOpen==='true';navTrigger.setAttribute('aria-expanded',String(open));navPin.setAttribute('aria-pressed',String(pinned));navPin.textContent=pinned?'Unpin':'Pin';}
navTrigger.addEventListener('click',()=>{navShell.dataset.navOpen=String(navShell.dataset.navOpen!=='true');syncStudioNav()});
navPin.addEventListener('click',()=>{navShell.dataset.navPinned=String(navShell.dataset.navPinned!=='true');navShell.dataset.navOpen='false';syncStudioNav()});
assistantToggle.addEventListener('click',()=>{const hidden=navShell.dataset.assistantHidden!=='true';navShell.dataset.assistantHidden=String(hidden);assistantToggle.setAttribute('aria-pressed',String(hidden));assistantToggle.title=hidden?'Show assistant':'Hide assistant';});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){navShell.dataset.navOpen='false';syncStudioNav();if(navShell.dataset.navPinned!=='true'&&navShell.querySelector('.sidebar').contains(document.activeElement))document.activeElement.blur();}});
navShell.querySelector('#categories').addEventListener('click',event=>{if(event.target.closest('.category')&&navShell.dataset.navPinned!=='true'){navShell.dataset.navOpen='false';if(document.activeElement instanceof HTMLElement)document.activeElement.blur();syncStudioNav();}});
syncStudioNav();

const quickNav=navShell.querySelector('.studio-nav-shortcuts');
const quickGlyphs={website:'M3 5h18v14H3z M3 9h18 M7 7h.01',video:'M3 6h13v12H3z M16 10l5-3v10l-5-3',image:'M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M16 8h.01',audio:'M9 18V5l11-2v13 M9 18a3 3 0 1 1-3-3h3 M20 16a3 3 0 1 1-3-3h3',app:'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',document:'M5 3h10l4 4v14H5z M15 3v5h4 M8 12h8 M8 16h8'};
for(const kind of ['video','image','audio','website','app','document']){
 const category=config.categories.find(c=>c.id===kind)||config.categories.find(c=>c.kind===kind);
 if(!category)continue;
 const b=document.createElement('button');b.type='button';b.title=category.label;b.setAttribute('aria-label',category.label);b.dataset.quickCategory=category.id;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',quickGlyphs[kind]);svg.append(p);b.append(svg);
 b.onclick=()=>{navShell.querySelector('.category[data-category="'+category.id+'"]')?.click();b.blur();};quickNav.append(b);
}
function syncQuickNav(){quickNav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.quickCategory===navShell.dataset.category)));}
new MutationObserver(syncQuickNav).observe(navShell,{attributes:true,attributeFilter:['data-category']});syncQuickNav();

`;