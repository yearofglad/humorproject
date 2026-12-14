"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { REPORT_REASONS } from "@/lib/report-reasons";
import { reportCaption } from "@/app/reports/actions";

function ReportDialog({ captionId, content, signedIn, close }: { captionId: string; content: string; signedIn: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(reportCaption, {});
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className="report-dialog" ref={dialog} onCancel={close} aria-labelledby={`report-title-${captionId}`}>
    <h2 id={`report-title-${captionId}`}>Report caption</h2>
    {state.success ? <><p role="status">Report sent.</p><button className="button" onClick={close}>Close</button></>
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
            : <Link className="button" href={`/login?next=${encodeURIComponent("/captions/" + captionId)}`}>Sign in to report</Link>}
        </div>
      </form>}
  </dialog>;
}
export function ReportButton({ captionId, content, signedIn }: { captionId: string; content: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="report-trigger" onClick={() => setOpen(true)}>Report</button>
    {open && <ReportDialog captionId={captionId} content={content} signedIn={signedIn} close={() => setOpen(false)} />}
  </>;
}
