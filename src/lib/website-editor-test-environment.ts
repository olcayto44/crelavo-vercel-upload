import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const projectId="a2f62741-e1f7-473f-8c85-7f24290a1d60";
export function websiteEditorTestEnvironment(env:NodeJS.ProcessEnv=process.env){
 if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||env.STUDIO_WEBSITE_EDITOR_TEST_ENABLED!=="true"||env.STUDIO_POYO_TEST_DATABASE_URL!==origin)return null;
 const owner=env.STUDIO_POYO_TEST_USER_ID?.trim()??"",service=env.STUDIO_AGENT_TEST_SERVICE_KEY?.trim()??"",publishableKey=env.STUDIO_POYO_TEST_PUBLISHABLE_KEY?.trim()??"";
 if(!z.string().uuid().safeParse(owner).success||!service||!publishableKey)return null;
 let publicKey=publishableKey.startsWith("sb_publishable_");
 if(!publicKey)try{const payload=JSON.parse(Buffer.from(publishableKey.split(".")[1],"base64url").toString("utf8"));publicKey=payload.role==="anon"&&payload.ref==="bwzxdxqgrgbsvndinmrv"}catch{}
 if(!publicKey)return null;
 return {db:createClient(origin,service,{auth:{persistSession:false,autoRefreshToken:false}}),owner,projectId,origin,publishableKey};
}
