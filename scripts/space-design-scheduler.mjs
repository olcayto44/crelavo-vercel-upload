const e=process.env;
if(e.SPACE_DESIGN_SCHEDULER_ENABLED!=="true"){console.log("SPACE_SCHEDULER_DISABLED");process.exit(0);}
const origin=new URL(e.SPACE_DESIGN_WORKER_ORIGIN||"");
if(origin.protocol!=="https:"||origin.username||origin.password||origin.port||origin.pathname!=="/"||origin.search||origin.hash||!["www.crelavo.com","crelavo.com"].includes(origin.hostname))throw Error("WORKER_ORIGIN");
const secret=e.SPACE_DESIGN_SCHEDULER_SECRET;
if(!secret||secret.length<43)throw Error("WORKER_SECRET");
for(const lane of ["local","animation"]){
 const url=new URL("/api/studio/space-design/worker",origin);url.searchParams.set("lane",lane);
 const r=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+secret},redirect:"error",signal:AbortSignal.timeout(310000)});
 if(!r.ok)throw Error("WORKER_"+lane.toUpperCase()+"_"+r.status);
 console.log("SPACE_LANE_OK",lane);
}
