// Presentation only: views never dispatch provider, render, billing or revision operations.
export const studioWorkspaceStyles=String.raw`
.studio-output-details{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--surface);align-items:start}.studio-output-details video{width:100%;max-height:340px;aspect-ratio:16/9;object-fit:contain;background:#08070f;border-radius:8px}.studio-output-details h3{margin:0 0 12px;font-size:16px;overflow-wrap:anywhere}.studio-output-details dl{display:grid;grid-template-columns:minmax(80px,1fr) minmax(0,1.5fr);gap:9px 12px;margin:0 0 16px;font-size:12px}.studio-output-details dt{color:var(--muted)}.studio-output-details dd{margin:0;overflow-wrap:anywhere}.studio-output-actions{display:flex;gap:8px;flex-wrap:wrap}.studio-output-actions button{min-height:34px}@media(max-width:800px){.studio-output-details{grid-template-columns:1fr}}

.studio-header{gap:16px}.global-modes button{font-size:11px;padding:7px 10px}.sidebar,.categories,.project-nav{min-width:0;overflow-x:hidden}.categories{overflow-y:auto}.category-group{margin:3px 0 9px}.category-group>summary{display:flex;align-items:center;gap:6px;padding:10px 8px;cursor:pointer;color:var(--muted);font-size:10px;letter-spacing:.5px;list-style:none}.category-group>summary:before{content:'›';font-size:15px}.category-group[open]>summary:before{transform:rotate(90deg)}.category-group>summary span{margin-left:auto;font-size:9px;border:1px solid var(--line);padding:1px 5px;border-radius:5px}.category{white-space:normal;overflow-wrap:anywhere;line-height:1.5;min-width:0}.category i{flex-shrink:0}.sidebar-note select{min-width:0;max-width:100%}.tabs{min-width:0;gap:1px}.tabs button{padding:8px 9px;font-size:11px;white-space:nowrap}.tabs .quiet{max-width:140px;white-space:normal;text-align:right}.workspace-brief{font-size:11px}.canvas-row{display:flex;gap:8px;flex:1;min-height:0;min-width:0}.canvas-rail{width:36px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;gap:7px;padding:9px 0;border:1px solid var(--line);border-radius:10px;background:var(--surface)}.canvas-rail button{width:29px;height:29px;padding:0;font-size:15px}.canvas{display:flex;flex-direction:column;align-items:center;justify-content:center}.preview-well{position:relative;width:100%;height:100%;min-height:0;overflow:hidden}.studio[data-kind=video] .preview-well{height:auto;flex:none;aspect-ratio:16/9;width:var(--video-width,100%);max-width:100%;border:1px solid #453151;border-radius:8px;background:radial-gradient(ellipse at center,#22172f,#110e1b)}.studio[data-kind=video] .empty{padding:18px}.studio[data-kind=video] .empty h2{font-size:17px}.studio[data-kind=video] .empty p{max-width:430px;font-size:11px}.studio[data-kind=video] .empty-symbol{width:42px;height:42px;font-size:21px}.studio[data-kind=video] .empty-actions{margin-top:0}.playback{display:flex;align-items:center;gap:8px;width:100%;height:34px;flex-shrink:0;padding:0 12px;background:#120f1a;border-top:1px solid var(--line);font-size:10px;color:var(--muted)}.playback button{padding:3px 6px;font-size:10px}.playback .seek{flex:1;height:3px;background:#392841;border-radius:5px}.canvas-caption{padding:7px 10px;border-bottom:1px solid var(--line);font-size:10px;display:flex;justify-content:space-between;gap:8px;width:100%;color:var(--muted);flex-shrink:0}.studio-video{display:block;width:100%;height:100%;max-height:100%;object-fit:contain;background:#08070f;border-radius:10px}.studio[data-kind=video] .site-stage{height:100%;width:100%;padding:0;display:flex;align-items:center;justify-content:center}.studio[data-kind=video] .site-wrapper{width:100%;height:100%;display:flex;align-items:center;justify-content:center}.studio[data-kind=video] .preview-well{height:auto;max-height:100%;aspect-ratio:16/9;min-height:240px;align-self:center}.studio[data-kind=video] .playback[hidden]{display:none}.studio-video-strip{display:flex;gap:9px;overflow-x:auto;min-width:0;padding:5px 2px 7px;scrollbar-width:thin}.studio-video-strip button{flex:0 0 150px;min-height:82px;max-width:190px;padding:10px;text-align:left;display:flex;flex-direction:column;justify-content:space-between;gap:6px;border-radius:10px;background:#23182f;border:1px solid #443258}.studio-video-strip button[aria-pressed=true]{border-color:#b85bff;box-shadow:inset 0 0 0 1px #b85bff}.studio-video-strip strong{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}.studio-video-strip small{color:#b4a7c4}.studio-video-browser{display:flex;gap:8px;flex-wrap:wrap}.studio-video-browser button{max-width:100%;overflow-wrap:anywhere;text-align:left}.studio-video-meta{font-size:11px;color:#b9aaca}.studio-video-clip-actions{display:flex;gap:8px;flex-wrap:wrap}.studio-video-clip-actions a{font-size:12px;padding:8px 12px;border:1px solid var(--line);border-radius:9px}.workspace-lower{flex-shrink:0;border:1px solid var(--line);border-radius:10px;background:#15101f;padding:10px;min-width:0}.workspace-lower h3{font-size:11px;margin:0 0 7px;display:flex;align-items:center;gap:8px}.workspace-lower h3 span{margin-left:auto;font-size:10px;color:var(--muted);font-weight:400}.lower-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px;min-width:0}.timeline-ruler{display:flex;align-items:center;justify-content:space-between;font-size:9px;color:var(--muted);padding:0 0 5px}.timeline-track{display:grid;grid-template-columns:44px minmax(0,1fr);align-items:center;gap:8px;margin-top:4px;font-size:9px;color:var(--muted)}.timeline-track .track-empty{border:1px dashed #44334f;border-radius:5px;height:24px;display:grid;place-items:center;background:repeating-linear-gradient(90deg,transparent,transparent 39px,#241b2f 40px);font-size:9px}.media-empty{border:1px dashed #493351;border-radius:7px;padding:12px 9px;color:var(--muted);font-size:10px;line-height:1.6;min-width:0;overflow-wrap:anywhere}.media-empty strong{display:block;color:#d5c8e1;font-size:10px;margin-bottom:3px}.lower-actions{display:flex;gap:5px;align-items:center;flex-wrap:wrap}.lower-actions button{font-size:10px;padding:5px 7px}.lower-actions .quiet{white-space:normal}.website-workbench{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}.website-workbench .website-controls{min-width:0}.character-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.empty-reference-slot{min-height:67px;border:1px dashed #4c3659;border-radius:8px;padding:10px;font-size:10px;color:var(--muted);line-height:1.6}.empty-reference-slot strong{display:block;color:#d5c8e1;font-size:10px}.workspace-details{display:grid;gap:10px}.workspace-details button{justify-self:start}.workspace-details p{margin:0;font-size:12px}.assistant{padding:0 16px;background:linear-gradient(180deg,#191222,#110e1b)}.assistant-header{padding:18px 0 13px}.assistant-avatar{width:37px;height:37px;border-radius:12px}.assistant-header strong{font-size:14px}.message{box-shadow:0 4px 14px #0002;border-radius:12px 12px 12px 3px}.message.user{border-radius:12px 12px 3px 12px;margin-left:32px;background:linear-gradient(120deg,#39204f,#2c1c3b)}.composer{background:#110e1b}.composer-box{border-color:#66437b;box-shadow:0 0 0 3px #29193533}.composer-footnote{font-size:9px}.category-tools{min-height:33px;gap:6px}.category-tools button{padding:5px 7px}.aux-panel{z-index:4}.aux-panel button{margin:4px 5px 4px 0}
@media(min-width:1600px){.studio{grid-template-columns:220px minmax(0,1fr) 360px}.work{padding:16px 18px}.assistant{padding:0 18px}.workspace-lower{padding:12px}.empty h2{font-size:22px}}
@media(max-width:1100px) and (min-width:901px){.global-modes button{font-size:10px;padding:6px}.header-title{min-width:60px}.tabs .quiet{display:none}.lower-grid{gap:8px}.empty h2{font-size:16px}.empty p{font-size:11px}.canvas-rail{width:32px}}
@media(max-width:900px){.studio{grid-template-rows:114px 43px minmax(0,1fr)}.studio-header{flex-wrap:wrap;align-content:center;gap:5px 10px}.studio-header>.quiet{display:none}.global-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));flex-basis:100%;width:100%;min-width:0}.global-modes button{padding:5px;font-size:10px}.work{gap:6px;overflow:hidden}.tabs{flex-wrap:wrap;padding-bottom:4px}.tabs button{font-size:10px;padding:5px 7px}.tabs .quiet{display:none}.canvas-rail{width:30px}.canvas-rail button{width:25px;height:25px;font-size:13px}.empty h2{font-size:15px}.empty p{font-size:10px;line-height:1.5}.empty{gap:7px;padding:10px}.empty-symbol{width:34px;height:34px;font-size:19px}.empty-actions button{font-size:10px;padding:6px}.workspace-lower{padding:8px}.lower-grid{grid-template-columns:1fr}.lower-grid>.media-library{display:none}.workspace-lower h3{font-size:10px}.workspace-lower .character-slots{gap:5px}.empty-reference-slot{padding:7px;font-size:9px;min-height:57px}.website-workbench{grid-template-columns:1fr}.website-controls{gap:4px}.website-controls select{max-width:110px;font-size:10px}.website-controls button{font-size:10px;padding:5px}.workspace-lower .lower-actions button{font-size:9px}.canvas-caption{font-size:9px;padding:4px 7px}.studio[data-kind=video] .empty h2{font-size:13px}.studio[data-kind=video] .empty p{font-size:9px}.studio[data-kind=video] .empty-symbol{display:none}.studio[data-kind=video] .empty{gap:5px;padding:8px}.playback{gap:4px;padding:0 6px;font-size:9px}.playback .seek{min-width:12px}.category-tools strong{width:auto}.category-tools{min-height:25px}.category-tools button{font-size:9px;padding:4px}.character-slots{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;
export const studioWorkspaceScript=String.raw`
(()=>{const q=s=>document.querySelector(s);const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};let category=null,project=null,site=null,reference=null,active='canvas';
const videoKinds=new Set(['video','clips','video_edit','series','avatar','localization']);
let readyVideos=[],activeVideo=null;
const disabled=(label,reason='Bu düzenleme aracı henüz bağlı değil; üretim veya kredi işlemi yapılmaz.')=>{const b=make('button',label);b.disabled=true;b.title=reason;b.dataset.requiresProduction='true';return b};
const tab=(id,label,off=false)=>{const b=make('button',label);b.dataset.view=id;b.disabled=off;if(off)b.title='Bu işlev henüz bağlı değil.';return b};
function profile(c){if(c.id==='website')return{kind:'website',tabs:[['canvas','Preview'],['pages','Pages'],['design','Edit'],['assets','Assets'],['history','Versions']]};if(videoKinds.has(c.kind))return{kind:'video',tabs:[['canvas','Canvas'],['variants','Variants (0)'],['timeline','Timeline'],['assets','Assets'],['details','Details']]};if(c.kind==='character')return{kind:'character',tabs:[['canvas','Canvas'],['variants','Variations (0)'],['assets','References'],['details','Details']]};if(c.kind==='image')return{kind:'image',tabs:[['canvas','Canvas'],['variants','Variations (0)'],['layers','Layers',true],['assets','Assets']]};if(c.kind==='app')return{kind:'app',tabs:[['canvas','Preview'],['screens','Screens',true],['assets','Assets'],['details','Details']]};if(c.kind==='audio')return{kind:'audio',tabs:[['canvas','Player'],['assets','Assets'],['details','Details']]};return{kind:c.kind,tabs:[['canvas','Canvas'],['assets','Assets'],['details','Details']]};}
function adjust(){if(!category||profile(category).kind!=='video')return;const canvas=q('.canvas');const width=Math.max(1,Math.min(canvas.clientWidth-24,(canvas.clientHeight-36)*16/9));q('.preview-well').style.setProperty('--video-width',width+'px');}
function isReadyVideo(item){
 return item&&typeof item.id==='string'&&typeof item.title==='string'&&
 typeof item.videoUrl==='string'&&/^https:\/\//i.test(item.videoUrl);
}
function showVideoProject(item){
 if(!category||profile(category).kind!=='video'||!isReadyVideo(item))return;
 activeVideo=item;
 window.dispatchEvent(new CustomEvent('crelavo-studio-video-selected',{
  detail:{id:item.id,title:item.title,scenes:Array.isArray(item.scenes)?item.scenes.length:1,specs:item.specs||null}
 }));
 const clips=Array.isArray(item.scenes)?item.scenes.filter(part=>part&&typeof part.url==='string'&&/^https:\/\//i.test(part.url)).slice(0,20):[];
 const playList=clips.length?clips:[{id:'final',title:'Final video',url:item.videoUrl,durationSeconds:null}];
 const stage=q('#site-stage'),wrapper=q('#site-wrapper'),empty=q('#empty');
 wrapper.replaceChildren();const video=make('video');video.className='studio-video';video.controls=true;
 video.preload='metadata';video.playsInline=true;video.src=item.videoUrl;video.setAttribute('controlsList','nodownload');
 video.setAttribute('aria-label',item.title);
 const playbackStatus=make('div','Loading saved video…','studio-video-meta');
 playbackStatus.setAttribute('role','status');
 playbackStatus.style.cssText='font-size:12px;text-align:center;padding:8px;color:#bcb0d1';
 wrapper.append(video,playbackStatus);stage.hidden=false;empty.hidden=true;
 video.addEventListener('loadeddata',()=>{
  if(playbackStatus.isConnected)playbackStatus.textContent='';
 },{once:true});
 // Actual media metadata is more trustworthy than missing historical plan fields.
 // This does not invent model names, charge credits or start a production.
 video.addEventListener('loadedmetadata',()=>{
  const duration=Number(video.duration);
  const width=Number(video.videoWidth),height=Number(video.videoHeight);
  if(!video.isConnected||!Number.isFinite(duration)||duration<=0||duration>7200)return;
  const ratio=width>0&&height>0?(Math.abs(width/height-16/9)<.09?'16:9':
   Math.abs(width/height-9/16)<.09?'9:16':
   Math.abs(width/height-1)<.07?'1:1':width+'×'+height):null;
  window.dispatchEvent(new CustomEvent('crelavo-studio-video-metadata',{
   detail:{id:item.id,durationSeconds:duration,aspectRatio:ratio}
  }));
 },{once:true});
 q('#canvas-source').hidden=true;q('#playback').hidden=true;
 q('#view-status').textContent=item.title;
 q('#canvas-caption').textContent=(item.specs?.aspectRatio||'Video')+' · '+item.title;
 const lower=q('#workspace-lower');lower.replaceChildren();
 const heading=make('h3','Scenes / Timeline');heading.append(make('span',String(playList.length)+' '+(playList.length===1?'clip':'clips')));
 const track=make('div',undefined,'studio-video-strip');
 playList.forEach((clip,index)=>{
  const button=make('button');button.type='button';
  button.setAttribute('aria-pressed',String(index===0));
  button.append(make('strong',clip.title||'Scene '+(index+1)),
    make('small',Number.isFinite(clip.durationSeconds)?String(clip.durationSeconds)+'s':'Ready video'));
  button.onclick=()=>{
   track.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed','false'));
   button.setAttribute('aria-pressed','true');video.pause();video.src=clip.url;video.load();
  };track.append(button);
 });
 // Existing records may contain only the final video, not separately rendered
 // scene files. In that case show genuine seek points on the actual media,
 // never invent clips or scene thumbnails.
 if(clips.length===1&&clips[0].id==='final'){
  video.addEventListener('loadedmetadata',()=>{
   const duration=video.duration;
   if(!Number.isFinite(duration)||duration<=0||duration>7200)return;
   const format=seconds=>{const m=Math.floor(seconds/60),t=Math.floor(seconds%60);return String(m).padStart(2,'0')+':'+String(t).padStart(2,'0')};
   const count=Math.min(6,Math.max(2,Math.ceil(duration/3)));
   heading.querySelector('span').textContent=format(duration)+' · video timeline';
   track.replaceChildren();
   for(let i=0;i<count;i++){
    const at=duration*i/count;
    const button=make('button');button.type='button';
    button.setAttribute('aria-pressed',String(i===0));
    button.append(make('strong','▣ '+format(at)),make('small','Seek in final video'));
    button.onclick=()=>{
     track.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));
     button.setAttribute('aria-pressed','true');
     video.pause();video.currentTime=at;
    };track.append(button);
   }
  },{once:true});
 }
 lower.append(heading,track);
 const actions=make('div',undefined,'studio-video-clip-actions');
 const edit=make('button','✂ Edit & merge clips');edit.type='button';edit.dataset.studioClipEditor='true';
 edit.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-open-video-editor'));
 actions.append(edit);
 const info=make('span','Saved video output · playback only. Editing or new renders require a separate confirmed production.','studio-video-meta');
 actions.append(info);lower.append(actions);
 video.addEventListener('error',()=>{
  if(video.isConnected){
   info.textContent='The saved video could not be played. The provider URL may have expired; no new production was started.';
   playbackStatus.textContent='Video unavailable. Check the saved file or try another output.';
  }
 });
 const tabs=q('.tabs');const variants=tabs.querySelector('[data-view="variants"]');
 if(variants)variants.textContent='Variants ('+readyVideos.length+')';
 // Loading or selecting a saved video must not forcibly close Assets,
 // Variants or Timeline. The user may be inspecting those tabs while the
 // asynchronous library request finishes.
 if(active==='canvas')q('#aux-panel').hidden=true;
 adjust();
}
function showVideoLibrary(items){
 readyVideos=(Array.isArray(items)?items:[]).filter(isReadyVideo).slice(0,30);
 if(profile(category).kind!=='video')return;
 if(!readyVideos.length){
  activeVideo=null;q('#site-stage').hidden=true;q('#empty').hidden=false;
  q('#playback').hidden=true;
  q('#canvas-caption').textContent='16:9 preview · No completed video yet';
  q('#view-status').textContent='No ready video';
  const lower=q('#workspace-lower');
  const editor=make('button','✂ Edit & merge clips');editor.type='button';
  editor.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-open-video-editor'));
  lower.replaceChildren(make('h3','Scenes / Timeline'),make('div','No completed video was found in your account. You can still upload local clips to the editor.','media-empty'),editor);
  return;
 }
 showVideoProject(readyVideos[0]);
}
function mediaSummary(){return reference?reference.name+' · yalnız yerel dosya seçimi; yüklenmedi.':'Henüz medya veya varyasyon yok. Sahte çıktı gösterilmez.';}
function configure(c,p,data,file){project=p;site=data;reference=file;if(category?.id===c.id)return;category=c;active='canvas';const settings=profile(c);q('.studio').dataset.kind=settings.kind;q('.canvas').dataset.kind=settings.kind;const tabs=q('.tabs'),status=q('#view-status');tabs.replaceChildren(...settings.tabs.map(v=>tab(...v)));tabs.querySelector('[data-view="canvas"]').classList.add('active');tabs.append(make('span',undefined,'space'),status);
const rail=q('.canvas-rail');rail.replaceChildren();const focus=make('button','↖');focus.title='Asistanı odakla';focus.setAttribute('aria-label','Asistanı odakla');focus.onclick=()=>{if(innerWidth<=900)setPanel('assistant');q('#prompt').focus()};rail.append(focus,disabled('T','Metin düzenleme henüz bağlı değil.'),disabled('▧','Katman düzenleme henüz bağlı değil.'),disabled('✎','Görsel düzenleme henüz bağlı değil.'));const attach=make('button','＋');attach.title='Yerel referans dosyası seç';attach.setAttribute('aria-label','Referans dosyası seç');attach.onclick=()=>q('#file').click();rail.append(attach);
q('#playback').hidden=settings.kind!=='video';q('#canvas-caption').textContent=settings.kind==='video'?'16:9 önizleme · Video çıktısı yok':settings.kind==='character'?'Karakter Canvas · Kimlik ve poz referansları':settings.kind==='image'?'Görsel Canvas · Henüz varyasyon yok':settings.kind==='website'?'Website Preview · Doğrulanmış kaynak, salt okunur':c.panel.title;
const lower=q('#workspace-lower');const webControls=q('#website-controls');if(webControls.parentNode!==q('.work'))q('.work').insertBefore(webControls,lower);lower.replaceChildren();if(settings.kind==='video'){const grid=make('div',undefined,'lower-grid'),timeline=make('section');const heading=make('h3','Sahneler / Timeline');heading.append(make('span','0 klip'));const ruler=make('div',undefined,'timeline-ruler');ruler.append(make('span','00:00'),make('span','Süre henüz yok'));timeline.append(heading,ruler);for(const name of ['Video','Audio']){const row=make('div',undefined,'timeline-track');row.append(make('span',name),make('div','Henüz '+(name==='Video'?'klip':'ses')+' yok','track-empty'));timeline.append(row)}const library=make('section',undefined,'media-library');const h=make('h3','Varyasyonlar / Medya');h.append(make('span','0 çıktı'));const blank=make('div',mediaSummary(),'media-empty');blank.id='workspace-media-summary';library.append(h,blank);grid.append(timeline,library);lower.append(grid);}
else if(settings.kind==='website'){const heading=make('h3','Sayfalar / Cihaz / Tasarım');heading.append(make('span','Salt okunur'));const workbench=make('div',undefined,'website-workbench');workbench.append(q('#website-controls'));const edits=make('div',undefined,'lower-actions');
 const editor=make('button','Edit content');editor.type='button';editor.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-action',{detail:{action:'edit'}}));
 const history=make('button','Versions & revisions');history.type='button';history.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-action',{detail:{action:'history'}}));
 const exportZip=make('button','Download ZIP');exportZip.type='button';exportZip.disabled=true;exportZip.dataset.websiteExport='true';exportZip.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-action',{detail:{action:'zip'}}));
 edits.append(editor,history,exportZip);workbench.append(edits);lower.append(heading,workbench);}
else if(settings.kind==='character'){const h=make('h3','AI Character · Referanslar ve tutarlılık');h.append(make('span','0 çıktı'));const slots=make('div',undefined,'character-slots');for(const name of ['Kimlik','Poz','Görünüm']){const slot=make('div',undefined,'empty-reference-slot');slot.append(make('strong',name),make('span','Henüz referans yok'));slots.append(slot)}lower.append(h,slots);}
else if(settings.kind==='image'){lower.append(make('h3','Variations / Assets'),make('div','Henüz görsel veya varyasyon yok. Katman düzenleme bağlı değil.','media-empty'));}
else {lower.append(make('h3',c.panel.title),make('div','Henüz '+c.label+' çıktısı yok. Çalışma bilgileri asistanla hazırlanabilir.','media-empty'));}
if(settings.kind!=='website')q('#website-controls').hidden=true;const actions=make('div',undefined,'lower-actions');actions.append(disabled('İşaretle'),disabled(settings.kind==='video'?'Sahneyi düzenle':settings.kind==='website'?'Sayfayı düzenle':'Düzenle'),disabled('Yeniden boyutlandır'));if(['image','character','brand'].includes(settings.kind)){
 const imageEditor=make('button','✎ Edit image');
 imageEditor.type='button';imageEditor.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-open-image-editor'));
 actions.prepend(imageEditor);
}
if(settings.kind==='video'){
 const editor=make('button','✂ Edit & merge clips');
 editor.type='button';editor.dataset.studioClipEditor='true';
 editor.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-open-video-editor'));
 actions.prepend(editor);
 const view=tab('timeline','Timeline view');view.onclick=()=>window.studioWorkspace?.showView('timeline');actions.append(view);
}lower.append(actions);if(c.id==='visual_clone'){const nav=document.querySelector('.category[data-category="visual_clone"]');nav.lastChild.textContent='AI Character / Visual Clone';}adjust();}
function showView(view){
 if(category?.id==='website'&&['design','history'].includes(view)){
  window.dispatchEvent(new CustomEvent('crelavo-studio-action',{detail:{action:view}}));return;
 }
 if(profile(category).kind==='video'&&['variants','timeline','details','assets'].includes(view)){
  const root=q('#aux-panel');root.replaceChildren();
  const titleTr=q('#studio-ui-language')?.value==='tr';
  const title=make('h2',view==='variants'?(titleTr?'Kayıtlı video çıktıları':'Saved video outputs'):view==='timeline'?(titleTr?'Sahneler / Zaman çizelgesi':'Scenes / Timeline'):view==='assets'?(titleTr?'Kayıtlı medya':'Saved media'):(titleTr?'Video proje bilgileri':'Video project details'));
  root.append(title);
  if(!readyVideos.length){root.append(make('p','No completed video available for this account. Video production and editing are not enabled in this view.'));return;}
  if(view==='variants'){
   const list=make('div',undefined,'studio-video-browser');
   list.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px';
   readyVideos.forEach(item=>{
    const card=make('article');card.style.cssText='min-width:0;border:1px solid #453156;border-radius:12px;background:#21192d;padding:9px;display:grid;gap:7px';
    const video=make('video');video.preload='metadata';video.muted=true;video.playsInline=true;
    video.controls=false;video.setAttribute('aria-label','Preview: '+item.title);
    video.style.cssText='width:100%;aspect-ratio:16/9;object-fit:contain;background:#090810;border-radius:7px';
    const previewHint=make('small','Loading preview…');previewHint.style.cssText='color:#b5a4c9;font-size:11px';
    const lazyLoad=()=>{
      if(video.src)return;
      video.src=item.videoUrl;
      video.addEventListener('loadedmetadata',()=>{
        if(Number.isFinite(video.duration)&&video.duration>.4){
          try{video.currentTime=Math.min(0.3,video.duration/4)}catch(_error){}
        }
      },{once:true});
      video.addEventListener('loadeddata',()=>{previewHint.textContent='Video preview ready'},{once:true});
      video.addEventListener('error',()=>{previewHint.textContent='Preview unavailable · Open in Canvas to retry'},{once:true});
    };
    if(typeof IntersectionObserver==='function'){
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();lazyLoad()}
      },{root:root,rootMargin:'160px'});
      observer.observe(video);
    }else lazyLoad();
    const title=make('strong',item.title);title.style.cssText='font-size:12px;overflow-wrap:anywhere';
    const specs=item.specs||{};
    const meta=make('small',[specs.provider,specs.durationSeconds?specs.durationSeconds+'s':null,specs.aspectRatio].filter(Boolean).join(' · ')||'Saved video');
    meta.style.color='#bfaed1';
    const open=make('button','Open in Canvas');open.type='button';
    open.onclick=()=>{showVideoProject(item);q('.tabs [data-view="canvas"]')?.click()};
    card.append(video,previewHint,title,meta,open);list.append(card);
   });
   root.append(list);return;
  }
  if(view==='timeline'){
   const selected=activeVideo;const clips=selected?.scenes||[];
   root.append(make('p',selected?.title||'Saved video'));
   const notice=make('p','These are saved scene navigation points, not editable source clips. For real trim, split, reorder, sound and export, open the local editor and upload authorized source files.');
   notice.style.cssText='color:#c9b8dc;font-size:12px;line-height:1.5';
   const edit=make('button','✂ Open clip editor');edit.type='button';
   edit.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-open-video-editor'));
   root.append(notice,edit);
   (clips.length?clips:[{title:'Final video',url:selected?.videoUrl}]).forEach((clip,index)=>{
    const button=make('button',clip.title||'Scene '+(index+1));button.onclick=()=>{showVideoProject(selected);const items=q('.studio-video-strip');items?.querySelectorAll('button')[index]?.click();q('.tabs [data-view="canvas"]')?.click()};root.append(button);
   });return;
  }
  const item=activeVideo;
  const tr=q('#studio-ui-language')?.value==='tr';
  if(!item){root.append(make('p',tr?'Önce kayıtlı bir video seçin.':'Select a saved video first.'));return;}
  const panel=make('section',undefined,'studio-output-details');
  const preview=make('video');preview.src=item.videoUrl;preview.controls=true;preview.playsInline=true;preview.preload='metadata';preview.setAttribute('aria-label',item.title);
  const info=make('div');info.append(make('h3',item.title));
  const specs=item.specs||{};const dl=make('dl');
  const entries=[[tr?'Durum':'Status',tr?'Kayıtlı çıktı':'Saved output'],[tr?'Sağlayıcı':'Provider',specs.provider],[tr?'Model':'Model',specs.model],[tr?'Süre':'Duration',specs.durationSeconds?specs.durationSeconds+' s':null],[tr?'Format':'Aspect ratio',specs.aspectRatio],[tr?'Çözünürlük':'Resolution',specs.resolution],[tr?'Sahne':'Scenes',Array.isArray(item.scenes)&&item.scenes.length?String(item.scenes.length):null]];
  for(const [label,value] of entries){if(value==null||value==='')continue;dl.append(make('dt',label),make('dd',String(value)));}
  info.append(dl);const actions=make('div',undefined,'studio-output-actions');
  const open=make('button',tr?'Canvas’ta aç':'Open in Canvas');open.type='button';open.onclick=()=>{showVideoProject(item);q('.tabs [data-view="canvas"]')?.click()};
  const edit=make('button',tr?'Düzenle':'Edit video');edit.type='button';edit.onclick=()=>window.dispatchEvent(new CustomEvent('crelavo-studio-open-video-editor'));
  actions.append(open,edit);info.append(actions);panel.append(preview,info);root.append(panel);return;
 }
