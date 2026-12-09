// Provider evidence only: accept consistent IDs from the documented nested and legacy flat shapes.
type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==="object"&&!Array.isArray(v)?v as Obj:{};
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
function consistent(values:unknown[],pattern:RegExp){const a=values.filter(v=>v!==null&&v!==undefined&&v!=="");if(!a.length||a.some(v=>typeof v!=="string"||!pattern.test(v)))return "";return new Set(a).size===1?String(a[0]):"";}
const memberPattern=/^mber_[A-Za-z0-9_-]{3,156}$/;
const companyPattern=/^biz_[A-Za-z0-9_-]{3,156}$/;
const userPattern=/^user_[A-Za-z0-9_-]{3,156}$/;
export function memberLookupScope(payment:unknown){
 const p=obj(payment),memberId=consistent([p.member_id,obj(p.member).id],memberPattern),companyId=consistent([p.account_id,p.company_id,obj(p.company).id],companyPattern);
 const userValues=[p.user_id,obj(p.user).id],userId=consistent(userValues,userPattern);
 if(!memberId||!companyId||(!userId&&userValues.some(v=>v!==null&&v!==undefined&&v!=="")))return null;
 return {memberId,companyId,userId};
}
export function memberEmailForPayment(scope:NonNullable<ReturnType<typeof memberLookupScope>>,member:unknown){
 const m=obj(member);
 if(m.id!==scope.memberId||consistent([m.account_id,m.company_id,obj(m.company).id],companyPattern)!==scope.companyId)return "";
 const userValues=[m.user_id,obj(m.user).id],userId=consistent(userValues,userPattern);
 if((scope.userId&&userId!==scope.userId)||(!userId&&userValues.some(v=>v!==null&&v!==undefined&&v!=="")))return "";
 const emails=[str(m.email),str(obj(m.user).email)].filter(Boolean).map(v=>v.toLowerCase());
 return new Set(emails).size===1&&emails[0].length<=320&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emails[0])?emails[0]:"";
}
