import {b2bMarkets,b2bSectors} from "./b2b-research";
export function researchDay(now=new Date()){return new Date(now.getTime()+3*3600000).toISOString().slice(0,10);}
export function dailySelection(day:string){
 const offset=Math.floor((Date.parse(day+"T00:00:00Z")-Date.parse("2026-12-14T00:00:00Z"))/86400000);
 if(!Number.isFinite(offset))throw Error("Invalid day");
 const cycle=((offset%48)+48)%48;
 return {market:b2bMarkets[cycle%8],sector:b2bSectors[(Math.floor(cycle/8)+cycle%8)%6],limit:1000 as const};
}
