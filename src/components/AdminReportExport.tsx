"use client";
type Value=string|number|null|undefined;
const safe=(v:Value)=>typeof v==="string"&&/^[\s]*[=+\-@\t\r]/.test(v)?"'"+v:v??"";
const csv=(v:Value)=>'"'+String(safe(v)).replace(/"/g,'""')+'"';
const xml=(s:string)=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function download(content:string,name:string,type:string){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function ReportExport({name,headers,rows}:{name:string;headers:string[];rows:Value[][]}){
 const all=[headers,...rows],filename="crelavo-"+name+"-"+new Date().toISOString().slice(0,10);
 function excel(){const table=all.map(r=>"<Row>"+r.map(v=>typeof v==="number"&&Number.isFinite(v)?'<Cell><Data ss:Type="Number">'+v+'</Data></Cell>':'<Cell><Data ss:Type="String">'+xml(String(v??""))+'</Data></Cell>').join("")+"</Row>").join("");
 download('<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Crelavo"><Table>'+table+'</Table></Worksheet></Workbook>',filename+".xml","application/vnd.ms-excel;charset=utf-8")}
 return <div className="button-nav" style={{marginBlock:8,flexWrap:"wrap"}}><button className="btn secondary" type="button" disabled={!rows.length} onClick={()=>download("\uFEFF"+all.map(r=>r.map(csv).join(";")).join("\r\n"),filename+".csv","text/csv;charset=utf-8")}>CSV indir</button><button className="btn secondary" type="button" disabled={!rows.length} onClick={excel}>Excel indir (.xml)</button></div>
}
