const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),net=require("node:net"),{spawn}=require("node:child_process"),{DatabaseSync}=require("node:sqlite"),{load}=require("./studio-agent-test-loader.cjs");
const {buildWebsiteSelfHostedBundle}=load("src/lib/website-selfhost-bundle.ts");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"crelavo-website-e2e-"));
const design={version:2,brand:"Fixture Studio",language:"en",layout:"editorial",palette:"ink",industryScope:{sector:"custom",extraModules:["cms","forms","accounts","catalog","orders"]},pages:[{slug:"home",nav:"Home",title:"Fixture Studio",description:"Design services for independent businesses.",headline:"A considered design practice",lead:"Design services for local businesses.",sections:[{heading:"Services",body:"Visual identity and website design."}],faq:[]}]};
let child;
async function port(){const server=net.createServer();await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});const p=server.address().port;await new Promise(resolve=>server.close(resolve));return p;}
(async()=>{
 const bundle=buildWebsiteSelfHostedBundle({design,revision:1,heroMedia:[],articles:[],catalog:[{sku:"SAMPLE",name:"Sample product",description:"Test item only",price_minor:1000,currency:"USD",stock:5,visible:true}]});
 assert(bundle.entries.some(e=>e.name==="order-billing.cjs"));assert(bundle.zip.length>100);
 for(const e of bundle.entries){const target=path.join(dir,e.name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,e.content);}
 const p=await port(),origin="http://127.0.0.1:"+p,password="synthetic-owner-password-123";
 // Never inherit production secrets or activate external transport.
 const env={PATH:process.env.PATH,SITE_LOCAL_ONLY:"1",PORT:String(p),SITE_ORIGIN:origin,SITE_ADMIN_PASSWORD:password,SITE_DATA_DIR:path.join(dir,"private"),SITE_CUSTOMER_ACCOUNTS:"1"};
 child=spawn(process.execPath,[path.join(dir,"server.cjs")],{cwd:dir,env,stdio:["ignore","pipe","pipe"]});
 let output="";child.stdout.on("data",b=>output+=b);child.stderr.on("data",b=>output+=b);
 for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error(output.slice(-2000));try{if((await fetch(origin+"/healthz")).ok)break}catch{}await new Promise(r=>setTimeout(r,125));if(i===79)throw Error("runtime startup timeout "+output.slice(-2000))}
 async function req(route,fields,cookie){const r=await fetch(origin+route,{redirect:"manual",headers:{...(cookie?{Cookie:cookie}:{}),...(fields?{Origin:origin,"Content-Type":"application/x-www-form-urlencoded"}:{})},...(fields?{method:"POST",body:new URLSearchParams(fields)}:{})});return {status:r.status,html:await r.text(),cookie:r.headers.get("set-cookie")?.split(";")[0],location:r.headers.get("location")}}
 assert.equal((await req("/")).status,200);assert.equal((await req("/admin/order-document?id="+"a".repeat(64))).status,403);
 assert.equal((await req("/member/orders")).status,403);
 const memberPage=await req("/member");assert.equal(memberPage.status,200);assert(!memberPage.html.includes("/member/signup-request"),"public registration must be off locally");
 const quote=await req("/cart/quote",{qty_SAMPLE:"2"});assert.equal(quote.status,200);const id=quote.html.match(/name="quote" value="([a-f0-9]{64})"/)[1];
 const submitted=await req("/cart/submit",{quote:id,name:"Synthetic Buyer",email:"buyer@example.com"});assert.equal(submitted.status,303);
 assert.equal((await req("/cart/submit",{quote:id,name:"Synthetic Buyer",email:"buyer@example.com"})).status,303);
 const login=await req("/admin/login",{password});assert.equal(login.status,303);assert(login.cookie);
 const admin=await req("/admin",undefined,login.cookie);assert.equal(admin.status,200);
 const csrf=admin.html.match(/name="csrf" value="([a-f0-9]{64})"/)[1];
 const estimate={csrf,id,expected:"0",shipping_minor:"400",tax_bps:"1000",confirm:"estimate"};
 assert.equal((await req("/admin/order-billing-review",estimate)).status,403);
 assert.equal((await req("/admin/order-billing-review",{...estimate,csrf:"wrong"},login.cookie)).status,403);
 assert.equal((await req("/admin/order-billing-review",estimate,login.cookie)).status,303);
 assert.equal((await req("/admin/order-billing-review",estimate,login.cookie)).status,409);
 const doc=await req("/admin/order-document?id="+id,undefined,login.cookie);assert.equal(doc.status,200);assert(doc.html.includes("NOT A TAX INVOICE"));assert(doc.html.includes("$26.00"));
 assert.equal((await req("/admin/cart-order",{csrf,id,expected:"pending",next:"accepted"},login.cookie)).status,303);
 assert.equal((await req("/admin/order-shipping-record",{csrf,id,expected:"0",carrier:"Synthetic Carrier",tracking:"TEST-123"},login.cookie)).status,303);
 const data=new DatabaseSync(path.join(dir,"private","site.sqlite"),{readOnly:true});try{
 assert.equal(data.prepare("SELECT stock FROM products WHERE sku='SAMPLE'").get().stock,3);
 const b=data.prepare("SELECT * FROM cart_billing_reviews WHERE order_id=?").get(id);
 assert.equal(b.tax_minor,200);assert.equal(b.shipping_minor,400);assert.equal(b.subtotal_minor,2000);assert.equal(data.prepare("SELECT total_minor FROM cart_orders WHERE id=?").get(id).total_minor,2000);
 assert.equal(data.prepare("SELECT tracking FROM cart_shipping_records WHERE order_id=?").get(id).tracking,"TEST-123");
 assert.equal(data.prepare("SELECT count(*) n FROM payment_test_runs").get().n,0);
 }finally{data.close()}
 console.log("PASS Website commercial ZIP runtime: extracted actual bundle, localhost HTTP, owner session/CSRF, cart and stock, review totals/document, shipment, disabled live payments");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>{child.once("exit",resolve);setTimeout(resolve,3000).unref()})}fs.rmSync(dir,{recursive:true,force:true})});
