"use client";
import { publishRankUpdate } from "@/lib/rank-events";
import Link from "next/link";
import {useState,useTransition} from "react";
import {pickCaption} from "./actions";
export function MatchupPicker({captions,signedIn,initialWinner,initialCounts}:{captions:{id:string;content:string}[];signedIn:boolean;initialWinner?:string;initialCounts?:number[]}){
  const [winner,setWinner]=useState(initialWinner);
  const [counts,setCounts]=useState(initialCounts);
  const [error,setError]=useState<string>();
  const [pending,startTransition]=useTransition();
  function choose(id: string) {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await pickCaption(captions[0].id, captions[1].id, id);
        if (result.error) {
          setError(result.error);
        } else {
          setWinner(result.winner);
          setCounts(result.counts);
          publishRankUpdate(result.rank);
        }
      } catch {
        setError("Couldn’t save your pick. Refresh and try again.");
      }
    });
  }
  return <><div className="matchup-options">{captions.map((caption,index)=><section className={`matchup-option${winner===caption.id?" picked":""}`} key={caption.id} aria-label={`Caption ${index===0?"A":"B"}`}>
    <span className="eyebrow">Caption {index===0?"A":"B"}</span><p>{caption.content}</p>
    {signedIn ? <button className={`button${winner===caption.id?"":" outline"}`} disabled={pending} aria-pressed={winner===caption.id} onClick={()=>choose(caption.id)}>{winner===caption.id?"Your pick":"Pick this caption"}</button> : <Link className="button outline" href="/login?next=%2Fmatchups">Sign in to pick</Link>}
    {winner&&<div className="matchup-result"><span>{counts ? `${counts[index]} ${counts[index]===1?"pick":"picks"}`:"Results unavailable"}</span><Link className="inline-link" href={`/captions/${caption.id}`}>View caption →</Link></div>}
  </section>)}</div><p role="status" className="muted matchup-status">{pending?"Saving…":winner&&!error?"Pick saved":""}</p>{error&&<p className="form-error" role="alert">{error}</p>}</>;
}
