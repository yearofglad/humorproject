import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
export async function socialProfiles(ids: string[]) {
  const db = createAdminClient();
  if (!ids.length) return new Map<string, { name: string; avatar?: string }>();
  const { data, error } = await db.from("profiles").select("id, first_name, last_name, avatar_path").in("id", [...new Set(ids)]);
  if (error) throw new Error("Profiles unavailable");
  return new Map(await Promise.all(data.map(async profile => {
    const name = [profile.first_name, profile.last_name].map(n=>n?.trim()).filter(Boolean).join(" ") || "Member";
    const photo = profile.avatar_path?.startsWith(`${profile.id}/`) ? await db.storage.from("avatars").createSignedUrl(profile.avatar_path, 300) : null;
    return [profile.id, { name, avatar: photo?.data?.signedUrl }] as const;
  })));
}
