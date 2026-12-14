"use client";
import Image from "next/image";
import { useState } from "react";
import { TOPICS, type Topic } from "@/lib/generation";
import { demoPublish, type DemoState, type DemoDraft } from "@/lib/demo";
export async function samplePhoto(file: File) {
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>2*1024*1024)throw new Error("Choose a JPEG, PNG, or WebP up to 2 MB.");
  return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Photo could not be read."));reader.readAsDataURL(file);});
}
const src=(photo:string)=>photo.startsWith("data:")?photo:`/photos/${photo}.webp`;
export function DemoStudio({state,userId,commit,challenge,openDraft,openCaption,draftId}:{state:DemoState;userId:string;commit:(s:DemoState)=>void;challenge:boolean;openDraft:(id?:string)=>void;openCaption:(id:string,published?:boolean)=>void;draftId?:string}) {
  const [photo,setPhoto]=useState(challenge?"pizza":"dorm");const [topic,setTopic]=useState<Topic>(challenge?"city":"dorm");const [context,setContext]=useState("");const [error,setError]=useState("");const [saved,setSaved]=useState(false);const [simulateFailure,setSimulateFailure]=useState(false);
  const draft=state.drafts.find(d=>d.id===draftId&&d.userId===userId);
  const [text,setText]=useState(draft?.text||"");
  const drafts=state.drafts.filter(d=>d.userId===userId);
  const [now]=useState(()=>Date.now());
  const quota=state.drafts.filter(d=>d.userId===userId&&d.createdAt&&d.createdAt>now-86400000).length>=5;
  const blocked=challenge&&(state.closed||state.captions.some(c=>c.userId===userId&&c.challenge&&c.week!=="previous"));
  return <div className="narrow demo-profile"><header className="page-heading"><h2>{draft?"Review your caption":"Create a caption"}</h2></header>
    <ol className="flow-steps"><li>1 · Choose a photo</li><li>2 · Generate</li><li>3 · Review & edit</li><li>4 · Publish</li></ol>
    <p className="field-help">Sample generation uses prepared text. Your photo stays in this browser.</p>
    {quota&&!draft&&<p className="notice">You’ve used five sample generations in 24 hours. Edit a saved draft, or reset the demo.</p>}{error&&<p className="form-error" role="alert">{error}</p>}
    {draft?<>
      <Image className="upload-preview" src={src(draft.photo)} alt="Draft photo" width={800} height={500} unoptimized />
      {draft.publishedId?<button className="button" onClick={()=>openCaption(draft.publishedId!)}>View published caption →</button>:<form className="profile-form draft-editor" onSubmit={event=>{event.preventDefault();const next={...draft,text};const result=demoPublish(state,userId,next);if(result.error)setError(result.error);else {commit(result.state);openCaption(result.id!,true);} }}>
        <div className="draft-label-row"><label htmlFor="sample-draft-caption">Your caption</label><span className="private-badge">Private draft</span></div>
        <textarea id="sample-draft-caption" value={text} onChange={e=>{setText(e.target.value);setSaved(false);}} required maxLength={240} rows={5}/>
        <div className="caption-help"><span>{saved?"Draft saved.":text!==draft.saved?"Unsaved changes — save your draft or publish.":"Edit the wording before sharing."}</span><span>{text.length}/240</span></div>
        <div className="draft-actions"><button className="button">{draft.challenge?"Publish entry":"Publish caption"}</button><button type="button" className="button outline" disabled={text===draft.saved} onClick={()=>{commit({...state,drafts:state.drafts.map(d=>d.id===draft.id?{...d,text,saved:text}:d)});setSaved(true);}}>Save draft</button></div>
        <p className="field-help">Saving keeps this sample draft private. Publishing adds it to the sample gallery.</p>
      </form>}
      <button className="inline-link" onClick={()=>openDraft()}>← Your drafts & studio</button>
    </>:<form className="profile-form" onSubmit={event=>{event.preventDefault();setError("");if(quota){setError("You’ve used five sample generations in 24 hours. Edit a saved draft, or reset the demo.");return;}if(simulateFailure){setSimulateFailure(false);setError("Generation failed. Your photo and situation are still here. Try again.");return;}if(blocked){setError(state.closed?"That challenge has closed.":"You already entered this week.");return;}
      const text=challenge?"This slice has a more stable support system than my finals schedule.":topic==="dorm"?"The laundry chair has officially declared a major.":topic==="campus"?"Found a quiet floor. My deadlines followed me upstairs.":"Touched grass. Still thinking about the discussion post.";
      const item:DemoDraft={id:crypto.randomUUID(),createdAt:Date.now(),userId,text,saved:text,photo,topic,context,challenge};commit({...state,drafts:[item,...state.drafts]});openDraft(item.id);
    }}>
      {challenge?<p className="notice">Weekly shared photo · {state.closed?"Challenge closed":"One entry per member"}</p>:<label>Your photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const f=e.target.files?.[0];if(f)try{setPhoto(await samplePhoto(f));setError("");}catch(error){setError((error as Error).message);}}}/></label>}
      <Image className="upload-preview" src={src(photo)} alt="Selected sample photo" width={800} height={500} unoptimized />{photo.startsWith("data:")&&<button type="button" className="inline-link" onClick={()=>setPhoto("dorm")}>Remove photo</button>}
      {!challenge&&<label>Or use a sample photo<select value={photo.startsWith("data:")?"uploaded":photo} onChange={e=>setPhoto(e.target.value)}>{photo.startsWith("data:")&&<option value="uploaded">Uploaded photo</option>}{["dorm","butler","pizza","subway","central-park"].map(p=><option key={p} value={p}>{p}</option>)}</select></label>}
      <label>Topic<select value={topic} onChange={e=>setTopic(e.target.value as Topic)}>{Object.entries(TOPICS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label><span>What’s happening? <span className="optional">Optional</span></span><textarea value={context} onChange={e=>setContext(e.target.value)} maxLength={300} rows={3}/></label>
      <label className="checkbox-label"><input type="checkbox" checked={simulateFailure} onChange={e=>setSimulateFailure(e.target.checked)}/>Test a generation error</label><button className="button" disabled={blocked||quota}>Generate a sample draft</button><p className="field-help">5 sample drafts per 24 hours. Editing and publishing use no extra generations.</p>
    </form>}
    <section className="history"><h2>Your drafts & recent activity</h2>{!drafts.length&&<p className="muted">No generations yet.</p>}{drafts.map(d=><article className="history-item" key={d.id}><strong>{TOPICS[d.topic]} · {d.publishedId?"Published":"Private draft"}</strong><button className="inline-link" onClick={()=>d.publishedId?openCaption(d.publishedId):openDraft(d.id)}>{d.publishedId?"View caption →":"Review draft →"}</button><details><summary>Saved AI prompts & model</summary><p>Model: sample output · no provider call</p><p>Describe the visible photo, then write one caption under 240 characters.</p><p>Situation: {d.context||"None"}</p></details></article>)}</section>
  </div>;
}
