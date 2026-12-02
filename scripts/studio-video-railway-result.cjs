// Railway staging entrypoint. Only polls an already submitted exact test task; never calls paid submit or settle.
// Disabled by default. Finite execution avoids unattended long-running provider loops.
const {spawn}=require("node:child_process"),path=require("node:path");
const env=process.env;
if(env.RAILWAY_ENVIRONMENT_NAME!=="staging"||env.CRELAVO_STUDIO_VIDEO_RAILWAY_RESULT_ENABLED!=="1"||env.STUDIO_AGENT_TEST_DATABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||env.CRELAVO_STUDIO_VIDEO_RESULT_TEST_ENABLED!=="1"){console.log("studio-video-railway-result: disabled");process.exit(0)}
const child=spawn(process.execPath,[path.join(__dirname,"studio-video-test-worker.cjs"),"--confirm-result-read"],{stdio:"inherit",env});
const timer=setTimeout(()=>child.kill("SIGTERM"),150000);
child.on("error",()=>{clearTimeout(timer);process.exitCode=1});
child.on("exit",code=>{clearTimeout(timer);process.exitCode=code===0?0:1});
