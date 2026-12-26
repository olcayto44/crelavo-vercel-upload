import "server-only";
import sharp from "sharp";
// Accept only server-rendered, authorized presentation pages. No public endpoint.
export async function assembleSpacePresentationPdf(pages:Buffer[]){
 if(!pages.length||pages.length>24)throw new Error("Invalid presentation page count");
 const objects:Buffer[]=[];
 const ascii=(s:string)=>Buffer.from(s,"ascii");
 const stream=(dictionary:string,bytes:Buffer)=>Buffer.concat([ascii("<< "+dictionary+" /Length "+bytes.length+" >>\nstream\n"),bytes,ascii("\nendstream")]);
 objects.push(ascii("<< /Type /Catalog /Pages 2 0 R >>"),Buffer.alloc(0));
 const kids:string[]=[];
 for(const page of pages){
  if(!page.length||page.length>15000000)throw new Error("Invalid presentation page");
  const image=await sharp(page,{limitInputPixels:16000000}).rotate().resize(1754,1240,{fit:"contain",background:"#ffffff"}).flatten({background:"#ffffff"}).toColourspace("srgb").jpeg({quality:90}).toBuffer();
  const n=objects.length+1;
  kids.push(n+" 0 R");
  objects.push(ascii("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 "+(n+1)+" 0 R >> >> /Contents "+(n+2)+" 0 R >>"));
  objects.push(stream("/Type /XObject /Subtype /Image /Width 1754 /Height 1240 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",image));
  objects.push(stream("",ascii("q 842 0 0 595 0 0 cm /Im0 Do Q")));
 }
 objects[1]=ascii("<< /Type /Pages /Count "+kids.length+" /Kids ["+kids.join(" ")+"] >>");
 const chunks=[ascii("%PDF-1.4\n")],offsets=[0];let offset=chunks[0].length;
 objects.forEach((obj,i)=>{offsets.push(offset);const part=Buffer.concat([ascii((i+1)+" 0 obj\n"),obj,ascii("\nendobj\n")]);chunks.push(part);offset+=part.length;});
 chunks.push(ascii("xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(v=>String(v).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+offset+"\n%%EOF\n"));
 return Buffer.concat(chunks);
}
