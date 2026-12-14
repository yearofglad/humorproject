import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAuthClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_path: string | null;
  bio: string;
};

export const currentUser = cache(async () => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  const supabase = await createAuthClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
});

export const isUserBanned = cache(async (id: string) => {
  const db = createAdminClient();
  const { data, error } = await db.from("profiles").select("is_banned").eq("id", id).single();
  if (error) throw new Error("Account status unavailable. Refresh to retry.");
  return data.is_banned === true;
});

export async function requireUser(next = "/members") {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (await isUserBanned(user.id)) redirect("/banned");
  return user;
}

export async function requireProfile(next = "/profile") {
  const user = await requireUser(next);
  const supabase = await createAuthClient();
  const { data, error } = await supabase.from("profiles")
    .select("id, first_name, last_name, avatar_path, bio").eq("id", user.id).single();
  if (error) throw new Error("Your profile could not be loaded. Please try again.");
  return { user, profile: data as Profile };
}

export function isComplete(profile: Profile) {
  return Boolean(profile.first_name?.trim() && profile.last_name?.trim());
}
