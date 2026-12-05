// Exact approved HTTPS host; no redirects, authentication headers or arbitrary client URLs.
// IPv4-only DNS pinning for test media download, rejecting special/private ranges.
const https=require("node:https"),dns=require("node:dns/promises"),net=require("node:net");
const MAX=50*1024*1024;
function publicIPv4(ip){
 if(net.isIP(ip)!==4)return false;
 const [a,b,c]=ip.split(".").map(Number);
 return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===0||b===168||(b===88&&c===99)))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
}
function approvedVideoUrl(raw,host){
 const u=new URL(raw);
 if(!host||!/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(host)||net.isIP(host)||u.protocol!=="https:"||u.hostname!==host||u.port||u.username||u.password||u.hash)throw Error("result_host_unapproved");
 return u;
}
async function downloadApprovedVideo(raw,host){
 const u=approvedVideoUrl(raw,host),addresses=await dns.resolve4(u.hostname);
 if(!addresses.length||addresses.some(a=>!publicIPv4(a)))throw Error("result_address_unapproved");
 const pinned=addresses[0];
 return new Promise((resolve,reject)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  const req=https.get(u,{signal:controller.signal,family:4,lookup:(_name,options,callback)=>options.all?callback(null,[{address:pinned,family:4}]):callback(null,pinned,4),headers:{Accept:"video/mp4","Accept-Encoding":"identity"}},res=>{
   const type=String(res.headers["content-type"]??"").split(";")[0].trim().toLowerCase(),len=Number(res.headers["content-length"]??0);
   if(res.statusCode!==200||type!=="video/mp4"||!Number.isSafeInteger(len)||len<0||len>MAX||res.headers["content-encoding"]&&res.headers["content-encoding"]!=="identity"){res.destroy();reject(Error("result_response_unverified"));return}
   const chunks=[];let size=0;
   res.on("data",chunk=>{size+=chunk.length;if(size>MAX){res.destroy(Error("result_size_limit"));return;}chunks.push(chunk)});
   res.on("error",reject);res.on("aborted",()=>reject(Error("result_aborted")));
   res.on("end",()=>{if(size<32||(len&&size!==len)){reject(Error("result_length_mismatch"));return;}resolve(Buffer.concat(chunks,size))});
  });
  req.on("error",reject);req.on("close",()=>clearTimeout(timer));
 });
}
module.exports={publicIPv4,approvedVideoUrl,downloadApprovedVideo};
