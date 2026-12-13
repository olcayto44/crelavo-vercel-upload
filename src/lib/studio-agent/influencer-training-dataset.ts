import {createHash} from "node:crypto";
import {trainingPlan,trainingTrigger,steps,maxMicroUsd,trainer} from "./influencer-training-contract";
import type {z} from "zod";
import type {supabaseAdmin} from "../supabase";
const sharp:typeof import("sharp").default=require("sharp");
type DB=ReturnType<typeof supabaseAdmin>;
type Plan=z.infer<typeof trainingPlan>;
const digest=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const crcTable=Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(b:Buffer){let n=0xffffffff;for(const x of b)n=crcTable[(n^x)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
export function trainingArchive(images:Buffer[]){
 if(images.length!==10||images.some(b=>b.length<1000||b.length>2000000)||new Set(images.map(digest)).size!==10)throw Error("training_images");
 let offset=0;const chunks:Buffer[]=[],central:Buffer[]=[];
 for(const [i,b] of images.entries()){
  const name=Buffer.from("portrait-"+String(i+1).padStart(2,"0")+".jpg"),crc=crc32(b);
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt32LE(crc,14);l.writeUInt32LE(b.length,18);l.writeUInt32LE(b.length,22);l.writeUInt16LE(name.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(b.length,20);c.writeUInt32LE(b.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);
  chunks.push(l,name,b);central.push(c,name);offset+=l.length+name.length+b.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(images.length,8);end.writeUInt16LE(images.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,directory,end]);
}
export async function prepareDataset(db:DB,owner:string,plan:Plan){
 const bucket=await db.storage.getBucket("studio-private");if(bucket.error||bucket.data?.public!==false)throw Error("training_private_bucket");
 const {data:rows,error}=await db.from("studio_assets").select("id,user_id,project_id,kind,bucket_id,object_path,content_type,byte_size,metadata").eq("user_id",owner).in("id",plan.imageIds);
 if(error||!rows||rows.length!==10)throw Error("training_asset_scope");
 const projects=Array.from(new Set(rows.map(a=>a.project_id))),p=await db.from("studio_projects").select("id").eq("user_id",owner).eq("category","elements").in("id",projects);if(p.error||p.data?.length!==projects.length)throw Error("training_project_scope");
 const store=db.storage.from("studio-private"),images:Buffer[]=[],proofs:{id:string,sha256:string}[]=[];
 for(const id of plan.imageIds){
  const a=rows.find(x=>x.id===id),prefix=owner+"/"+a?.project_id+"/";
  if(!a||a.kind!=="reference"||a.bucket_id!=="studio-private"||a.metadata?.referenceKind!=="character"||a.metadata?.permission!==true||!["image/png","image/jpeg","image/webp"].includes(a.content_type)||!Number.isSafeInteger(a.byte_size)||a.byte_size<1000||a.byte_size>10000000||typeof a.object_path!=="string"||!a.object_path.startsWith(prefix)||! /^[a-f0-9-]{36}\.(png|jpg|webp)$/i.test(a.object_path.slice(prefix.length)))throw Error("training_asset_permission");
  const o=await store.download(a.object_path);if(o.error||!o.data||o.data.size!==a.byte_size||o.data.type.split(";")[0]!==a.content_type)throw Error("training_asset_read");
  const raw=Buffer.from(await o.data.arrayBuffer()),s=sharp(raw,{limitInputPixels:16000000,failOn:"warning"}),m=await s.metadata();
  if(!["png","jpeg","webp"].includes(m.format??"")||!m.width||!m.height||Math.min(m.width,m.height)<512||(m.pages??1)!==1)throw Error("training_image_geometry");
  const normalized=await s.rotate().resize({width:1024,height:1024,fit:"inside",withoutEnlargement:true}).flatten({background:"#ffffff"}).jpeg({quality:85}).toBuffer();
  images.push(normalized);proofs.push({id,sha256:digest(raw)});
 }
 const archive=trainingArchive(images),sha=digest(archive),path=owner+"/influencer-training/"+plan.id+"/dataset.zip";
 const uploaded=await store.upload(path,archive,{contentType:"application/zip",upsert:false,cacheControl:"0"});if(uploaded.error)throw Error("training_archive_unconfirmed");
 const read=await store.download(path);if(read.error||!read.data||read.data.size!==archive.length||digest(Buffer.from(await read.data.arrayBuffer()))!==sha)throw Error("training_archive_readback");
 return {path,sha,bytes:archive.length,proofs,trigger:trainingTrigger(plan.id),steps,capMicroUsd:maxMicroUsd,trainer};
}
