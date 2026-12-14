"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { DEMO_USERS, demoLikes, demoRank, demoRate, demoStandings, demoTwins, initialDemo, showcaseDemo, demoReport, type DemoCaption, type DemoState } from "@/lib/demo";
import { MineralBadge } from "@/app/components/mineral-badge";
import { RankShower } from "@/app/components/rank-celebration";
import { ReportDialog } from "@/app/components/report-dialog";
import { PHOTO_CREDITS } from "@/lib/photo-credits";

type Section = "Gallery" | "Weekly challenge" | "Matchups" | "Taste twins" | "Profile" | "Create";
const sections: Section[] = ["Gallery", "Weekly challenge", "Matchups", "Taste twins"];
const sampleDrafts = [
  "This slice has a more stable support system than my finals schedule.",
  "My academic plan is mostly cheese and hoping for the best.",
  "New York gave me character development. I asked for extra cheese.",
];

export function DemoApp() {
  const [state, setState] = useState<DemoState>(showcaseDemo);
  const [setup, setSetup] = useState<"showcase" | "fresh">("showcase");
  const [reporting, setReporting] = useState<DemoCaption>();
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState("sam");
  const [section, setSection] = useState<Section>("Gallery");
  const [profileId, setProfileId] = useState("sam");
  const [view, setView] = useState("new");
  const [draft, setDraft] = useState("");
  const [draftNumber, setDraftNumber] = useState(0);
  const [bio, setBio] = useState("");
  const [message, setMessage] = useState("");
  const [earned, setEarned] = useState<ReturnType<typeof demoRank> | null>(null);
  const closeCelebration = useCallback(() => setEarned(null), []);
  useEffect(() => {
    // Sample activity lives only in this browser.
    Promise.resolve().then(() => {
      try {
        const stored = localStorage.getItem("humorproject-demo-v2");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (["showcase", "fresh"].includes(parsed.setup) && Array.isArray(parsed.state?.captions) && Array.isArray(parsed.state?.votes) && Array.isArray(parsed.state?.reports) && parsed.state.picks && parsed.state.bios) { setState(parsed.state); setSetup(parsed.setup); }
        }
      } catch { /* Start with the sample set if browser storage is unavailable. */ }
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem("humorproject-demo-v2", JSON.stringify({ setup, state })); } catch { /* The demo still works for this visit. */ }
    }
  }, [state, loaded, setup]);

  function loadSetup(next: "showcase" | "fresh") {
    setSetup(next); setState(next === "showcase" ? showcaseDemo() : initialDemo());
    setUserId("sam"); setSection("Gallery"); setView("new"); setEarned(null); setDraft(""); setReporting(undefined);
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
    setSection(next);
    setMessage("");
  }
  function profile(id: string) {
    setProfileId(id);
    setBio(state.bios[id] || "");
    navigate("Profile");
  }
  function person(id: string) {
    const user = DEMO_USERS.find(user => user.id === id)!;
    const member = demoRank(state, id);
    return <button className="demo-person" onClick={() => profile(id)} style={{ color: member.tier.color }}>
      <span className="demo-avatar" aria-hidden="true">{user.name[0]}</span><strong>{user.name}</strong>
    </button>;
  }
  function photo(key: string, large = false) {
    const path = `/photos/${key}.webp`;
    const credit = PHOTO_CREDITS[path];
    return <><Image src={path} alt={key === "pizza" ? "A New York pizza" : key.replace("-", " ")} width={900} height={600} className={large ? "challenge-photo" : "card-image"} sizes={large ? "(max-width: 640px) 90vw, 760px" : "(max-width: 640px) 85vw, 420px"} />
      {credit && <details className="photo-credit"><summary>Photo credit</summary><a href={credit.source} target="_blank" rel="noreferrer">{credit.author}</a> · {credit.license}</details>}</>;
  }
  function voting(caption: DemoCaption) {
    const own = caption.userId === userId;
    const vote = state.votes.find(item => item.userId === userId && item.captionId === caption.id)?.value;
    return <div className="demo-voting"><p className="like-count">{demoLikes(state, caption.id)} Funny likes</p>{own ? <span className="private-badge">Your caption</span> : <div className="vote-buttons">
      <button aria-pressed={vote === 1} onClick={() => update(demoRate(state, userId, caption.id, 1))}>♡ Funny</button>
      <button aria-pressed={vote === -1} onClick={() => update(demoRate(state, userId, caption.id, -1))}>Not for me</button>
    </div>}<button className="report-trigger" onClick={() => setReporting(caption)}>Report</button></div>;
  }
  function card(caption: DemoCaption) {
    return <article className="caption-card" key={caption.id}>{person(caption.userId)}{photo(caption.photo)}<p className="caption-text">{caption.text}</p>{voting(caption)}</article>;
  }
  const standings = demoStandings(state);
  const ownPlace = standings.findIndex(caption => caption.userId === userId);
  const viewedUser = DEMO_USERS.find(user => user.id === profileId)!;
  const viewedRank = demoRank(state, profileId);
  const viewedCaptions = state.captions.filter(caption => caption.userId === profileId);
  const received = viewedCaptions.reduce((total, caption) => total + demoLikes(state, caption.id), 0);
  const selectedIndex = sections.indexOf(section);
  return <main className="page-shell demo-shell">
    <header className="demo-toolbar"><div><h1>Demo</h1><p className="field-help">Sample users, captions, and votes. No AI requests. Changes save in this browser.</p></div>
      <label>Sample setup<select value={setup} onChange={event => loadSetup(event.target.value as "showcase" | "fresh")}><option value="showcase">Populated gallery</option><option value="fresh">Fresh start</option></select></label>
      <label>Test as<select value={userId} onChange={event => { setUserId(event.target.value); setMessage(""); }}>{DEMO_USERS.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
      <button className="button small outline" onClick={() => loadSetup(setup)}>Reset demo</button>
    </header>
    <div className="demo-account"><div className="member-rank-identity"><MineralBadge name={rank.tier.name} color={rank.tier.color} /><strong style={{color:rank.tier.color}}>{activeUser.name} · {rank.tier.name}</strong><span className="muted">{rank.score} points</span></div><button className="inline-link" onClick={() => profile(userId)}>Profile →</button></div>
    {userId === "sam" && rank.score === 49 && <p className="demo-hint">Rate one new caption to reach Gold and test the badge shower.</p>}
    <nav className="section-switcher demo-switcher" aria-label="Demo sections" style={{"--selected-section":Math.max(0,selectedIndex)} as CSSProperties}>
      {selectedIndex >= 0 && <span className="section-switcher-thumb" aria-hidden="true"/>}
      {sections.map(item => <button key={item} aria-current={section === item ? "page" : undefined} onClick={() => navigate(item)}>{item}</button>)}
    </nav>
    {message && <p role="status" className="form-success">{message}</p>}
    {section === "Gallery" && <>
      <header className="gallery-heading"><h2>Gallery of memes</h2><button className="button create-caption-button" onClick={() => { setDraft(""); navigate("Create"); }}>Create a caption</button></header>
      <nav className="filter-links demo-filters" aria-label="Demo gallery views">{[["new","Newest"],["top","Most liked"],["saved","Saved"]].map(([value,label]) => <button key={value} aria-current={view === value ? "page" : undefined} onClick={() => setView(value)}>{label}</button>)}</nav>
      <div className="feed-layout"><div className="feed-main"><div className="gallery">{state.captions.filter(caption => view !== "saved" || state.votes.some(vote => vote.userId === userId && vote.captionId === caption.id && vote.value === 1)).slice().sort((a,b) => view === "top" ? demoLikes(state,b.id)-demoLikes(state,a.id) : state.captions.indexOf(b)-state.captions.indexOf(a)).map(card)}</div></div>
        <aside className="recent-ratings"><h2>Recent ratings</h2><ul>{state.votes.filter(vote => vote.userId !== userId).slice(-8).reverse().map(vote => <li key={vote.userId+vote.captionId}>{person(vote.userId)}<span className="rating-reaction">{vote.value === 1 ? "Liked this caption" : "Disliked this caption"}</span><p>{state.captions.find(caption => caption.id === vote.captionId)?.text}</p></li>)}</ul></aside>
      </div>
    </>}
    {section === "Weekly challenge" && <>
      <header className="page-heading"><h2>Weekly photo challenge</h2></header>
      <section className="challenge-brief"><div>{photo("pizza", true)}</div><div className="challenge-invite"><h2>One photo. Your caption.</h2>{ownPlace < 0 ? <button className="button create-caption-button" onClick={() => { setDraft(""); navigate("Create"); }}>Create a caption</button> : <p className="form-success">Your entry is live.</p>}</div></section>
      <section className="your-challenge-rank"><strong>{ownPlace >= 0 ? `#${ownPlace + 1}` : "—"}<span> of {standings.length}</span></strong><p>{ownPlace >= 0 ? standings[ownPlace].text : "Publish your entry to see your rank."}</p></section>
      <h2 className="member-captions-heading">Top 3</h2><div className="challenge-top-three">{standings.slice(0,3).map((caption,index)=><article className="challenge-entry" key={caption.id}><strong className="challenge-place">#{index+1}</strong>{person(caption.userId)}<p>{caption.text}</p>{voting(caption)}</article>)}</div>
      <h2 className="member-captions-heading demo-more">More entries</h2><div className="challenge-more-entries">{standings.slice(3).map(caption=><article className="challenge-entry" key={caption.id}><strong className="challenge-place">#{standings.indexOf(caption)+1}</strong>{person(caption.userId)}<p>{caption.text}</p>{voting(caption)}</article>)}</div>
    </>}
    {section === "Matchups" && <>
      <header className="page-heading"><h2>Same photo, different captions</h2></header><div className="demo-matchup-photo">{photo("pizza",true)}</div>
      <div className="matchup-options">{state.captions.filter(caption=>caption.id==="c4"||caption.id==="c5").map(caption=><section className="matchup-option" key={caption.id}><p>{caption.text}</p><button className="button" aria-pressed={state.picks[userId]===caption.id} onClick={()=>update({...state,picks:{...state.picks,[userId]:caption.id}})}>{state.picks[userId]===caption.id?"Your pick":"Pick this caption"}</button>{state.picks[userId]&&<p className="muted">{Object.values(state.picks).filter(id=>id===caption.id).length} picks</p>}</section>)}</div>
    </>}
    {section === "Taste twins" && <>
      <header className="page-heading"><h2>Taste twins</h2></header>
      <ul className="taste-list">{demoTwins(state,userId).map(twin=><li key={twin.user.id}>{person(twin.user.id)}<div className="taste-score"><strong>{Math.round(twin.agreed/twin.shared*100)}%</strong><span>{twin.agreed} of {twin.shared} shared ratings</span></div></li>)}</ul>
      {!demoTwins(state,userId).length&&<p className="notice">Rate more captions to find a match.</p>}
    </>}
    {section === "Profile" && <div className="demo-profile narrow">
      <h2 className="member-captions-heading">{profileId===userId?"Your profile":"Profile"}</h2>
      <section className="member-progress"><div className="member-rank-identity"><MineralBadge name={viewedRank.tier.name} color={viewedRank.tier.color}/><strong style={{color:viewedRank.tier.color}}>{viewedRank.tier.name}</strong><span className="muted">{viewedRank.score} points</span></div>{viewedRank.next&&<><progress aria-label={`Progress to ${viewedRank.next.name}`} value={viewedRank.score-viewedRank.tier.minimum} max={viewedRank.next.minimum-viewedRank.tier.minimum}/><p className="field-help">{viewedRank.next.minimum-viewedRank.score} points to {viewedRank.next.name}</p></>}</section>
      <section className="notice"><div className="profile-heading"><span className="avatar avatar-placeholder">{viewedUser.name[0]}</span><h2 style={{color:viewedRank.tier.color}}>{viewedUser.name}</h2></div>{profileId===userId?<form className="profile-form" onSubmit={event=>{event.preventDefault();setState({...state,bios:{...state.bios,[userId]:bio.trim()}});setMessage("Profile saved.");}}><label>Bio<textarea value={bio} maxLength={160} rows={3} onChange={event=>setBio(event.target.value)}/></label><button className="button">Save profile</button></form>:<p className="profile-bio">{state.bios[profileId]}</p>}</section>
      <dl className="public-profile-stats"><div><dt>Funny likes received</dt><dd>{received}</dd></div><div><dt>Captions published</dt><dd>{viewedCaptions.length}</dd></div></dl>
      <h2 className="member-captions-heading">Captions</h2><div className="gallery member-gallery">{viewedCaptions.map(card)}</div>
    </div>}
    {section === "Create" && <div className="demo-profile narrow"><h2 className="member-captions-heading">{draft?"Review your caption":"Create a challenge entry"}</h2>{photo("pizza",true)}
      {ownPlace>=0?<p className="notice">You already have an entry in this challenge.</p>:!draft?<button className="button demo-more" onClick={()=>{setDraft(sampleDrafts[draftNumber%sampleDrafts.length]);setDraftNumber(draftNumber+1);}}>Use sample draft</button>:<form className="profile-form demo-more" onSubmit={event=>{event.preventDefault();if(!draft.trim())return;update({...state,captions:[...state.captions,{id:`entry-${userId}`,userId,text:draft.trim(),photo:"pizza",challenge:true}]});navigate("Weekly challenge");setMessage("Your entry is live.");}}><label>Caption<textarea value={draft} onChange={event=>setDraft(event.target.value)} maxLength={500} required rows={3}/></label><div className="draft-actions"><button type="button" className="button outline" onClick={()=>{setDraft(sampleDrafts[draftNumber%sampleDrafts.length]);setDraftNumber(draftNumber+1);}}>Another sample</button><button className="button">Publish entry</button></div></form>}
    </div>}
    {reporting && <ReportDialog captionId={reporting.id} content={reporting.text} signedIn close={() => setReporting(undefined)} successMessage="Sample report saved." submit={async (_previous, form) => {
      const result = demoReport(state, userId, reporting.id, String(form.get("reason") || ""), String(form.get("details") || ""));
      if (result.error) return { error: result.error };
      setState(result.state); return { success: true };
    }} />}
    {earned&&<RankShower name={earned.tier.name} color={earned.tier.color} onComplete={closeCelebration}/>}
  </main>;
}
