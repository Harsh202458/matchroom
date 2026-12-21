// Re-derives the verdicts, tensions and rankings of the pre-made dates from their own
// four factor scores. No AI calls; safe to run again. Dates written by Gemini keep their own text;
// pass the output of write-saved-dates.mjs to put them in.
// Run: node --experimental-strip-types scripts/refresh-saved-dates.mjs [written dates file]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { FACTORS, possessive, weightedTotal } from '../src/lib/compatibility.ts';

const pub = new URL('../public/data/', import.meta.url);
const mirror = new URL('../../data/', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, pub)));
const save = (f, data, indent) => {
  for (const dir of [pub, mirror]) if (existsSync(dir)) writeFileSync(new URL(f, dir), JSON.stringify(data, null, indent));
};

const people = read('profiles_analyzed.json');
const byId = Object.fromEntries(people.map(p => [String(p.id), p]));
const matches = read('matches.json');
const lower = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const pick = (list, seed) => list[seed % list.length];

/** "Rivas's" -> "Rivas'" for the names that end in s. */
const endings = [...new Set(people.flatMap(p => p.name.split(' ')).filter(n => /s$/.test(n)))];
const fixNames = v => typeof v === 'string'
  ? endings.reduce((s, n) => s.replace(new RegExp(`\\b${n}['\u2019]s\\b`, 'g'), possessive(n)), v)
  : Array.isArray(v) ? v.map(fixNames)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fixNames(x)])) : v;

const FIELD = { values: 'values', interests: 'interests', lifestyle: 'hobbies', needs: 'needs' };
const ASPECT = { values: 'their values', interests: 'their interests', lifestyle: 'how they spend their time', needs: 'what they need from a partner' };

function gap(key, a, b, seed) {
  const x = a[FIELD[key]][seed % a[FIELD[key]].length];
  const y = b[FIELD[key]][seed % b[FIELD[key]].length];
  switch (key) {
    case 'values': return `${a.name} puts “${lower(x)}” first; for ${b.name} it is “${lower(y)}”.`;
    case 'interests': return `Different pulls: ${a.name} leans toward ${lower(x)}, ${b.name} toward ${lower(y)}.`;
    case 'lifestyle': return `Free time looks different: ${lower(x)} for ${a.name}, ${lower(y)} for ${b.name}.`;
    default: return `${a.name} needs “${lower(x)}”, while ${b.name} asks for “${lower(y)}”.`;
  }
}

function verdict(m, a, b, best, worst, seed) {
  const hobby = lower(b.hobbies[seed % b.hobbies.length]);
  const s = m.compatibilityScore;
  const good = ASPECT[best], hard = ASPECT[worst];
  if (s >= 82) return pick([
    `Honestly, this one is a clear yes. The strongest part is ${good}, and even ${hard} looks workable. ${b.name} would suggest ${hobby} for a first date.`,
    `${b.name} would say yes without much hesitation. There is real common ground in ${good}. A first date around ${hobby} feels right.`,
  ], seed);
  if (s >= 75) return pick([
    `This is a yes, with open eyes. ${b.name} and ${a.name} connect most on ${good}, and would need to talk more about ${hard}. ${b.name} would start with ${hobby}.`,
    `${b.name} would like to meet. The pull is ${good}; the open question is ${hard}. Something relaxed, like ${hobby}, would answer it.`,
  ], seed);
  return pick([
    `It is a maybe. There is something here in ${good}, but ${hard} gives ${b.name} pause. One easy date, perhaps ${hobby}, before deciding anything.`,
    `${b.name} is curious rather than certain. There is a link through ${good}, but ${hard} pulls the two in different directions. A short first date would tell.`,
  ], seed);
}

// Put in the dates Gemini wrote, once from each side
const written = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) : {};
for (const { first, second, ...date } of Object.values(written)) {
  const a = byId[first], b = byId[second];
  if (!a || !b || !matches[first]?.[second] || !matches[second]?.[first]) continue;
  // The names come from our own data, so a slip by the model cannot mislabel a speaker
  const talk = flip => date.conversation.map(t => ({
    ...t, name: (t.agent === 'A' ? a : b).name, agent: flip ? (t.agent === 'A' ? 'B' : 'A') : t.agent,
  }));
  matches[first][second] = { ...date, personA: a.name, personB: b.name, conversation: talk(false) };
  matches[second][first] = { ...date, personA: b.name, personB: a.name, conversation: talk(true) };
}

let n = 0;
let byAI = 0;
for (const [aId, row] of Object.entries(matches)) for (const [bId, old] of Object.entries(row)) {
  const a = byId[aId], b = byId[bId];
  if (!a || !b) continue;
  const m = fixNames(old);
  m.compatibilityScore = weightedTotal(m.breakdown);
  if (m.source === 'llm') {
    row[bId] = m;
    byAI++;
    continue;
  }
  const order = [...FACTORS].sort((x, y) => m.breakdown[x.key].score - m.breakdown[y.key].score).map(f => f.key);
  const seed = Number(aId) * 7 + Number(bId);
  const deal = a.dealbreakers[seed % a.dealbreakers.length];
  m.tensions = [gap(order[0], a, b, seed), `${possessive(a.name)} dealbreaker, “${lower(deal)}”, is worth raising early.`];
  const last = m.conversation[5];
  last.message = verdict(m, a, b, order[3], order[0], seed);
  last.thought = `Weighing the strongest area (${ASPECT[order[3]]}, ${m.breakdown[order[3]].score}%) against the weakest (${ASPECT[order[0]]}, ${m.breakdown[order[0]].score}%).`;
  row[bId] = m;
  n++;
}

const rankings = Object.fromEntries(people.map(p => [p.id, {
  id: p.id, name: p.name, gender: p.gender, looking_for: p.looking_for, seeking: p.looking_for,
  ranked: Object.entries(matches[p.id] ?? {}).map(([id, m]) => ({
    id: Number(id), name: byId[id].name, gender: byId[id].gender, score: m.compatibilityScore, reason: m.matchReason,
    breakdown: Object.fromEntries(FACTORS.map(f => [f.key, { ...m.breakdown[f.key], weight: `${f.weight}%` }])),
  })).sort((x, y) => y.score - x.score),
}]));

save('matches.json', matches);
save('rankings.json', rankings);
console.log(`${byAI} saved dates by Gemini, ${n} by the old template`);
