import Link from "next/link";
import { memberProgress } from "@/lib/member-progress";
import { MEMBER_RANKS } from "@/lib/member-rank";

export async function MemberProgress({ userId, detailed = false }: { userId: string; detailed?: boolean }) {
  const progress = await memberProgress(userId);
  if (!progress) return <p className="muted">Rank progress unavailable. Refresh to retry.</p>;
  const { tier, next, score } = progress;
  return <section className="member-progress" aria-label="Your rank and weekly goals">
    <div className="member-rank-heading">
      <div><span className="mineral-badge" style={{ color: tier.color }} aria-hidden="true">◆</span><strong style={{ color: tier.color }}>{tier.name}</strong><span className="muted">{score} points</span></div>
      <Link className="inline-link" href={detailed ? "/weekly" : "/profile"}>{detailed ? "Weekly standings →" : "Your rank →"}</Link>
    </div>
    {next ? <><progress aria-label={`Progress to ${next.name}`} value={score - tier.minimum} max={next.minimum - tier.minimum}/><p className="field-help">{next.minimum - score} points to {next.name}</p></> : <p className="field-help">Diamond reached · Keep building your score.</p>}
    <div className="weekly-goal-heading"><h2>This week</h2><span className="field-help">New challenge every Monday</span></div>
    <ul className="weekly-goals">{progress.goals.map(goal => <li key={goal.href}><Link href={goal.href}><span>{goal.count === goal.target ? "✓ " : ""}{goal.label}</span><strong>{goal.count}/{goal.target} →</strong></Link></li>)}</ul>
    {progress.goals.every(goal => goal.count === goal.target) && <p className="form-success">Weekly goals complete. Check your challenge rank as votes come in.</p>}
    {detailed && <><p className="field-help">30 points per weekly entry · 1 per distinct caption rated (first 100) · 2 per distinct matchup (first 100). Changing a vote adds no points. Existing activity counts.</p><ol className="mineral-tiers">{MEMBER_RANKS.map(rank => <li key={rank.name} aria-current={rank.name === tier.name ? "step" : undefined}><span style={{color:rank.color}}>◆ {rank.name}</span><span>{rank.minimum} pts</span></li>)}</ol></>}
  </section>;
}
