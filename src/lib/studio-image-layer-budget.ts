// Pure, bounded helper: retain only layer media still reachable from the editor or undo history.
type Layer={id:string};
export function retainedImageLayerIds(active:Layer[],undo:Layer[][],redo:Layer[][]){
 return new Set([active,...undo,...redo].flatMap(list=>list.map(layer=>layer.id)));
}
export function imageDecodeBudget(sourcePixels:number,retainedPixels:number,newPixels:number){
 if(![sourcePixels,retainedPixels,newPixels].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
 return newPixels<=16000000&&sourcePixels+retainedPixels+newPixels<=80000000;
}
