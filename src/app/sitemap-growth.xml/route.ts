import {growthSitemapXml} from "@/lib/growth-discovery";
export const dynamic="force-static";
export function GET(){return new Response(growthSitemapXml(),{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=3600"}});}
