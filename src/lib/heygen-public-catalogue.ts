// Public provider voices only. Unknown/private ownership is never returned.
const id=/^[A-Za-z0-9_-]{1,160}$/;
const safe=(v:unknown,n=160)=>typeof v==="string"?v.trim().slice(0,n):"";
function preview(v:unknown){try{if(typeof v!=="string"||v.length>2048)return undefined;const u=new URL(v);if(u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="files.heygen.ai"||u.hostname==="files2.heygen.ai"||u.hostname.endsWith(".heygen.ai")))return u.href;}catch{}return undefined;}
export function publicHeyGenVoices(raw:unknown){
 const root=raw as {data?:unknown;next_token?:unknown};
 if(!root||!Array.isArray(root.data))throw Error("voice_catalog_shape_unverified");
 const rows=root.data.slice(0,100).flatMap((v:unknown)=>{
  if(!v||typeof v!=="object")return [];
  const a=v as Record<string,unknown>,voice_id=safe(a.voice_id??a.id),name=safe(a.name??a.display_name);
  if(a.type!=="public"||!id.test(voice_id)||!name)return [];
  return [{voice_id,name,type:"public" as const,language:safe(a.language,60),gender:safe(a.gender,40),preview_audio_url:preview(a.preview_audio_url)}];
 });
 return {data:[...new Map(rows.map(x=>[x.voice_id,x])).values()],next_token:typeof root.next_token==="string"&&root.next_token.length<=512?root.next_token:undefined};
}
