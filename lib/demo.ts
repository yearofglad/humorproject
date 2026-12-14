import { memberRank } from "./member-rank";
import { REPORT_REASONS } from "./report-reasons";

export const DEMO_USERS = [
  { id: "sam", name: "Sam Rivera", bio: "Junior. Usually somewhere between Butler and a pizza place.", entries: 0, ratings: 44, matchups: 1 },
  { id: "jules", name: "Jules Chen", bio: "The subway is my second dorm.", entries: 1, ratings: 50, matchups: 5 },
  { id: "mina", name: "Mina Patel", bio: "Running on coffee and library gossip.", entries: 4, ratings: 50, matchups: 5 },
  { id: "imani", name: "Imani Brooks", bio: "I take my bad captions seriously.", entries: 10, ratings: 60, matchups: 15 },
  { id: "leo", name: "Leo Park", bio: "One more weekend in the city.", entries: 21, ratings: 70, matchups: 15 },
  { id: "alex", name: "Alex Morgan", bio: "Here for the captions. Staying for the competition.", entries: 24, ratings: 100, matchups: 100 },
];
export type DemoCaption = { id: string; userId: string; text: string; photo: string; challenge: boolean };
export type DemoVote = { userId: string; captionId: string; value: number };
export type DemoReport = { userId: string; captionId: string; reason: string; details: string };
export type DemoState = { reports: DemoReport[]; captions: DemoCaption[]; votes: DemoVote[]; picks: Record<string, string>; bios: Record<string, string> };
export function initialDemo(): DemoState {
  const captions: DemoCaption[] = [
    { id: "c1", userId: "jules", photo: "butler", challenge: false, text: "Found a quiet floor. My deadlines followed me upstairs." },
    { id: "c2", userId: "mina", photo: "dorm", challenge: false, text: "My roommate said make yourself at home, so I developed a sleep debt." },
    { id: "c3", userId: "imani", photo: "subway", challenge: false, text: "The train is delayed. Finally, public transit that matches my academic progress." },
    { id: "c4", userId: "jules", photo: "pizza", challenge: true, text: "My meal plan has entered its independent study era." },
    { id: "c5", userId: "mina", photo: "pizza", challenge: true, text: "This slice and I are both folding under pressure." },
    { id: "c6", userId: "imani", photo: "pizza", challenge: true, text: "Budgeting is when I walk thirty blocks to save a dollar on pizza." },
    { id: "c7", userId: "leo", photo: "pizza", challenge: true, text: "The only triangle I understand before my math midterm." },
    { id: "c8", userId: "alex", photo: "pizza", challenge: true, text: "A balanced diet means carrying the pizza box with both hands." },
    { id: "c9", userId: "sam", photo: "central-park", challenge: false, text: "Touched grass. Still thinking about the discussion post." },
    { id: "c10", userId: "sam", photo: "butler", challenge: false, text: "Reserved a study room for the group project. Just me and my resentment showed up." },
    { id: "c11", userId: "leo", photo: "subway", challenge: false, text: "Missed my stop while rehearsing an email that starts with just following up." },
    { id: "c12", userId: "alex", photo: "dorm", challenge: false, text: "The laundry chair has officially declared a major." },
  ];
  const votes: DemoVote[] = [];
  for (const [index, user] of DEMO_USERS.entries()) {
    for (const [captionIndex, caption] of captions.entries()) {
      if (caption.userId === user.id) continue;
      if (user.id === "sam" && captionIndex > 2) continue;
      const value = captionIndex < 3 && ["sam", "jules", "leo"].includes(user.id) ? 1 : (index + captionIndex) % 4 === 0 ? -1 : 1;
      votes.push({ userId: user.id, captionId: caption.id, value });
    }
  }
  return { reports: [], captions, votes, picks: { jules: "c4", mina: "c5", imani: "c5", leo: "c4", alex: "c4" }, bios: Object.fromEntries(DEMO_USERS.map(user => [user.id, user.bio])) };
}
export function demoRank(state: DemoState, userId: string) {
  const user = DEMO_USERS.find(user => user.id === userId)!;
  const newEntry = state.captions.some(caption => caption.userId === userId && caption.challenge && caption.id.startsWith("entry-"));
  return memberRank(user.entries + Number(newEntry), user.ratings + state.votes.filter(vote => vote.userId === userId).length, user.matchups + Number(Boolean(state.picks[userId])));
}
export function demoRate(state: DemoState, userId: string, captionId: string, value: number): DemoState {
  const caption = state.captions.find(item => item.id === captionId);
  if (!caption || caption.userId === userId || ![1, -1].includes(value)) return state;
  return { ...state, votes: [...state.votes.filter(vote => vote.userId !== userId || vote.captionId !== captionId), { userId, captionId, value }] };
}
export function demoLikes(state: DemoState, captionId: string) {
  return state.votes.filter(vote => vote.captionId === captionId && vote.value === 1).length;
}
export function demoStandings(state: DemoState) {
  return state.captions.filter(caption => caption.challenge).sort((a, b) => demoLikes(state, b.id) - demoLikes(state, a.id) || state.captions.indexOf(a) - state.captions.indexOf(b));
}
export function demoTwins(state: DemoState, userId: string) {
  const own = state.votes.filter(vote => vote.userId === userId);
  return DEMO_USERS.filter(user => user.id !== userId).map(user => {
    const shared = state.votes.filter(vote => vote.userId === user.id && own.some(other => other.captionId === vote.captionId));
    const agreed = shared.filter(vote => own.some(other => other.captionId === vote.captionId && other.value === vote.value)).length;
    return { user, shared: shared.length, agreed };
  }).filter(twin => twin.shared >= 3 && twin.agreed / twin.shared >= 0.7)
    .sort((a, b) => b.agreed / b.shared - a.agreed / a.shared || b.shared - a.shared).slice(0, 3);
}


