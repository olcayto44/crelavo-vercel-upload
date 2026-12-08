import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
const row=z.object({author_name:z.string().min(2).max(60),rating:z.number().int().min(1).max(5),review_text:z.string().max(1000),category:z.string(),created_at:z.string()});
export async function getPublicCustomerReviews(){
 try{const r=await supabaseAdmin().from("studio_customer_reviews").select("author_name,rating,review_text,category,created_at",{count:"exact"}).eq("status","published").order("created_at",{ascending:false}).limit(1000);
 const data=z.array(row).parse(r.data);if(r.error||r.count!==data.length)return [];
 return data;
 }catch{return []}
}
export type PublicCustomerReview=z.infer<typeof row>;
export function customerReviewSchema(rows:PublicCustomerReview[]){
 if(!rows.length)return {};
 const comments=rows.filter(r=>r.review_text.trim());
 return {aggregateRating:{"@type":"AggregateRating",ratingValue:Number((rows.reduce((sum,r)=>sum+r.rating,0)/rows.length).toFixed(2)),ratingCount:rows.length,bestRating:5,worstRating:1,...(comments.length?{reviewCount:comments.length}:{})},...(comments.length?{review:comments.map(r=>({"@type":"Review",author:{"@type":"Person",name:r.author_name},reviewRating:{"@type":"Rating",ratingValue:r.rating,bestRating:5,worstRating:1},reviewBody:r.review_text,datePublished:r.created_at.slice(0,10)}))}:{})};
}
export function safeJsonLd(value:unknown){return JSON.stringify(value).replace(/</g,"\\u003c")}
