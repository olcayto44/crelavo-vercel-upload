// Comfy's official Stability compatibility endpoint: https://comfy.org/stability/
// Separate credentials, fixed supported routes, one POST, no redirect/fallback.
// Do not use legacy /v1/user/balance or engine discovery against Comfy.
const oldOrigin="https://api.stability.ai",newOrigin="https://stability.comfy.org";
const paths=new Set([
 "/v2beta/stable-image/generate/core","/v2beta/stable-image/generate/ultra","/v2beta/stable-image/generate/sd3",
 "/v2beta/stable-image/edit/erase","/v2beta/stable-image/edit/inpaint","/v2beta/stable-image/edit/outpaint",
 "/v2beta/stable-image/edit/search-and-replace","/v2beta/stable-image/edit/search-and-recolor","/v2beta/stable-image/edit/remove-background",
 "/v2beta/stable-image/control/sketch","/v2beta/stable-image/control/structure","/v2beta/stable-image/control/style","/v2beta/stable-image/control/style-transfer",
 "/v2beta/stable-image/upscale/fast","/v2beta/stable-image/upscale/conservative"
]);
export function createComfyStabilityCompatibilityTransport(comfyKey:string,send:typeof fetch=fetch):typeof fetch{
 const key=comfyKey.trim();
 if(!/^comfyui-[A-Za-z0-9_-]{8,512}$/.test(key))throw Error("comfy_key_required");
 return async(input,init)=>{
  if(typeof input!=="string"||init?.method!=="POST"||!(init.body instanceof FormData)||init.redirect!=="error")throw Error("comfy_request_denied");
  const u=new URL(input);
  if(u.origin!==oldOrigin||u.username||u.password||u.search||u.hash||!paths.has(u.pathname))throw Error("comfy_route_unsupported");
  const headers=new Headers(init.headers);
  if(headers.get("authorization")!=="Bearer "+key||headers.has("x-api-key")||headers.has("cookie"))throw Error("comfy_auth_scope");
  if(init.body.has("samples")&&init.body.get("samples")!=="1")throw Error("comfy_single_sample_required");
  return send(newOrigin+u.pathname,{method:"POST",headers,body:init.body,redirect:"error",signal:init.signal??AbortSignal.timeout(120000)});
 };
}
