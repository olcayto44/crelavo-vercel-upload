import {businessWhopPlanById,isBusinessWhopProduct} from "./business-whop-plans.ts";
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:{};
const str=(x:unknown)=>typeof x==="string"?x.trim().slice(0,160):"";
export function classifyBusinessEvent(data:unknown){
 const d=obj(data),nodes=[d,obj(d.payment),obj(d.membership),obj(obj(d.payment).membership),obj(d.member)];
 const planIds=[...new Set(nodes.flatMap(n=>[str(n.plan_id),str(obj(n.plan).id),str(obj(n.plan).uid),str(n.variant_id),str(obj(n.variant).id),str(obj(n.variant).uid)]).filter(Boolean))];
 const productIds=[...new Set(nodes.flatMap(n=>[str(n.product_id),str(obj(n.product).id)]).filter(Boolean))];
 const keys=planIds.map(businessWhopPlanById).filter(Boolean);
 return {isBusiness:keys.length>0||productIds.some(isBusinessWhopProduct),planIds,productIds,keys};
}
// Fixed 30-day monthly allowance periods within 30/365-day paid terms.
// Annual term has twelve allowances, the last includes the remaining five days.
// No entitlement is issued by this helper.
export function businessAllowanceWindow(start:string,end:string,now:string,billing:"monthly"|"annual"){
 const a=Date.parse(start),b=Date.parse(end),n=Date.parse(now),day=86400000;
 if(![a,b,n].every(Number.isFinite)||b<=a||n<a||n>=b)return null;
 if(b-a!==(billing==="annual"?365:30)*day)return null;
 const index=billing==="annual"?Math.min(11,Math.floor((n-a)/(30*day))):0;
 return {index,start:new Date(a+index*30*day).toISOString(),end:new Date(index===11||billing==="monthly"?b:Math.min(b,a+(index+1)*30*day)).toISOString()};
}