const root=q('#aux-panel');root.replaceChildren();const wrap=make('div',undefined,'workspace-details');if(view==='pages'){wrap.append(make('h2','Website Pages'));if(site?.state==='ready'){for(const page of site.pages||[]){const button=make('button',page.label);button.onclick=()=>{q('#website-pages').value=page.path;q('#website-pages').dispatchEvent(new Event('change'))};wrap.append(button)}}else wrap.append(make('p','Henüz doğrulanmış bir Website kaynağı veya sayfa yok. Sayfa üretilmedi.'));}
else if(view==='timeline'){wrap.append(make('h2','Timeline · 0 klip'),make('p','Henüz video veya ses klibi yok. Kaynak içe aktarma, klip ekleme ve düzenleme araçları bağlı değil.'),disabled('Klip ekle'));}
else if(view==='variants'){wrap.append(make('h2','Variations · 0 çıktı'),make('p','Henüz üretilmiş varyasyon yok. Örnek görsel veya video gösterilmez.'),disabled('Varyasyon oluştur'));}
else if(view==='details'){wrap.append(make('h2','Proje bilgileri'));const entries=Object.entries(project?.snapshot?.fields||{});if(!entries.length)wrap.append(make('p','Proje bilgileri henüz oluşturulmadı. Asistanla konuşarak brief hazırlayabilirsin.'));else {const dl=make('dl');entries.forEach(([k,v])=>dl.append(make('dt',window.studioBriefPresentation?.label(k)||'Proje bilgisi'),make('dd',window.studioBriefPresentation?.value(k,v)||String(v))));wrap.append(dl);}wrap.append(make('p','Bu alan brief bilgisidir; üretilmiş çıktı veya üretim onayı değildir.'));}else wrap.append(make('p','Bu düzenleme işlevi henüz bağlı değil.'));root.append(wrap);}
function refresh(p,data,file){project=p;site=data;reference=file;
 const zip=q('[data-website-export]');if(zip)zip.disabled=!(site?.state==='ready');
const selected=q('.empty-reference-slot span');if(selected)selected.textContent=reference?reference.name+' · yerel seçim, yüklenmedi':'Henüz referans yok';const summary=q('#workspace-media-summary');if(summary)summary.textContent=mediaSummary();if(!['canvas','brief','assets'].includes(active))showView(active);adjust();}
window.studioWorkspace={configure,refresh,showView,showVideoLibrary,showVideoProject,getSelectedVideo(){return activeVideo&&isReadyVideo(activeVideo)?{id:activeVideo.id,url:activeVideo.videoUrl,name:activeVideo.title}:null;},setView(view){active=view;if(view==='canvas')q('#aux-panel').hidden=true;}};addEventListener('resize',adjust);new ResizeObserver(adjust).observe(q('.canvas'));
})();
`;