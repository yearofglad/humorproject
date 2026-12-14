"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { DEMO_USERS, demoLikes, demoRank, demoRate, demoStandings, demoTwins, initialDemo, showcaseDemo, demoReport, demoTopic, demoPairs, demoPick, demoGoals, type DemoCaption, type DemoState } from "@/lib/demo";
import { MineralBadge } from "@/app/components/mineral-badge";
import { RankShower } from "@/app/components/rank-celebration";
import { DemoStudio } from "./demo-studio";
import { DemoProfile } from "./demo-profile";
import { TOPICS } from "@/lib/generation";
import { ReportDialog } from "@/app/components/report-dialog";
import { PHOTO_CREDITS } from "@/lib/photo-credits";

type Section = "Gallery" | "Weekly challenge" | "Matchups" | "Taste twins" | "Profile" | "Create" | "Caption";
const sections: Section[] = ["Gallery", "Weekly challenge", "Matchups", "Taste twins"];


export function DemoApp() {
  const [state, setState] = useState<DemoState>(showcaseDemo);
  const [setup, setSetup] = useState<"showcase" | "fresh">("showcase");
  const [reporting, setReporting] = useState<DemoCaption>();
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState("sam");
  const [section, setSection] = useState<Section>("Gallery");
  const [profileId, setProfileId] = useState("sam");
  const [view, setView] = useState("new");
  const [draftId, setDraftId] = useState<string>();
  const [createChallenge, setCreateChallenge] = useState(false);
  const [captionId, setCaptionId] = useState<string>();
  const [topic, setTopic] = useState("all");
  const [page, setPage] = useState(1);
  const [pairIndex, setPairIndex] = useState(0);
  const [week, setWeek] = useState<"current"|"previous">("current");
  const [signedIn, setSignedIn] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authDestination,setAuthDestination]=useState<Section>();
  const [message, setMessage] = useState("");
  const [earned, setEarned] = useState<ReturnType<typeof demoRank> | null>(null);
  const closeCelebration = useCallback(() => setEarned(null), []);
  useEffect(() => {
    // Sample activity lives only in this browser.
    Promise.resolve().then(() => {
      try {
        const stored = localStorage.getItem("humorproject-demo-v3");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (["showcase", "fresh"].includes(parsed.setup) && Array.isArray(parsed.state?.captions) && Array.isArray(parsed.state?.votes) && Array.isArray(parsed.state?.reports) && Array.isArray(parsed.state.drafts) && parsed.state.names && parsed.state.avatars && Array.isArray(parsed.state.banned) && parsed.state.pairPicks && parsed.state.picks && parsed.state.bios) { setState(parsed.state); setSetup(parsed.setup); }
        }
      } catch { /* Start with the sample set if browser storage is unavailable. */ }
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem("humorproject-demo-v3", JSON.stringify({ setup, state })); } catch { /* The demo still works for this visit. */ }
    }
  }, [state, loaded, setup]);

  function loadSetup(next: "showcase" | "fresh") {
    window.history.replaceState(null,"","/demo");setSetup(next); setState(next === "showcase" ? showcaseDemo() : initialDemo());
    setUserId("sam"); setSection("Gallery"); setView("new"); setEarned(null); setDraftId(undefined); setReporting(undefined); setSignedIn(true); setTopic("all"); setPage(1); setWeek("current");
    setMessage(next === "showcase" ? "Sample captions and activity loaded." : "Fresh sample ready.");
  }
  const rank = demoRank(state, userId);
  const activeUser = DEMO_USERS.find(user => user.id === userId)!;
  function update(next: DemoState) {
    const before = demoRank(state, userId);
    const after = demoRank(next, userId);
    setState(next);
    if (after.tier.minimum > before.tier.minimum) setEarned(after);
  }
  function navigate(next: Section) {
    if(next!=="Caption")window.history.replaceState(null,"","/demo");
    setSection(next);
    setMessage("");
  }
  function profile(id: string) {
    setProfileId(id);

    if (id===userId&&!signedIn) {setAuthDestination("Profile");setAuthOpen(true);return;}
    navigate("Profile");
  }
  function person(id: string) {
    const user = DEMO_USERS.find(user => user.id === id)!;
    const member = demoRank(state, id);
    return <button className="demo-person" onClick={() => profile(id)} style={{ color: member.tier.color }}>
      {state.avatars[id]?<Image className="rating-avatar" src={state.avatars[id]} width={30} height={30} unoptimized alt=""/>:<span className="demo-avatar" aria-hidden="true">{(state.names[id]||user.name)[0]}</span>}<strong>{state.names[id]||user.name}</strong>
    </button>;
  }
  function photo(key: string, large = false, open?: () => void) {
    const path = key.startsWith("data:") ? key : `/photos/${key}.webp`;
    const credit = PHOTO_CREDITS[path];
    const image = <Image src={path} alt={key === "pizza" ? "A New York pizza" : key.replace("-", " ")} width={900} height={600} unoptimized={key.startsWith("data:")} className={large ? "challenge-photo" : "card-image"} sizes={large ? "(max-width: 640px) 90vw, 760px" : "(max-width: 640px) 85vw, 420px"} />;
    return <>{open?<button className="demo-photo-button" onClick={open} aria-label="Open photo and caption">{image}</button>:image}
      {credit && <details className="photo-credit"><summary>Photo credit</summary><a href={credit.source} target="_blank" rel="noreferrer">{credit.author}</a> · {credit.license}</details>}</>;
  }
  function voting(caption: DemoCaption) {
    const own = signedIn && caption.userId === userId;
    const vote = state.votes.find(item => item.userId === userId && item.captionId === caption.id)?.value;
    return <div className="demo-voting"><p className="like-count">{demoLikes(state, caption.id)} Funny likes</p>{caption.human ? <span className="vote-status">Human-written example · explore AI captions to vote.</span> : caption.challenge && (state.closed || caption.week === "previous") ? <span className="muted">Voting closed</span> : own ? <span className="private-badge">Your caption</span> : !signedIn ? <button className="rate-link" onClick={()=>setAuthOpen(true)}>Sign in to rate</button> : <div className="vote-buttons">
      <button aria-pressed={vote === 1} onClick={() => update(demoRate(state, userId, caption.id, 1))}>♡ Funny</button>
      <button aria-pressed={vote === -1} onClick={() => update(demoRate(state, userId, caption.id, -1))}>Not for me</button>
    </div>}<button className="report-trigger" onClick={() => setReporting(caption)}>Report</button></div>;
  }
  function card(caption: DemoCaption) {
    return <article className="caption-card" key={caption.id}>
      <div className="card-meta"><Image className="author-icon" src={caption.human?"/design/person.png":"/design/robot.png"} alt="" width={28} height={28}/><p>{caption.human?"Human-written example":`AI caption · sample${caption.edited?" · edited":""} · ${TOPICS[demoTopic(caption)]}`}</p></div>
      {person(caption.userId)}{photo(caption.photo,false,()=>openCaption(caption.id))}<button className="caption-text demo-caption-link" onClick={()=>openCaption(caption.id)}>{caption.text}</button>{voting(caption)}
      <button className="text-button share-link" onClick={()=>share(caption.id)}>Share</button>{!caption.human&&<button className="prompt-link" onClick={()=>openCaption(caption.id)}>About this AI caption →</button>}
    </article>;
  }
  const standings = demoStandings(state,week);
  const ownPlace = standings.findIndex(caption => caption.userId === userId);
  const viewedCaptions = state.captions.filter(caption => caption.userId === profileId);
  const received = viewedCaptions.reduce((total, caption) => total + demoLikes(state, caption.id), 0);
  const selectedIndex = sections.indexOf(section);
  const selectedCaption = state.captions.find(c=>c.id===captionId);
  const pairs = demoPairs(state); const pair=pairs[pairIndex%Math.max(1,pairs.length)];
  const pairKey=pair?userId+":"+pair.map(c=>c.id).sort().join(":"):"";
  const legacyPair=pair&&pair.map(c=>c.id).sort().join(":")==="c4:c5";
  const winner=legacyPair?state.picks[userId]:state.pairPicks[pairKey];
  const gallery=state.captions.filter(c=>(topic==="all"||demoTopic(c)===topic)&&(view!=="saved"||state.votes.some(v=>v.userId===userId&&v.captionId===c.id&&v.value===1))).slice().sort((a,b)=>view==="top"?demoLikes(state,b.id)-demoLikes(state,a.id):(b.week==="previous"?-999:state.captions.indexOf(b))-(a.week==="previous"?-999:state.captions.indexOf(a)));
  function openCaption(id:string,published=false){setCaptionId(id);navigate("Caption");window.history.replaceState(null,"",`/demo#caption/${id}`);if(published)setMessage("Your caption is published.");}
  function startCreate(challenge=false){setCreateChallenge(challenge);setDraftId(undefined);if(!signedIn){setAuthDestination("Create");setAuthOpen(true);return;}navigate("Create");}
  async function share(id:string){try{await navigator.clipboard.writeText(`${window.location.origin}/demo#caption/${id}`);setMessage("Link copied. Sample links use this browser’s demo data.");}catch{setMessage("Open the caption and copy its address to share.");}}
  function goals(){return <><div className="weekly-goal-heading"><h2>This week</h2><span className="field-help">New challenge every Monday</span></div><ul className="weekly-goals">{demoGoals(state,userId).map(g=><li key={g.label}><button className="demo-goal" onClick={()=>navigate(g.section as Section)}><span>{g.count===g.target?"✓ ":""}{g.label}</span><strong>{g.count}/{g.target} →</strong></button></li>)}</ul>{demoGoals(state,userId).every(g=>g.count===g.target)&&<p className="form-success">Weekly goals complete. Check your challenge rank as votes come in.</p>}</>;}
  useEffect(()=>{const read=()=>{const match=/^#caption\/(.+)$/.exec(window.location.hash);if(match){setCaptionId(decodeURIComponent(match[1]));setSection("Caption");}};Promise.resolve().then(read);window.addEventListener("hashchange",read);return()=>window.removeEventListener("hashchange",read);},[]);
  return <><nav className="site-nav page-shell" aria-label="Demo main navigation"><div className="brand-lockup"><button className="brand demo-nav-button" onClick={()=>navigate("Gallery")}>The Humor Project</button><span className="brand-face"><Image src={signedIn?"/design/profile.png":"/design/person.png"} width={70} height={70} alt=""/></span></div><div className="nav-links"><button className="nav-text demo-nav-button" onClick={()=>navigate("Gallery")}>Browse</button><button className="nav-text demo-nav-button" onClick={()=>startCreate()}>Create</button>{signedIn&&<button className="nav-text demo-nav-button" onClick={()=>profile(userId)}>Profile</button>}<button className="button small outline" onClick={()=>{if(signedIn){setSignedIn(false);navigate("Gallery");}else setAuthOpen(true);}}>{signedIn?"Sign out":"Sign in"}</button></div></nav>
  <main className="page-shell demo-shell">
    <header className="demo-toolbar"><div><h1>Demo</h1><p className="field-help">Sample users, captions, and votes. No AI requests. Changes save in this browser.</p></div>
      <label>Sample setup<select value={setup} onChange={event => loadSetup(event.target.value as "showcase" | "fresh")}><option value="showcase">Populated gallery</option><option value="fresh">Fresh start</option></select></label>
      <label>Test as<select value={userId} onChange={event => { setUserId(event.target.value); setSection("Gallery"); setMessage(""); }}>{DEMO_USERS.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
      <label>Account state<select value={!signedIn?"guest":state.banned.includes(userId)?"banned":"active"} onChange={e=>{setSignedIn(e.target.value!=="guest");if(e.target.value==="guest")navigate("Gallery");setState({...state,banned:e.target.value==="banned"?[...new Set([...state.banned,userId])]:state.banned.filter(id=>id!==userId)});}}><option value="active">Active</option><option value="guest">Signed out</option><option value="banned">Banned</option></select></label>
      <label>Challenge state<select value={state.closed?"closed":"open"} onChange={e=>setState({...state,closed:e.target.value==="closed"})}><option value="open">Open</option><option value="closed">Closed</option></select></label>
      <button className="button small outline" onClick={() => loadSetup(setup)}>Reset demo</button>
    </header>
    {signedIn&&state.banned.includes(userId)?<section className="narrow banned-page"><MineralBadge name="Banned" color="#ff1838"/><h1 style={{color:"#ff1838"}}>Banned</h1><p>Your account is banned. Contact an admin to appeal.</p></section>:<>
    {signedIn&&<div className="demo-account"><div className="member-rank-identity"><MineralBadge name={rank.tier.name} color={rank.tier.color} /><strong style={{color:rank.tier.color}}>{state.names[userId]||activeUser.name} · {rank.tier.name}</strong><span className="muted">{rank.score} points</span></div><button className="inline-link" onClick={() => profile(userId)}>Profile →</button></div>}
    {signedIn&&userId === "sam" && rank.score === 49 && <p className="demo-hint">Rate one new caption to reach Gold and test the badge shower.</p>}
    <nav className="section-switcher demo-switcher" aria-label="Demo sections" style={{"--selected-section":Math.max(0,selectedIndex)} as CSSProperties}>
      {selectedIndex >= 0 && <span className="section-switcher-thumb" aria-hidden="true"/>}
      {sections.map(item => <button key={item} aria-current={section === item ? "page" : undefined} onClick={() => navigate(item)}>{item}</button>)}
    </nav>
    {message && <p role="status" className="form-success">{message}</p>}
    {section === "Gallery" && <>
      {signedIn&&<section className="member-progress">{goals()}</section>}
      <header className="gallery-heading"><h2>Gallery of memes</h2><button className="button create-caption-button" onClick={() => startCreate()} >Create a caption</button></header>
      <nav className="filter-links demo-filters" aria-label="Demo gallery views">{[["new","Newest"],["top","Most liked"],["saved","Saved"]].map(([value,label]) => <button key={value} aria-current={view === value ? "page" : undefined} onClick={() => {setView(value);setPage(1);}}>{label}</button>)}</nav>
      <nav className="filter-links demo-filters" aria-label="Demo topics">{[["all","All"],...Object.entries(TOPICS)].map(([key,label])=><button key={key} aria-current={topic===key?"page":undefined} onClick={()=>{setTopic(key);setPage(1);}}>{label}</button>)}</nav>
      <div className="feed-layout"><div className="feed-main">{view==="saved"&&!signedIn?<button className="button" onClick={()=>setAuthOpen(true)}>Sign in to see your saved captions</button>:<><div className="gallery">{gallery.slice((page-1)*12,page*12).map(card)}</div>{!gallery.length&&<p className="notice">No captions here yet.</p>}<nav className="pagination" aria-label="Demo gallery pages">{page>1&&<button className="inline-link" onClick={()=>setPage(page-1)}>← Previous</button>}{gallery.length>page*12&&<button className="inline-link" onClick={()=>setPage(page+1)}>More captions →</button>}</nav></>}</div>
        <aside className="recent-ratings"><h2>Recent ratings</h2><ul>{state.votes.filter(vote => vote.userId !== userId).slice(-8).reverse().map(vote => <li key={vote.userId+vote.captionId}>{person(vote.userId)}<span className="rating-reaction">{vote.value === 1 ? "Liked this caption" : "Disliked this caption"}</span><button className="demo-caption-link" onClick={()=>openCaption(vote.captionId)}>{state.captions.find(caption => caption.id === vote.captionId)?.text}</button></li>)}</ul></aside>
      </div>
    </>}
    {section === "Weekly challenge" && <>
      <header className="page-heading"><h2>Weekly photo challenge</h2><p className="eyebrow">{week==="current"?"THIS WEEK":"PREVIOUS WEEK"} · {week==="previous"||state.closed?"CHALLENGE CLOSED":"OPEN NOW"}</p></header><nav className="week-switcher"><button className="inline-link" disabled={week==="previous"} onClick={()=>setWeek("previous")}>← Previous week</button>{week==="previous"&&<button className="inline-link" onClick={()=>setWeek("current")}>This week →</button>}</nav>
      <section className="challenge-brief"><div>{photo(week==="previous"?"central-park":"pizza", true)}</div><div className="challenge-invite"><h2>One photo. Your caption.</h2>{week==="previous"||state.closed?<p className="muted">Entries and voting have closed.</p>:!signedIn?<button className="button create-caption-button" onClick={()=>setAuthOpen(true)}>Sign in to enter</button>:ownPlace < 0 ? <button className="button create-caption-button" onClick={() => startCreate(true)}>Create a caption</button> : <button className="inline-link" onClick={()=>openCaption(standings[ownPlace].id)}>View your entry →</button>}</div></section>
      <section className="your-challenge-rank"><strong>{signedIn&&ownPlace >= 0 ? `#${ownPlace + 1}` : "—"}<span> of {standings.length}</span></strong><p>{!signedIn?<button className="inline-link" onClick={()=>setAuthOpen(true)}>Sign in to see your rank →</button>:ownPlace >= 0 ? standings[ownPlace].text : week==="previous"||state.closed?"You didn’t enter this challenge.":"Publish your entry to see your rank."}</p></section>
      {!standings.length&&<p className="notice">No entries for this week.</p>}<h2 className="member-captions-heading">Top 3</h2><div className="challenge-top-three">{standings.slice(0,3).map((caption,index)=><article className="challenge-entry" key={caption.id}><strong className="challenge-place">#{index+1}</strong>{person(caption.userId)}<button className="challenge-caption demo-caption-link" onClick={()=>openCaption(caption.id)}>{caption.text}</button>{voting(caption)}</article>)}</div>
      <h2 className="member-captions-heading demo-more">More entries</h2><div className="challenge-more-entries">{standings.slice(3).map(caption=><article className="challenge-entry" key={caption.id}><strong className="challenge-place">#{standings.indexOf(caption)+1}</strong>{person(caption.userId)}<button className="challenge-caption demo-caption-link" onClick={()=>openCaption(caption.id)}>{caption.text}</button>{voting(caption)}</article>)}</div>
    </>}
    {section === "Matchups" && <>
      <header className="page-heading"><h2>Same photo, different captions</h2><p className="page-description">Pick a caption to reveal the results.</p></header>
      {pair?<><div className="demo-matchup-photo">{photo(pair[0].photo,true)}</div><div className="matchup-options">{pair.map(c=><section className={`matchup-option${winner===c.id?" picked":""}`} key={c.id}><p>{c.text}</p><button className="button" aria-pressed={winner===c.id} onClick={()=>{if(!signedIn){setAuthOpen(true);return;}update(demoPick(state,userId,pair,c.id));}}>{!signedIn?"Sign in to pick":winner===c.id?"Your pick":"Pick this caption"}</button>{winner&&<p className="muted">{Object.values(legacyPair?state.picks:Object.fromEntries(Object.entries(state.pairPicks).filter(([key])=>key.endsWith(":"+pair.map(c=>c.id).sort().join(":"))))).filter(id=>id===c.id).length} picks · <button className="inline-link" onClick={()=>openCaption(c.id)}>View caption →</button></p>}</section>)}</div><button className="button outline" onClick={()=>setPairIndex((pairIndex+1)%pairs.length)}>Next matchup →</button></>:<p className="notice">No matchups yet.</p>}
    </>}
    {section === "Taste twins" && <>
      <header className="page-heading"><h2>Taste twins</h2></header>
      {!signedIn?<button className="button" onClick={()=>setAuthOpen(true)}>Sign in to find your twins</button>:<ul className="taste-list">{demoTwins(state,userId).map(twin=><li key={twin.user.id}>{person(twin.user.id)}<div className="taste-score"><strong>{Math.round(twin.agreed/twin.shared*100)}%</strong><span>{twin.agreed} of {twin.shared} shared ratings</span></div></li>)}</ul>}
      {signedIn&&!demoTwins(state,userId).length&&<p className="notice">Rate more captions to find a match.</p>}
    </>}
    {section === "Caption" && <div className="narrow demo-profile"><button className="inline-link" onClick={()=>navigate("Gallery")}>← Back to the gallery</button>{selectedCaption?<>{card(selectedCaption)}{!selectedCaption.human&&<section className="prompt-panel" id="prompt"><h2>Behind the caption</h2>{selectedCaption.id.startsWith("published-")||selectedCaption.id.startsWith("entry-")?<p>Prompts are private to the creator.</p>:null}{(!(selectedCaption.id.startsWith("published-")||selectedCaption.id.startsWith("entry-"))||(signedIn&&selectedCaption.userId===userId))&&<><p>Model: sample output · no provider call</p><details><summary>Saved AI prompts</summary><p>{selectedCaption.prompt||`Describe the visible ${selectedCaption.photo} photo. Write one concise caption for ${TOPICS[demoTopic(selectedCaption)]}.`}</p></details></>}</section>}</>:<p className="notice">This sample caption is not saved in this browser.</p>}</div>}
    {section === "Profile" && <DemoProfile key={profileId} state={state} id={profileId} own={signedIn&&profileId===userId} commit={setState} goals={goals()}><dl className="public-profile-stats"><div><dt>Funny likes received</dt><dd>{received}</dd></div><div><dt>Captions published</dt><dd>{viewedCaptions.length}</dd></div></dl><h2 className="member-captions-heading">Captions</h2><div className="gallery member-gallery">{viewedCaptions.map(card)}</div></DemoProfile>}
    {section === "Create" && signedIn&&<DemoStudio key={`${userId}-${draftId||"new"}-${createChallenge}`} state={state} userId={userId} commit={update} challenge={createChallenge} draftId={draftId} openDraft={id=>setDraftId(id)} openCaption={openCaption}/>}
    </>}
    {authOpen&&<SampleSignIn close={()=>{setAuthOpen(false);setAuthDestination(undefined);}} signIn={()=>{setSignedIn(true);setAuthOpen(false);if(authDestination)navigate(authDestination);setAuthDestination(undefined);}}/>}
    {reporting && <ReportDialog captionId={reporting.id} content={reporting.text} signedIn={signedIn} signIn={()=>{setReporting(undefined);setAuthOpen(true);}} close={() => setReporting(undefined)} successMessage="Sample report saved." submit={async (_previous, form) => {
      const result = demoReport(state, userId, reporting.id, String(form.get("reason") || ""), String(form.get("details") || ""));
      if (result.error) return { error: result.error };
      setState(result.state); return { success: true };
    }} />}
    {earned&&<RankShower name={earned.tier.name} color={earned.tier.color} onComplete={closeCelebration}/>}
  </main></>;
}

function SampleSignIn({close,signIn}:{close:()=>void;signIn:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} className="report-dialog" onCancel={close} aria-labelledby="demo-signin-title"><h2 id="demo-signin-title">Sign in</h2><p>Continue as the selected sample member. No Google account is used.</p><div className="report-dialog-actions"><button className="button outline" onClick={close}>Continue browsing</button><button className="button" onClick={signIn}>Sign in to demo</button></div></dialog>;
}
