"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { REPORT_REASONS } from "@/lib/report-reasons";

export type ReportState = { error?: string; success?: boolean };
export function ReportDialog({ captionId, content, signedIn, close, submit, signIn, successMessage = "Report sent." }: { captionId: string; content: string; signedIn: boolean; close: () => void; submit: (previous: ReportState, form: FormData) => Promise<ReportState>; successMessage?: string; signIn?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(submit, {});
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className="report-dialog" ref={dialog} onCancel={close} aria-labelledby={`report-title-${captionId}`}>
    <h2 id={`report-title-${captionId}`}>Report caption</h2>
    {state.success ? <><p role="status">{successMessage}</p><button className="button" onClick={close}>Close</button></>
      : <form action={action}>
        <p className="report-quote">{content}</p>
        <input type="hidden" name="caption" value={captionId} />
        <label>Why are you reporting this caption?
          <select name="reason" required value={reason} onChange={event => setReason(event.target.value)}>
            <option value="" disabled>Choose a reason</option>
            {Object.entries(REPORT_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Details{reason !== "other" ? " (optional)" : ""}
          <textarea name="details" rows={3} maxLength={1000} required={reason === "other"} />
        </label>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <div className="report-dialog-actions">
          <button type="button" className="button outline" disabled={pending} onClick={close}>Cancel</button>
          {signedIn ? <button className="button" disabled={pending}>{pending ? "Sending…" : "Send report"}</button>
            : signIn ? <button type="button" className="button" onClick={signIn}>Sign in to report</button> : <Link className="button" href={`/login?next=${encodeURIComponent("/captions/" + captionId)}`}>Sign in to report</Link>}
        </div>
      </form>}
  </dialog>;
}
