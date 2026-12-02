import "server-only";
import {createHash} from "node:crypto";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {assertBusinessDownloadPaymentClear} from "@/lib/business-payment-journal";
const TEST_URL="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const spec={video:{bucket:"business-creative-private",mime:"video/mp4",ext:"mp4",limit:50*1024*1024},image:{bucket:"business-creative-images-private",mime:"image/png",ext:"png",limit:12*1024*1024}} as const;
export const downloadRequest=z.strictObject({jobId:z.string().uuid(),kind:z.enum(["video","image"])});
export type DownloadRequest=z.infer<typeof downloadRequest>;
const candidate=z.strictObject({object_path:z.string().min(1).max(200),sha256:z.string().regex(/^[a-f0-9]{64}$/),byte_length:z.number().int().min(32),payment_id:z.string().regex(/^pay_[A-Za-z0-9_-]+$/)});
export function downloadPilotEnabled(owner:string){
 return process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL===TEST_URL&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_PRIVATE_STORAGE_TEST_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_DOWNLOAD_TEST_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_DOWNLOAD_CANARY_ID===owner;
}
export function downloadJobApproved(owner:string,input:DownloadRequest){
 return downloadPilotEnabled(owner)&&process.env.CRELAVO_BUSINESS_DOWNLOAD_APPROVED_JOB_ID===input.jobId&&process.env.CRELAVO_BUSINESS_DOWNLOAD_APPROVED_KIND===input.kind;
}
async function getCandidate(owner:string,input:DownloadRequest){
 const r=await supabaseAdmin().rpc("business_download_candidate",{p_user:owner,p_job:input.jobId,p_kind:input.kind});
 if(r.error||!Array.isArray(r.data)||r.data.length!==1)throw Error("download_not_available");
 const a=candidate.parse(r.data[0]),s=spec[input.kind];
 if(a.object_path!==owner+"/"+input.jobId+"/"+a.sha256+"."+s.ext||a.byte_length>s.limit)throw Error("download_not_available");
 return a;
}
export async function createBusinessPrivateDownload(owner:string,input:DownloadRequest){
 if(!downloadJobApproved(owner,input))throw Error("download_not_available");
 const a=await getCandidate(owner,input),s=spec[input.kind],db=supabaseAdmin();
 await assertBusinessDownloadPaymentClear(owner,a.payment_id);
 const bucket=await db.storage.getBucket(s.bucket),b=bucket.data;
 if(bucket.error||!b||b.public!==false||Number(b.file_size_limit)!==s.limit||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!==s.mime)throw Error("download_storage_unverified");
 const store=db.storage.from(s.bucket),stored=await store.download(a.object_path);
 if(stored.error||!stored.data||stored.data.size!==a.byte_length||stored.data.size>s.limit||stored.data.type.split(";")[0].trim()!==s.mime)throw Error("download_artifact_unverified");
 if(createHash("sha256").update(Buffer.from(await stored.data.arrayBuffer())).digest("hex")!==a.sha256)throw Error("download_artifact_unverified");
 const after=await getCandidate(owner,input);
 if(JSON.stringify(a)!==JSON.stringify(after)||!downloadJobApproved(owner,input))throw Error("download_not_available");
 await assertBusinessDownloadPaymentClear(owner,a.payment_id);
 const signed=await store.createSignedUrl(a.object_path,60,{download:true});
 if(signed.error||!signed.data?.signedUrl)throw Error("download_not_available");
 const url=new URL(signed.data.signedUrl);
 if(url.origin!==TEST_URL||url.pathname!=="/storage/v1/object/sign/"+s.bucket+"/"+a.object_path||!url.searchParams.get("token")||url.username||url.password||url.hash)throw Error("download_url_unverified");
 return {url:url.href,expiresIn:60,kind:input.kind,jobId:input.jobId};
}
