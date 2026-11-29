// The fal Queue API result/status path uses owner/app, not the inference subpath.
// Construct the URL from the server-configured model and a validated request UUID.
export function falQueuePaths(model:string,id:string){
 if(!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(model)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))throw Error("invalid_fal_job");
 const [owner,app]=model.split("/");
 const result="https://queue.fal.run/"+owner+"/"+app+"/requests/"+id;
 return {statusUrl:result+"/status",responseUrl:result};
}
export function decodeFalTask(task:string,configuredModel:string){
 if(!task.startsWith("fal:")||task.length>4096)throw Error("invalid_fal_job");
 const data=JSON.parse(decodeURIComponent(task.slice(4)));
 if(!data||typeof data.id!=="string"||data.model!==configuredModel)throw Error("invalid_fal_job");
 return falQueuePaths(configuredModel,data.id);
}
