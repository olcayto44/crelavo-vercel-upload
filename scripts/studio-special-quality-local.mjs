// Bounded, private, local review. No external inference or provider retry.
// A high-fidelity enhancement is eligible for automatic review only when
// sampled visual structure and decoded audio both agree with the verified input.
// Other operations require independent content/semantic evidence.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
const exec=promisify(execFile),W=160,H=90,N=W*H;
export const qualityPolicy="local-enhance-fidelity-v1";
export function compareLuma(a,b){
 if(!Buffer.isBuffer(a)||!Buffer.isBuffer(b)||a.length!==N||b.length!==N)throw Error("QUALITY_FRAME_SCOPE");
 let abs=0,bad=0,meanA=0,meanB=0,aa=0,bb=0,ab=0,edgeA=0,edgeB=0,edgeError=0;
 for(let i=0;i<N;i++){const x=a[i],y=b[i],d=Math.abs(x-y);abs+=d;bad+=d>32?1:0;meanA+=x;meanB+=y;aa+=x*x;bb+=y*y;ab+=x*y;}
 for(let y=1;y<H;y++)for(let x=1;x<W;x++){const i=y*W+x,da=Math.abs(a[i]-a[i-1])+Math.abs(a[i]-a[i-W]),db=Math.abs(b[i]-b[i-1])+Math.abs(b[i]-b[i-W]);edgeA+=da;edgeB+=db;edgeError+=Math.abs(da-db);}
 meanA/=N;meanB/=N;
 const va=Math.max(0,aa/N-meanA*meanA),vb=Math.max(0,bb/N-meanB*meanB),cov=ab/N-meanA*meanB,c1=6.5025,c2=58.5225;
 const ssim=((2*meanA*meanB+c1)*(2*cov+c2))/((meanA*meanA+meanB*meanB+c1)*(va+vb+c2));
 return {ssim,mae:abs/N,largeChange:bad/N,sourceDetail:edgeA/N,detailRatio:edgeB/Math.max(1,edgeA),edgeError:edgeError/N};
}
export function compareRgb(a,b){
 if(!Buffer.isBuffer(a)||!Buffer.isBuffer(b)||a.length!==N*3||b.length!==N*3)throw Error("QUALITY_COLOR_SCOPE");
 let total=0,bad=0;for(let i=0;i<N;i++){let max=0;for(let j=0;j<3;j++){const d=Math.abs(a[3*i+j]-b[3*i+j]);total+=d;max=Math.max(max,d);}if(max>40)bad++;}
 return {colorMae:total/(N*3),colorLargeChange:bad/N};
}
export function comparePcm(a,b){
 if(!Buffer.isBuffer(a)||!Buffer.isBuffer(b)||a.length%2||b.length%2)throw Error("QUALITY_AUDIO_SCOPE");
 const n=a.length/2,m=b.length/2;if(n<4000||m<4000||n>90000||m>90000||Math.abs(n-m)>2000)return {pass:false,correlation:0,energyRatio:0,lagSamples:0};
 let best=-1,ratio=0,lag=0;
 // Align a small codec delay at 8 kHz; use normalized waveform agreement.
 for(let shift=-800;shift<=800;shift+=8){const start=Math.max(0,-shift),end=Math.min(n,m-shift);let aa=0,bb=0,ab=0;for(let i=start;i<end;i+=4){const x=a.readInt16LE(i*2),y=b.readInt16LE((i+shift)*2);aa+=x*x;bb+=y*y;ab+=x*y;}
  const c=aa&&bb?ab/Math.sqrt(aa*bb):-1;if(c>best){best=c;ratio=aa?bb/aa:0;lag=shift;}}
 return {pass:best>=.98&&ratio>=.80&&ratio<=1.25,correlation:best,energyRatio:ratio,lagSamples:lag};
}
export function assessEnhancement({frames,audio,hasAudio,geometryPassed}){
 const pass=geometryPassed===true&&Array.isArray(frames)&&frames.length>=5&&frames.every(f=>Number.isFinite(f.ssim)&&f.ssim>=.96&&f.mae<=6&&f.largeChange<=.025&&f.sourceDetail>=2&&f.detailRatio>=.98&&f.detailRatio<=1.8&&f.edgeError<=5&&f.colorMae<=7&&f.colorLargeChange<=.025)&&(!hasAudio||audio?.pass===true);
 return {policy:qualityPolicy,decision:pass?"eligible":"manual_review",geometryPassed:geometryPassed===true,frames:frames??[],audio:audio??null};
}
export async function inspectEnhancementFidelity(source,result,proof,options={}){
 if(!Buffer.isBuffer(source)||!Buffer.isBuffer(result)||source.length>50000000||result.length>50000000||!Number.isSafeInteger(proof.duration_ms)||proof.duration_ms<500||proof.duration_ms>5000)return {policy:qualityPolicy,decision:"manual_review",reason:"bounded_source_required"};
 const ffmpeg=options.ffmpeg||"ffmpeg",dir=await mkdtemp(join(tmpdir(),"crelavo-quality-"));
 try{
  const a=join(dir,"source.mp4"),b=join(dir,"output.mp4");await writeFile(a,source,{mode:0o600});await writeFile(b,result,{mode:0o600});
  const base=["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov"];
  const frame=async(file,at,fmt)=>(await exec(ffmpeg,[...base,"-ss",String(at),"-i",file,"-map","0:v:0","-vf","scale=160:90,format="+fmt,"-frames:v","1","-threads","1","-pix_fmt",fmt,"-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:N*3+1024})).stdout;
  const frames=[];for(let i=0;i<5;i++){const t=proof.duration_ms/1000*(i+.5)/5;frames.push({...compareLuma(await frame(a,t,"gray"),await frame(b,t,"gray")),...compareRgb(await frame(a,t,"rgb24"),await frame(b,t,"rgb24"))});}
  const pcm=async(file)=>(await exec(ffmpeg,[...base,"-i",file,"-map","0:a:0","-vn","-ac","1","-ar","8000","-t","5.1","-c:a","pcm_s16le","-f","s16le","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:100000})).stdout;
  const audio=proof.hasAudio?comparePcm(await pcm(a),await pcm(b)):null;
  return assessEnhancement({frames,audio,hasAudio:proof.hasAudio,geometryPassed:true});
 }catch{return {policy:qualityPolicy,decision:"manual_review",reason:"local_comparison_unavailable"};}finally{await rm(dir,{recursive:true,force:true});}
}
