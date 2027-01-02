// Read-only REST gate, checked before worker provider dispatch or database writes.
export async function assertWorkerDataApi(read){
 let response;
 try{response=await read()}catch{throw Error("WORKER_DATABASE_UNREACHABLE")}
 const status=response?.status;
 if(Number.isInteger(status)&&status>=200&&status<300&&!response?.error)return;
 if(status===402)throw Error("WORKER_DATABASE_BILLING_OR_QUOTA");
 if(status===401||status===403)throw Error("WORKER_DATABASE_AUTHORIZATION");
 if(status===429)throw Error("WORKER_DATABASE_RATE_LIMITED");
 if(status===0||Number.isInteger(status)&&status>=500)throw Error("WORKER_DATABASE_UNREACHABLE");
 throw Error("WORKER_DATABASE_UNCONFIRMED");
}
