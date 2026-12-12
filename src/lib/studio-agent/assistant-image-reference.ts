import {z} from "zod";
import sharp from "sharp";
import type {supabaseAdmin} from "@/lib/supabase";

const uuid=z.string().uuid();
const maxBytes=4*1024*1024;
// Only called for an explicitly confirmed image-analysis request by its verified owner.
// The returned data URL is ephemeral and is never exposed to the browser or saved.
export async function loadOwnedAssistantImage(db:ReturnType<typeof supabaseAdmin>,userId:string,rawId:unknown){
 if(process.env.VERCEL_ENV!=="production"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co")throw Error("reference_unavailable");
 const id=uuid.parse(rawId);uuid.parse(userId);
 const {data:row,error}=await db.from("studio_assets").select("id,project_id,bucket_id,object_path,content_type,byte_size,metadata").eq("id",id).eq("user_id",userId).eq("kind","reference").eq("bucket_id","studio-private").maybeSingle();
 if(error||!row||!uuid.safeParse(row.project_id).success||row.metadata?.permission!==true||!["character","product","location","wardrobe","style","reference"].includes(row.metadata?.referenceKind))throw Error("reference_not_eligible");
 const mime=String(row.content_type??""),bytes=Number(row.byte_size),prefix=userId+"/"+row.project_id+"/",path=String(row.object_path??"");
 if(!["image/png","image/jpeg","image/webp"].includes(mime)||!Number.isSafeInteger(bytes)||bytes<1||bytes>maxBytes||!path.startsWith(prefix))throw Error("reference_not_eligible");
 const filename=path.slice(prefix.length);if(!/^[a-f0-9-]{36}\.(png|jpg|webp)$/i.test(filename))throw Error("reference_path_invalid");
 const [project,bucket,listing]=await Promise.all([db.from("studio_projects").select("id").eq("id",row.project_id).eq("user_id",userId).eq("category","elements").maybeSingle(),db.storage.getBucket("studio-private"),db.storage.from("studio-private").list(prefix.slice(0,-1),{search:filename,limit:2})]);
 const object=listing.data?.find(v=>v.name===filename);
 if(project.error||!project.data||bucket.error||bucket.data?.public!==false||listing.error||!object||Number(object.metadata?.size)!==bytes||object.metadata?.mimetype!==mime)throw Error("reference_storage_unconfirmed");
 const download=await db.storage.from("studio-private").download(path);if(download.error||!download.data||download.data.size!==bytes)throw Error("reference_storage_unconfirmed");
 const buffer=Buffer.from(await download.data.arrayBuffer());
 const img=sharp(buffer,{limitInputPixels:16_000_000,failOn:"error"});
 const info=await img.metadata(),format=mime==="image/jpeg"?"jpeg":mime.slice(6);
 if(info.format!==format||!info.width||!info.height||(info.pages??1)>1)throw Error("reference_image_invalid");
 const clean=await img.rotate().resize({width:768,height:768,fit:"inside",withoutEnlargement:true}).flatten({background:"#ffffff"}).jpeg({quality:80}).toBuffer();
 if(clean.length<1||clean.length>1024*1024)throw Error("reference_image_invalid");
 return "data:image/jpeg;base64,"+clean.toString("base64");
}
