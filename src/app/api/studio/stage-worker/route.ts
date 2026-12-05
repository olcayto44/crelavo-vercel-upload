import {videoProviderPreflight} from "@/lib/studio-agent/video-provider-readiness";
import {videoLiveTick} from "@/lib/studio-agent/video-live-worker";
import {reconcileVerifiedStageOnce} from "@/lib/studio-agent/stage-cost-reconciliation";
import {timingSafeEqual} from "node:crypto";
import {stageEnvironment} from "@/lib/studio-agent/stage-environment";
import {runStageProviderProbe} from "@/lib/studio-agent/stage-provider-probe";
import {workerStageTick} from "@/lib/studio-agent/stage-service";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
export async function GET(request:Request){
 // The dedicated Railway credential is accepted only on isolated preview deployments.
 const railway=request.headers.get("x-crelavo-worker")==="railway-staging";
 if(railway&&(process.env.VERCEL_ENV!=="preview"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"))return Response.json({ok:false},{status:403,headers:{"Cache-Control":"no-store"}});
 const expected=(railway?process.env.CRELAVO_STAGE_WORKER_SECRET:process.env.CRON_SECRET)?.trim(),actual=request.headers.get("authorization")??"",wanted="Bearer "+expected;
 if(!expected||Buffer.byteLength(actual)!==Buffer.byteLength(wanted)||!timingSafeEqual(Buffer.from(actual),Buffer.from(wanted)))return Response.json({ok:false},{status:401});
 // Auth-only handshake: never claim a job, touch a wallet or invoke an AI provider.
 if(new URL(request.url).searchParams.get("check")==="connection"){
  if(!railway||!["feat/studio-live-video-settings-20261129","integration/crelavo-final-20261205"].includes(process.env.VERCEL_GIT_COMMIT_REF??"")||process.env.STUDIO_AGENT_TEST_DATABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co")return Response.json({ok:false},{status:403,headers:{"Cache-Control":"no-store"}});
  return Response.json({ok:true,state:"connection_verified",processed:0,paidDispatch:false,creditsChanged:false},{headers:{"Cache-Control":"no-store"}});
 }
 const e=stageEnvironment();if(!e)return Response.json({ok:false,code:"worker_disabled"},{status:503});
 if(railway&&e.scope!=="isolated")return Response.json({ok:false},{status:403,headers:{"Cache-Control":"no-store"}});
 try{if(railway)return Response.json({ok:true,...await workerStageTick(e)},{headers:{"Cache-Control":"no-store"}});if(e.scope==="production"){const video=await videoLiveTick();if(video.processed)return Response.json({ok:true,video},{headers:{"Cache-Control":"no-store"}});const reconciliation=await reconcileVerifiedStageOnce(e.db);if(reconciliation.processed)return Response.json({ok:true,reconciliation},{headers:{"Cache-Control":"no-store"}});const customerVideo=await videoLiveTick({customer:true});if(process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED==="1")console.info("CUSTOMER_VIDEO_WORKER_TICK",JSON.stringify({state:customerVideo.state,processed:customerVideo.processed}));if(customerVideo.processed)return Response.json({ok:true,customerVideo},{headers:{"Cache-Control":"no-store"}});const providerReadiness=await videoProviderPreflight(e);if(providerReadiness.processed)return Response.json({ok:true,providerReadiness},{headers:{"Cache-Control":"no-store"}});}const probe=await runStageProviderProbe(e);if(probe.processed)return Response.json({ok:true,probe},{headers:{"Cache-Control":"no-store"}});return Response.json({ok:true,...await workerStageTick(e)},{headers:{"Cache-Control":"no-store"}});}catch{return Response.json({ok:false,code:"worker_unconfirmed"},{status:503});}
}
