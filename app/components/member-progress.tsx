import { MineralBadge } from "./mineral-badge";
import Link from "next/link";
import { memberProgress } from "@/lib/member-progress";

export async function MemberProgress({ userId, detailed = false }: { userId: string; detailed?: boolean }) {
  const progress = await memberProgress(userId);
  if (!progress) return <p className="muted">Rank progress unavailable. Refresh to retry.</p>;
  return <section className="member-progress" aria-label="Your rank and weekly goals">
    <RankSummary progress={progress} showProgress={detailed} standings={detailed} />
    <div className="weekly-goal-heading"><h2>This week</h2><span className="field-help">New challenge every Monday</span></div>
    <ul className="weekly-goals">{progress.goals.map(goal => <li key={goal.href}><Link href={goal.href}><span>{goal.count === goal.target ? "✓ " : ""}{goal.label}</span><strong>{goal.count}/{goal.target} →</strong></Link></li>)}</ul>
    {progress.goals.every(goal => goal.count === goal.target) && <p className="form-success">Weekly goals complete. Check your challenge rank as votes come in.</p>}

  </section>;
}


export function RankSummary({ progress, showProgress = true, standings = true }: {
  progress: NonNullable<Awaited<ReturnType<typeof memberProgress>>>;
  showProgress?: boolean;
  standings?: boolean;
}) {
  const { tier, next, score } = progress;
  return <>
    <div className="member-rank-heading">
      <div className="member-rank-identity"><MineralBadge name={tier.name} color={tier.color} /><strong style={{ color: tier.color }}>{tier.name}</strong><span className="muted">{score} points</span></div>
      <Link className="inline-link" href={standings ? "/weekly" : "/profile"}>{standings ? "Weekly standings →" : "Your rank →"}</Link>
    </div>
    {showProgress && tier.name !== "Banned" && (next ? <><progress aria-label={`Progress to ${next.name}`} value={score - tier.minimum} max={next.minimum - tier.minimum}/><p className="field-help">{next.minimum - score} points to {next.name}</p></> : <p className="field-help">Diamond reached.</p>)}
  </>;
}
