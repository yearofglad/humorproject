"use client";

import { useState } from "react";
import { reportCaption } from "@/app/reports/actions";
import { ReportDialog } from "./report-dialog";

export function ReportButton({ captionId, content, signedIn }: { captionId: string; content: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="report-trigger" onClick={() => setOpen(true)}>Report</button>
    {open && <ReportDialog submit={reportCaption} captionId={captionId} content={content} signedIn={signedIn} close={() => setOpen(false)} />}
  </>;
}
