import {z} from "zod";
// Portable editable project; explicitly exported/imported by the user. No storage or network.
const mime=z.enum(["image/png","image/jpeg","image/webp","image/gif","image/avif"]);
const asset=z.strictObject({name:z.string().min(1).max(120),mime,bytes:z.number().int().min(1).max(25000000)});
const layer=z.strictObject({id:z.string().uuid(),name:z.string().min(1).max(80),x:z.number().min(0).max(100),y:z.number().min(0).max(100),size:z.number().min(5).max(100),opacity:z.number().min(0).max(100),visible:z.boolean(),asset});
const manifest=z.strictObject({version:z.literal(1),source:asset,settings:z.strictObject({rotation:z.union([z.literal(0),z.literal(90),z.literal(180),z.literal(270)]),flipped:z.boolean(),brightness:z.number().min(0).max(200),contrast:z.number().min(10).max(200),saturation:z.number().min(10).max(200),ratio:z.enum(["original","1:1","16:9","9:16","4:5"]),format:z.enum(["png","jpeg","webp"]),resolution:z.union([z.literal(1024),z.literal(2048),z.literal(4096)]),overlay:z.string().max(100),overlayColor:z.string().regex(/^#[0-9a-fA-F]{6}$/),overlaySize:z.number().min(2).max(12),background:z.enum(["transparent","#ffffff","#111827","#64748b"])}),layers:z.array(layer).max(8)}).superRefine((m,c)=>{if(new Set(m.layers.map(l=>l.id)).size!==m.layers.length)c.addIssue({code:"custom",message:"Duplicate layer ID"});if(m.layers.some(l=>!["image/png","image/jpeg","image/webp"].includes(l.asset.mime)))c.addIssue({code:"custom",message:"Unsupported layer MIME"});});
const MAGIC="CRLVIMG1",MAX=75000000,HEADER=65536;
export type ImageProjectManifest=z.infer<typeof manifest>;
export function encodeImageProject(raw:unknown,source:Blob,layers:Blob[]){
 const m=manifest.parse(raw),assets=[m.source,...m.layers.map(l=>l.asset)],blobs=[source,...layers];
 if(blobs.length!==assets.length||blobs.some((b,i)=>b.size!==assets[i].bytes||b.type!==assets[i].mime))throw Error("Project asset mismatch");
 const header=new TextEncoder().encode(JSON.stringify(m));
 const bytes=12+header.length+blobs.reduce((n,b)=>n+b.size,0);
 if(header.length>HEADER||bytes>MAX)throw Error("Project exceeds 75 MB");
 const prefix=new Uint8Array(12);prefix.set(new TextEncoder().encode(MAGIC));new DataView(prefix.buffer).setUint32(8,header.length);
 return new Blob([prefix,header,...blobs],{type:"application/octet-stream"});
}
export async function decodeImageProject(file:Blob){
 if(file.size<13||file.size>MAX)throw Error("Invalid project size");
 const prefix=new Uint8Array(await file.slice(0,12).arrayBuffer());
 if(new TextDecoder().decode(prefix.slice(0,8))!==MAGIC)throw Error("Invalid project signature");
 const length=new DataView(prefix.buffer).getUint32(8);
 if(length<2||length>HEADER||12+length>=file.size)throw Error("Invalid manifest length");
 const m=manifest.parse(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await file.slice(12,12+length).arrayBuffer())));
 let cursor=12+length;
 const blobs=[m.source,...m.layers.map(l=>l.asset)].map(a=>{const end=cursor+a.bytes;if(end>file.size)throw Error("Incomplete project asset");const blob=file.slice(cursor,end,a.mime);cursor=end;return blob;});
 if(cursor!==file.size)throw Error("Unexpected project bytes");
 return {manifest:m,source:blobs[0],layers:blobs.slice(1)};
}
