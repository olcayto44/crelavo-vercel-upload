import {NextRequest,NextResponse} from "next/server";
import {verifySpaceFrameToken} from "@/lib/space-design-frame-token.server";
import {readSpaceAnimationFrames} from "@/lib/space-design-animation-media.server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 try{
 if(process.env.SPACE_DESIGN_WORKER_ENABLED!=="true")throw Error();
 const token=req.nextUrl.pathname.split("/").pop()||"";
 const claims=verifySpaceFrameToken(token);
 const frames=await readSpaceAnimationFrames(claims.userId,claims.jobId);
 const frame=frames[claims.frame];
 if(frame.sha!==claims.sha)throw Error();
 const b=frame.bytes;
 const jpeg=b.length>3&&b[0]===255&&b[1]===216&&b[2]===255;
 const png=b.length>8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(!jpeg&&!png)throw Error();
 return new NextResponse(new Uint8Array(b),{headers:{"Content-Type":jpeg?"image/jpeg":"image/png","Content-Length":String(b.length),"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow, noarchive"}});
 }catch{return new NextResponse(null,{status:404,headers:{"Cache-Control":"no-store"}});}
}