export function showcaseDemo(): DemoState {
  let state = initialDemo();
  const extra: DemoCaption[] = [
    {id:"c13",userId:"mina",photo:"butler",challenge:false,text:"The reading list is longer than my attention span's lease."},
    {id:"c14",userId:"jules",photo:"subway",challenge:false,text:"Express train. Local existential crisis."},
    {id:"c15",userId:"imani",photo:"dorm",challenge:false,text:"My laundry chair is now accepting office hours."},
    {id:"c16",userId:"alex",photo:"central-park",challenge:false,text:"Came for fresh air. Brought every unfinished assignment."},
    {id:"c17",userId:"leo",photo:"pizza",challenge:false,text:"Financial planning, by the slice."},
    {id:"c18",userId:"sam",photo:"dorm",challenge:false,text:"Two desks. One charger. A constitutional crisis."},
    {id:"c19",userId:"mina",photo:"central-park",challenge:false,text:"My screen-time report needed a convincing alibi."},
    {id:"c20",userId:"jules",photo:"butler",challenge:false,text:"I checked out a book and checked out emotionally."},
    {id:"c21",userId:"imani",photo:"pizza",challenge:false,text:"This is what my spreadsheet calls essential spending."},
    {id:"c22",userId:"alex",photo:"subway",challenge:false,text:"Rehearsed my order the whole ride. Said you too anyway."},
    {id:"c23",userId:"leo",photo:"butler",challenge:false,text:"Academic weapon. Battery at three percent."},
    {id:"c24",userId:"sam",photo:"central-park",challenge:false,text:"Midwestern grass. Manhattan rent."},
    {id:"entry-sam",userId:"sam",photo:"pizza",challenge:true,text:"This slice has a more stable support system than my finals schedule."},
  ];
  state = {...state,captions:[...state.captions,...extra]};
  for (const [index,user] of DEMO_USERS.entries()) for (const [n,caption] of extra.entries()) {
    if(user.id !== "sam" && !caption.challenge) state=demoRate(state,user.id,caption.id,(index+n)%4===0?-1:1);
  }
  for (const id of ["c13","c14","c15"]) state=demoRate(state,"sam",id,1);
  for (const id of ["c16","c17"]) state=demoRate(state,"sam",id,-1);
  // Seed distinct challenge scores, including the current member's fourth-place entry.
  state={...state,votes:state.votes.filter(vote=>!state.captions.find(c=>c.id===vote.captionId)?.challenge)};
  const challengeVotes: [string,string[]][] = [
    ["c4",["sam","mina","imani","leo","alex"]], ["c5",["sam","jules","imani","leo"]],
    ["c6",["jules","mina","alex"]], ["entry-sam",["jules","leo"]], ["c7",["mina"]],
  ];
  for(const [id,voters] of challengeVotes) for(const user of voters) state=demoRate(state,user,id,1);
  state=demoRate(state,"sam","c6",-1);
  state=demoRate(state,"sam","c8",-1);
  // The two seeded taste matches agree on shared gallery ratings; Imani differs.
  for(const vote of state.votes.filter(v=>v.userId==="sam"&&!state.captions.find(c=>c.id===v.captionId)?.challenge)) {
    for(const id of ["jules","leo"]) state=demoRate(state,id,vote.captionId,vote.value);
    state=demoRate(state,"imani",vote.captionId,-vote.value);
  }
  return state;
}
export function demoReport(state: DemoState, userId: string, captionId: string, reason: string, details: string) {
  const text=details.trim();
  if(!DEMO_USERS.some(user=>user.id===userId)||!state.captions.some(c=>c.id===captionId)||!Object.hasOwn(REPORT_REASONS,reason)||text.length>1000||(reason==="other"&&!text))
    return {state,error:"Choose a reason. Add details if you select Something else."};
  if(state.reports.some(report=>report.userId===userId&&report.captionId===captionId))return {state};
  return {state:{...state,reports:[...state.reports,{userId,captionId,reason,details:text}]}};
}
