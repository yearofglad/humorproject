import "server-only";
import { createAuthClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export type FeedCaption = { id: string; content: string; edited_by_creator?: boolean; generation_id: string | null; editorial_generation_id: string | null; topic: string | null; created_at: string; images: { url: string; description: string; storage_path: string | null } };
export const CAPTION_FIELDS = "id, content, edited_by_creator, generation_id, editorial_generation_id, topic, created_at, images!inner(url, description, storage_path)";

// The service-only view returns aggregate counts, never voters or private prompts.
// Read captions themselves with the visitor's client so publication RLS still applies.
export async function captionLikes(ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const { data, error } = await createAdminClient().from("caption_rankings")
    .select("id, funny_count").in("id", ids);
  if (error) throw new Error("Caption counts unavailable");
  return new Map<string, number>(data.map(row => [row.id, Number(row.funny_count)]));
}
export async function imageUrls(images: FeedCaption["images"][]) {
  const urls = new Map<string, string | null>();
  const paths = [...new Set(images.flatMap(image => image.storage_path ? [image.storage_path] : []))];
  for (const image of images) if (!image.storage_path) urls.set(image.url, image.url);
  if (paths.length) {
    const supabase = await createAuthClient();
    const { data } = await supabase.storage.from("caption-images").createSignedUrls(paths, 3600);
    for (const path of paths) urls.set(path, null);
    for (const photo of data ?? []) if (photo.path && photo.signedUrl) urls.set(photo.path, photo.signedUrl);
  }
  return urls;
}
export async function imageUrl(image: FeedCaption["images"]) {
  return (await imageUrls([image])).get(image.storage_path || image.url) ?? null;
}
export function canOptimizeImage(url: string) {
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    const storageHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : "";
    return parsed.protocol === "https:" && (
      (parsed.hostname === "picsum.photos" && parsed.pathname.startsWith("/id/")) ||
      (parsed.hostname === storageHost && parsed.pathname.startsWith("/storage/v1/object/sign/caption-images/"))
    );
  } catch { return false; }
}
