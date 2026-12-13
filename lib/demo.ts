import { memberRank } from "./member-rank";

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
export type DemoState = { captions: DemoCaption[]; votes: DemoVote[]; picks: Record<string, string>; bios: Record<string, string> };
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
  return { captions, votes, picks: { jules: "c4", mina: "c5", imani: "c5", leo: "c4", alex: "c4" }, bios: Object.fromEntries(DEMO_USERS.map(user => [user.id, user.bio])) };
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
