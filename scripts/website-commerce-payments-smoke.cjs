const assert=require("node:assert/strict"),crypto=require("node:crypto"),{DatabaseSync}=require("node:sqlite"),{load}=require("./studio-agent-test-loader.cjs");
const {standaloneWebsitePayments}=load("src/lib/website-selfhost-payments.ts"),{standaloneWebsitePaymentEvents}=load("src/lib/website-selfhost-payment-events.ts");
const mod={exports:{}};new Function("module","require",standaloneWebsitePayments)(mod,require);
const evt={exports:{}};new Function("module","require",standaloneWebsitePaymentEvents)(evt,require);
const db=new DatabaseSync(":memory:"),alice="a".repeat(64),bob="b".repeat(64),order="c".repeat(64);
db.exec("CREATE TABLE members(id TEXT PRIMARY KEY,username TEXT,state TEXT);CREATE TABLE member_verified_email(member_id TEXT PRIMARY KEY,email TEXT);CREATE TABLE cart_orders(id TEXT PRIMARY KEY,member_id TEXT,total_minor INTEGER,currency TEXT,state TEXT,created_at TEXT);CREATE TABLE cart_order_items(order_id TEXT,quantity INTEGER,price_minor INTEGER);");
for(const id of [alice,bob]){db.prepare("INSERT INTO members VALUES(?,?, 'active')").run(id,id.slice(0,8));db.prepare("INSERT INTO member_verified_email VALUES(?,?)").run(id,id.slice(0,8)+"@example.com");}
db.prepare("INSERT INTO cart_orders VALUES(?,?,1000,'USD','accepted','2026-11-29')").run(order,alice);db.prepare("INSERT INTO cart_order_items VALUES(?,2,500)").run(order);
const env={SITE_PAYMENT_TEST:"1",SITE_CUSTOMER_PAYMENT_TEST:"1",SITE_STRIPE_TEST_KEY:"sk_test_fixture_123456789",SITE_STRIPE_TEST_MONTHLY_PRICE:"price_monthfixture123",SITE_STRIPE_TEST_YEARLY_PRICE:"price_yearfixture123"};
const checkoutIds={membership:"cs_test_fixture_subscription",cart:"cs_test_fixture_cartpayment"},subId="sub_fixture_annual123",piId="pi_fixture_payment123",chId="ch_fixture_charge123",invId="in_fixture_renewal123";
let status=0,html="",calls=0,cancel=false,refunded=false,failAction=false;const sessions=new Map();
function response(obj){return Response.json({...obj,livemode:false})}
const transport=async(url,opts)=>{
 calls++;assert(opts.headers.Authorization.startsWith("Bearer sk_test_"));const p=url.split("/v1/")[1],f=new URLSearchParams(opts.body||"");
 if(p==="prices/"+env.SITE_STRIPE_TEST_YEARLY_PRICE)return response({object:"price",id:env.SITE_STRIPE_TEST_YEARLY_PRICE,active:true,type:"recurring",billing_scheme:"per_unit",recurring:{interval:"year",interval_count:1,usage_type:"licensed"},unit_amount:12000,currency:"usd"});
 if(p==="checkout/sessions"){assert(opts.headers["Idempotency-Key"]);const kind=f.get("mode")==="subscription"?"membership":"cart",id=checkoutIds[kind],ref=f.get("client_reference_id"),amount=kind==="membership"?12000:1000;const row={object:"checkout.session",id,client_reference_id:ref,metadata:{crelavo_test_run:ref},mode:f.get("mode"),currency:"usd",amount_total:amount,amount_subtotal:amount,total_details:{amount_discount:0,amount_shipping:0,amount_tax:0},status:"open",payment_status:"unpaid",url:"https://checkout.stripe.com/c/pay/"+id};sessions.set(id,row);return response(row)}
 if(p.startsWith("checkout/sessions/")){const id=p.split("/").at(-1),row=sessions.get(id);return response({...row,status:"complete",payment_status:"paid",...(id===checkoutIds.membership?{subscription:subId}:{payment_intent:piId})})}
 if(p==="subscriptions/"+subId){if(opts.method==="POST"){if(failAction)throw Error("synthetic network uncertainty");cancel=f.get("cancel_at_period_end")==="true"}const row=sessions.get(checkoutIds.membership);return response({object:"subscription",id:subId,metadata:{crelavo_test_run:row.client_reference_id},currency:"usd",items:{has_more:false,data:[{price:{id:env.SITE_STRIPE_TEST_YEARLY_PRICE,unit_amount:12000},quantity:1,current_period_start:Math.floor(Date.now()/1000)-1,current_period_end:Math.floor(Date.now()/1000)+31536000}]},status:"active",cancel_at_period_end:cancel,latest_invoice:invId})}
 if(p==="invoices/"+invId)return response({object:"invoice",id:invId,parent:{subscription_details:{subscription:subId}},currency:"usd",status:"paid",amount_paid:12000});
 if(p==="payment_intents/"+piId)return response({object:"payment_intent",id:piId,status:"succeeded",currency:"usd",amount:1000,amount_received:1000,latest_charge:chId});
 if(p==="charges/"+chId)return response({object:"charge",id:chId,payment_intent:piId,currency:"usd",amount:1000,amount_captured:1000,captured:true,paid:true,status:"succeeded",amount_refunded:refunded?1000:0,disputed:false,refunded});
 if(p==="refunds"){assert.equal(f.get("charge"),chId);assert.equal(f.get("amount"),"1000");refunded=true;return response({object:"refund",id:"re_fixture_refund123",charge:chId,currency:"usd",amount:1000,status:"succeeded"})}
 throw Error("unexpected synthetic provider request "+p);
};
const deps={db,config:{modules:["accounts","catalog","orders"],language:"en"},origin:new URL("https://fixture.example"),local:false,esc:String,hidden:(n,v)=>'<input name="'+n+'" value="'+v+'">',page:(_t,b)=>b,send:(_r,s,b)=>{status=s;html=b},redirect:()=>{},value:(f,n,max)=>String(f.get(n)||"").slice(0,max),token:()=>crypto.randomBytes(32).toString("hex"),crypto,transport,env,memberSession:req=>req.actor?{member:{id:req.actor},csrf:"csrf"}:null,form:async req=>new URLSearchParams(req.fields),csrf:(f,s)=>assert.equal(f.get("csrf"),s.csrf),rate:()=>true};
(async()=>{
 const off=mod.exports({...deps,env:{...env,SITE_STRIPE_TEST_KEY:"sk_live_fake_123456789"}});assert.equal(off.enabled,false);
 const p=mod.exports(deps);evt.exports({...deps,rate:()=>true});
 const post=async(actor,action,fields)=>p.visitorPost("/member/billing-test/"+action,{actor,fields:{...fields,csrf:"csrf",confirm:"sandbox"}},{},"fixture");
 const aPost=async(action,fields)=>p.adminPost("/admin/payment-test-"+action,new URLSearchParams({...fields,confirm:"sandbox"}),{});
 await post(bob,"create",{kind:"membership",ref:alice,interval:"year"});assert.equal(status,400);assert.equal(calls,0);
 await post(alice,"create",{kind:"membership",ref:alice,interval:"year"});assert.equal(status,200);assert(html.includes("checkout.stripe.com"));
 const sub=db.prepare("SELECT * FROM payment_test_runs WHERE kind='membership'").get();assert.equal(sub.billing_interval,"year");assert.equal(sub.amount_minor,12000);
 await post(bob,"check",{id:sub.id});assert.equal(status,404);
 await post(alice,"check",{id:sub.id});assert.equal(status,200);assert.equal(db.prepare("SELECT invoice_status FROM payment_test_runs WHERE id=?").get(sub.id).invoice_status,"paid");
 await post(alice,"action",{id:sub.id,operation:"cancel"});assert.equal(status,200);assert(cancel);
 await post(alice,"action",{id:sub.id,operation:"resume"});assert.equal(status,200);assert(!cancel);
 failAction=true;await post(alice,"action",{id:sub.id,operation:"cancel"});assert.equal(status,503);failAction=false;
 await post(alice,"action",{id:sub.id,operation:"cancel"});assert.equal(status,409);
 await post(bob,"create",{kind:"cart",ref:order});assert.equal(status,400);
 await post(alice,"create",{kind:"cart",ref:order});assert.equal(status,200);const cart=db.prepare("SELECT * FROM payment_test_runs WHERE kind='cart'").get();
 await post(alice,"check",{id:cart.id});assert.equal(status,200);
 await post(alice,"action",{id:cart.id,operation:"refund"});assert.equal(status,409);
 await aPost("action",{id:cart.id,operation:"refund"});assert.equal(status,200);assert(refunded);
 assert.equal(db.prepare("SELECT refunded_minor FROM payment_test_runs WHERE id=?").get(cart.id).refunded_minor,1000);
 assert.equal(db.prepare("SELECT state FROM cart_orders WHERE id=?").get(order).state,"accepted");
 p.visitorGet("/member/billing-test",{actor:bob},{});assert.equal(status,200);assert(!html.includes(sub.id));assert(!html.includes(cart.id));
 console.log("PASS Website commerce sandbox: annual plan, verified account scope, checkout and invoice proof, cancel/resume/refund, uncertainty block, no live charge or order change");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close());
