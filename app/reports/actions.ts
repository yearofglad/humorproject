"use server";
import { requireUser } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { REPORT_REASONS } from "@/lib/report-reasons";

export type ReportState = { error?: string; success?: boolean };
export async function reportCaption(_previous: ReportState, form: FormData): Promise<ReportState> {
  const user = await requireUser();
  const caption = String(form.get("caption") || "");
  const reason = String(form.get("reason") || "");
  const details = String(form.get("details") || "").trim();
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(caption) ||
      !Object.hasOwn(REPORT_REASONS, reason) || details.length > 1000 || (reason === "other" && !details)) {
    return { error: "Choose a reason. Add details if you select Something else." };
  }
  const { error } = await createAdminClient().rpc("submit_caption_report", {
    p_actor: user.id, p_caption: caption, p_reason: reason, p_details: details,
  });
  if (error) return { error: error.message.includes("REPORT_LIMIT")
    ? "You’ve reached 10 reports in 24 hours. Try again later."
    : error.message.includes("CAPTION_UNAVAILABLE") ? "This caption is no longer available."
    : "Your report wasn’t sent. Please try again." };
  return { success: true };
}
