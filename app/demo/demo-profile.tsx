"use client";
import Image from "next/image";
import {useState} from "react";
import {DEMO_USERS,demoRank,type DemoState} from "@/lib/demo";
import {MEMBER_RANKS} from "@/lib/member-rank";
import {MineralBadge} from "@/app/components/mineral-badge";
import {samplePhoto} from "./demo-studio";
export function DemoProfile({state,id,own,commit,children,goals}:{state:DemoState;id:string;own:boolean;commit:(s:DemoState)=>void;children:React.ReactNode;goals:React.ReactNode}){
 const person=DEMO_USERS.find(u=>u.id===id)!;const rank=demoRank(state,id);const [error,setError]=useState("");const [avatar,setAvatar]=useState(state.avatars[id]||"");const [saved,setSaved]=useState(false);
 const name=state.names[id]||person.name;const parts=name.split(" ");
 return <div className="narrow demo-profile profile-shell"><h2 className="member-captions-heading">{own?"Your profile":"Profile"}</h2>
 <section className="member-progress"><div className="member-rank-identity"><MineralBadge name={rank.tier.name} color={rank.tier.color}/><strong style={{color:rank.tier.color}}>{rank.tier.name}</strong><span className="muted">{rank.score} points</span></div>{own&&rank.next&&rank.tier.name!=="Banned"&&<><progress aria-label={`Progress to ${rank.next.name}`} value={rank.score-rank.tier.minimum} max={rank.next.minimum-rank.tier.minimum}/><p className="field-help">{rank.next.minimum-rank.score} points to {rank.next.name}</p></>}{own&&goals}</section>
 <section className="notice"><div className="profile-heading">{avatar?<Image src={avatar} className="avatar" width={80} height={80} unoptimized alt={`${name}'s profile photo`}/>:<span className="avatar avatar-placeholder">{name[0]}</span>}<h2 style={{color:rank.tier.color}}>{name}</h2></div>
 {own?<form className="profile-form" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);const first=String(form.get("first")||"").trim(),last=String(form.get("last")||"").trim();if(!first||!last){setError("Add your first and last name.");return;}commit({...state,names:{...state.names,[id]:first+" "+last},bios:{...state.bios,[id]:String(form.get("bio")||"").trim()},avatars:{...state.avatars,[id]:avatar}});setSaved(true);setError("");}}>
 <label>Bio (optional)<textarea name="bio" defaultValue={state.bios[id]} maxLength={160} rows={3}/></label><div className="name-fields"><label>First name<input name="first" required maxLength={80} defaultValue={parts[0]}/></label><label>Last name<input name="last" required maxLength={80} defaultValue={parts.slice(1).join(" ")}/></label></div><label>Profile photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const f=e.target.files?.[0];if(f)try{setAvatar(await samplePhoto(f));}catch(error){setError((error as Error).message);}}}/></label>{error&&<p className="form-error" role="alert">{error}</p>}{saved&&<p className="form-success" role="status">Profile saved.</p>}<button className="button">Save profile</button></form>:<p className="profile-bio">{state.bios[id]}</p>}</section>
 {children}
 {own&&<section className="badge-guide"><h2>Badges & name colors</h2><p>Each weekly entry earns 30 points. Your first 100 ratings earn 1 point each; your first 100 matchup picks earn 2. Changing a vote adds no points.</p><ol className="mineral-tiers">{MEMBER_RANKS.map(tier=><li key={tier.name} aria-current={rank.tier.name===tier.name?"step":undefined}><MineralBadge name={tier.name} color={tier.color}/><strong style={{color:tier.color}}>{tier.name}</strong><span>{tier.minimum} points</span></li>)}</ol></section>}
 </div>;
}
