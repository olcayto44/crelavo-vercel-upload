import { unstable_noStore as noStore } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase";
import { BLOG_CONFIG_KEY, readBlogPosts, publishedBlogPosts, blogStorageError } from "@/lib/blog-posts";
export async function getPublishedBlogPosts() {
  noStore();
  try {
  const { data, error, status } = await supabaseAdmin().from("platform_configs").select("value").eq("key", BLOG_CONFIG_KEY).maybeSingle();
  // Only during the current quota incident. Never replace a healthy empty collection or a permission error.
  if (status===402 && Date.now()<Date.parse("2027-01-18T00:00:00Z")) {
    const snapshot=await import("./blog-published-dec23.json");
    return publishedBlogPosts(readBlogPosts(snapshot.default));
  }
  if (error) throw error;
  return publishedBlogPosts(readBlogPosts(data?.value));
  } catch (error) {
    // A storage outage must not crash existing blog guides or the entire sitemap.
    console.error("blog_public_read_failed", blogStorageError(error).code);
    return [];
  }
}
