const zone = "America/New_York";
export function weekWindow(value?: string, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  let date = new Date(`${value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date > new Date(`${today}T12:00:00Z`) || date.getTime() < now.getTime() - 366 * 86400000) date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const monday = key(date);
  const next = new Date(date); next.setUTCDate(next.getUTCDate() + 7);
  const previous = new Date(date); previous.setUTCDate(previous.getUTCDate() - 7);
  const midnight = (d: Date) => {
    const offset = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(d).find(p => p.type === "timeZoneName")!.value.replace("GMT", "");
    return new Date(`${key(d)}T00:00:00${offset || "Z"}`).toISOString();
  };
  return { key: monday, previous: key(previous), next: key(next), start: midnight(date), end: midnight(next), current: today >= monday && today < key(next) };
}
export function samePhotoPairs<T extends { id: string; image_id: string }>(captions: T[]) {
  const groups = new Map<string, T[]>();
  for (const caption of captions) groups.set(caption.image_id, [...(groups.get(caption.image_id) ?? []), caption]);
  const pairs: [T, T][] = [];
  for (const group of groups.values()) for (let a=0; a<group.length; a++) for (let b=a+1; b<group.length; b++) pairs.push([group[a], group[b]].sort((a,b)=>a.id.localeCompare(b.id)) as [T,T]);
  return pairs;
}
