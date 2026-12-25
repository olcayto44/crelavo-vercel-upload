import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import {z} from "zod";
const schema=z.object({userId:z.string().uuid(),jobId:z.string().uuid(),frame:z.enum(["first","last"]),sha:z.string().regex(/^[a-f0-9]{64}$/),exp:z.number().int()}).strict();
function key(){const k=process.env.SPACE_DESIGN_MEDIA_SIGNING_KEY;if(!k||k.length<43)throw Error("media_signing_not_configured");return k;}
function sign(body:string){return createHmac("sha256",key()).update("space-animation-v1:"+body).digest();}
export function createSpaceFrameToken(input:Omit<z.infer<typeof schema>,"exp">){
 const claims=schema.parse({...input,exp:Math.floor(Date.now()/1000)+900});
 const body=Buffer.from(JSON.stringify(claims)).toString("base64url");
 return body+"."+sign(body).toString("base64url");
}
export function verifySpaceFrameToken(token:string){
 if(token.length>2048||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))throw Error("invalid_media_token");
 const [body,signature]=token.split(".");
 const expected=sign(body),actual=Buffer.from(signature,"base64url");
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw Error("invalid_media_signature");
 const claims=schema.parse(JSON.parse(Buffer.from(body,"base64url").toString("utf8")));
 const now=Math.floor(Date.now()/1000);
 if(claims.exp<=now||claims.exp>now+900)throw Error("media_token_expired");
 return claims;
}
