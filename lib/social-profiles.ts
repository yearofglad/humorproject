import "server-only";
import { memberProgressMany } from "@/lib/member-progress";
import { createAdminClient } from "@/lib/supabase/admin";

type SocialProfile = { name: string; avatar?: string; color?: string; tier?: string; bio: string };
export async function socialProfiles(ids: string[]) {
  if (!ids.length) return new Map<string, SocialProfile>();
  const db = createAdminClient();
  const [profiles, ranks] = await Promise.all([
    db.from("profiles").select("id,first_name,last_name,avatar_path,bio").in("id", [...new Set(ids)]),
    memberProgressMany(ids),
  ]);
  if (profiles.error) throw new Error("Profiles unavailable");
  const paths = profiles.data.flatMap(profile => profile.avatar_path?.startsWith(profile.id + "/") ? [profile.avatar_path] : []);
  const photos = paths.length ? await db.storage.from("avatars").createSignedUrls([...new Set(paths)], 300) : null;
  const avatars = new Map(photos?.data?.map(photo => [photo.path, photo.signedUrl]));
  return new Map<string, SocialProfile>(profiles.data.map(profile => {
    const rank = ranks.get(profile.id);
    return [profile.id, {
      name: [profile.first_name, profile.last_name].map(name => name?.trim()).filter(Boolean).join(" ") || "Member",
      bio: profile.bio, avatar: avatars.get(profile.avatar_path) ?? undefined, color: rank?.tier.color, tier: rank?.tier.name,
    }] as const;
  }));
}
