import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const origin="http://127.0.0.1:4177";
const fixture=await sharp({create:{width:640,height:360,channels:3,background:"#145a9a"}}).composite([{input:Buffer.from('<svg width="640" height="360"><rect x="35" y="40" width="160" height="120" fill="#e3b874"/></svg>')}]).png().toBuffer();
const layer=await sharp({create:{width:64,height:64,channels:4,background:{r:230,g:30,b:90,alpha:1}}}).png().toBuffer();
const browser=await chromium.launch({headless:true});
try{
 for(const size of [{width:1440,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport:size,acceptDownloads:true});
  // This acceptance deliberately never accesses cloud, provider or payment APIs.
  await context.route("**/*",route=>{const url=new URL(route.request().url());return url.origin===origin&&!url.pathname.startsWith("/api/")?route.continue():route.abort();});
  const page=await context.newPage();page.setDefaultTimeout(30000);
  page.on("pageerror",e=>console.log("Browser fixture error:",e.message.slice(0,300)));
  const res=await page.goto(origin+"/studio-browser-local-fixture",{waitUntil:"domcontentloaded"});assert.equal(res?.status(),200);
  const file=page.getByLabel("Select local image");
  await file.waitFor({state:"attached"});await file.setInputFiles({name:"source.png",mimeType:"image/png",buffer:fixture});
  const canvas=page.getByLabel("Image preview");await canvas.waitFor({state:"visible"});
  const pixels=()=>canvas.evaluate(c=>({width:c.width,height:c.height,sample:Array.from(c.getContext("2d").getImageData(10,10,1,1).data)}));
  await page.waitForFunction(()=>{const c=document.querySelector('canvas[aria-label="Image preview"]');return c?.getContext("2d")?.getImageData(10,10,1,1).data[3]===255;});
  const original=await pixels();assert(original.width>original.height);
  await page.getByRole("button",{name:"↷ Rotate",exact:true}).click();
  await page.waitForFunction(()=>{const c=document.querySelector('canvas[aria-label="Image preview"]');return c&&c.height>c.width;});
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await page.waitForFunction(()=>{const c=document.querySelector('canvas[aria-label="Image preview"]');return c&&c.width>c.height;});
  await page.getByLabel("Brightness",{exact:true}).fill("150");
  await page.getByLabel("Add layer").setInputFiles({name:"layer.png",mimeType:"image/png",buffer:layer});
  await page.getByRole("button",{name:"Undo layer edit",exact:true}).waitFor({state:"visible"});
  await page.waitForFunction(()=>Array.from(document.querySelectorAll("button")).some(b=>b.textContent==="Undo layer edit"&&!b.disabled));
  await page.getByRole("button",{name:"Undo layer edit",exact:true}).click();
  await page.getByRole("button",{name:"Redo layer edit",exact:true}).click();
  const projectDownload=page.waitForEvent("download");await page.getByRole("button",{name:"Save editable project",exact:true}).click();
  const project=await projectDownload,projectPath=join(tmpdir(),"crelavo-browser-"+size.width+".crelavoimg");await project.saveAs(projectPath);assert((await readFile(projectPath)).length>fixture.length);
  const savedBytes=await readFile(projectPath);const manifestLength=savedBytes.readUInt32BE(8);assert.equal(savedBytes.subarray(0,8).toString(),"CRLVIMG1");const savedManifest=JSON.parse(savedBytes.subarray(12,12+manifestLength).toString());assert.equal(savedManifest.settings.brightness,150);assert.equal(savedManifest.layers.length,1);
  console.log("PASS desktop/mobile fixture saved valid project manifest "+size.width);
  await page.reload({waitUntil:"networkidle"});
  await page.getByRole("button",{name:"Open project",exact:true}).waitFor({state:"visible"});
  const chooser=page.waitForEvent("filechooser");await page.getByRole("button",{name:"Open project",exact:true}).click();await (await chooser).setFiles(projectPath);
  try{await page.getByText("Editable project reopened with original images and layers.",{exact:false}).waitFor({state:"visible"});}catch(e){console.log("Reopen status:",await page.locator(".studio-compact-image-editor [role=status]").allTextContents());throw e;}
  assert.equal(await page.getByLabel("Brightness",{exact:true}).inputValue(),"150");
  const imageDownload=page.waitForEvent("download");await page.getByRole("button",{name:"Download PNG",exact:true}).click();
  const exported=await imageDownload,exportPath=join(tmpdir(),"crelavo-browser-"+size.width+".png");await exported.saveAs(exportPath);
  const meta=await sharp(await readFile(exportPath)).metadata();assert.equal(meta.format,"png");assert(meta.width>meta.height);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(overflow<=2,"horizontal overflow: "+overflow);
  console.log("PASS actual Chromium local editor: "+size.width+"x"+size.height+" upload, rotate, layer undo/redo, editable save/reopen, PNG export, viewport");
  await context.close();
 }
}finally{await browser.close();}
