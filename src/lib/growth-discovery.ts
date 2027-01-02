import {hubLocales,hubPath,hubCopy,hubOrigin} from "./comparison-hub";
import {businessLanguageLinks,businessCopy,businessLocales} from "./business-locales";
import {stagingLanguages,stagingCopy,stagingLocales} from "./staging-public";
import {expansionCopy,expansionLocales} from "./category-expansion-copy";
import {getSector,sectorLanguages,sectorLocales,slugs} from "./space-sector-locales";
import {comparisonGroups} from "./comparison-workflows";
import {comparisonAlternates,comparisonLocales,getLocalComparison,publishedComparisonSlugs} from "./localized-category-comparisons";
import {getAlternativePage} from "./all-alternative-pages";

const origin="https://www.crelavo.com";
export const growthSitemapPath="/sitemap-growth.xml";
export const growthLlmsPath="/llms-growth.txt";
const targetGroups=["agency","creator","ad-video","product-image","space-visual","space-plan","space-staging"] as const;
const relevantSlugs=new Set<string>(targetGroups.flatMap(g=>Array.from<string>(comparisonGroups[g]).map(id=>id+"-alternative")));
type Entry={url:string;locale:string;title:string;group:"Business"|"Space Design"|"Space sector guides"|"Competitor comparisons";alternates:Record<string,string>};
function absolute(value:string){const url=new URL(value,origin);if(url.origin!==origin||url.search||url.hash||/^\/(admin|api|dashboard|auth)(\/|$)/.test(url.pathname))throw Error("Invalid growth discovery path");return url.href;}
function languages(paths:Record<string,string>){return Object.fromEntries(Object.entries(paths).map(([tag,path])=>[tag,absolute(path)]));}
function addCluster(out:Entry[],paths:Record<string,string>,group:Entry["group"],title:(tag:string)=>string){
 const alternates=languages(paths);
 for(const [locale,url] of Object.entries(alternates)){if(locale==="x-default")continue;out.push({url,locale,title:title(locale),group,alternates});}
}
function businessTitle(tag:string){const locale=tag.split("-")[0];const l=businessLocales.find(x=>x===locale);if(l)return businessCopy[l].title;const x=expansionLocales.find(x=>x===locale);if(x)return expansionCopy[x].business;throw Error("Missing business locale");}
function spaceTitle(tag:string){const locale=tag.split("-")[0];const l=stagingLocales.find(x=>x===locale);if(l)return stagingCopy[l][0];const x=expansionLocales.find(x=>x===locale);if(x)return expansionCopy[x].space;throw Error("Missing space locale");}
export function growthDiscoveryEntries(){
 const out:Entry[]=[];
 addCluster(out,businessLanguageLinks,"Business",businessTitle);
 addCluster(out,stagingLanguages,"Space Design",spaceTitle);
 for(const slug of slugs)addCluster(out,sectorLanguages(slug),"Space sector guides",tag=>{
  const locale=sectorLocales.find(l=>l===tag.split("-")[0]),s=locale&&getSector(locale,slug);if(!s)throw Error("Missing sector copy");return s.title;
 });
 for(const slug of [...new Set(publishedComparisonSlugs())].filter(s=>relevantSlugs.has(s))){
  const paths=comparisonAlternates(slug);if(!paths)continue;
  addCluster(out,paths,"Competitor comparisons",tag=>{
   if(tag==="en"){const p=getAlternativePage(slug);if(!p)throw Error("Missing comparison");return p.title;}
   const l=comparisonLocales.find(x=>x===tag),p=l&&getLocalComparison(l,slug);
   if(!p||!p.approved)throw Error("Missing approved comparison");return p.name+" — "+p.focus;
  });
 }
 if(new Set(out.map(x=>x.url)).size!==out.length)throw Error("Duplicate growth discovery URL");
 return out;
}
const escapeXml=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]!));
export function growthSitemapXml(entries=growthDiscoveryEntries()){
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+entries.map(e=>'<url><loc>'+escapeXml(e.url)+'</loc>'+Object.entries(e.alternates).map(([tag,url])=>'<xhtml:link rel="alternate" hreflang="'+escapeXml(tag)+'" href="'+escapeXml(url)+'" />').join("")+'</url>').join("\n")+'\n</urlset>\n';
}
export function growthLlmsText(entries=growthDiscoveryEntries()){
 const lines=["# Crelavo — Business, product imagery and AI Space Design","","> Localized public reference pages and reviewed competitor comparisons.","","These are discovery links, not proof of Google indexing, AI citation, commercial availability or measured performance. Creative services, self-serve tools and architectural visual planning are distinct. Confirm delivery and commercial rights before ordering; space concepts are not measured construction or safety plans."];
 lines.push("","## Localized comparison directories");
 for(const locale of hubLocales)lines.push("- ["+locale+": "+hubCopy[locale][0]+"]("+hubOrigin+hubPath(locale)+")");
 for(const group of ["Business","Space Design","Space sector guides","Competitor comparisons"] as const){
  lines.push("","## "+group);
  for(const e of entries.filter(e=>e.group===group))lines.push("- ["+e.locale+": "+e.title.replace(/[\[\]\r\n]/g," ")+"]("+e.url+")");
 }
 return lines.join("\n")+"\n";
}
