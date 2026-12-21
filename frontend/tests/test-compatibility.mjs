// Run: node --experimental-strip-types tests/test-compatibility.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FACTORS, scoreProfiles, generateProfileEncounter, possessive, verdictFor, weightedTotal } from '../src/lib/compatibility.ts';

const people = JSON.parse(readFileSync(new URL('../public/data/profiles_analyzed.json', import.meta.url)));

// 1. Identical profiles score far higher than profiles with nothing in common.
const a = { name: 'A', values: ['Honesty', 'Freedom'], interests: ['Surfing', 'Startups'], hobbies: ['Cooking'], needs: ['Honesty'], dealbreakers: [] };
const empty = { name: 'B', values: ['Tradition'], interests: ['Opera'], hobbies: ['Golf'], needs: ['Stability'], dealbreakers: [] };
const same = scoreProfiles(a, { ...a, name: 'C' }).total;
const diff = scoreProfiles(a, empty).total;
assert.ok(same >= 85, `identical profiles should score high, got ${same}`);
assert.ok(diff <= 50, `unrelated profiles should score low, got ${diff}`);

// 2. A negative phrase does not count against someone who values the topic.
const familyLover = { ...empty, values: ['Family first'] };
assert.ok(scoreProfiles({ ...a, dealbreakers: ['Coldness toward family'] }, familyLover).total >= scoreProfiles(a, familyLover).total);

// 3. Scores no longer depend on name length.
const renamed = scoreProfiles({ ...a, name: 'A much longer name' }, empty).total;
assert.equal(renamed, diff);

// 4. A broad set of 25 invented profiles (more than the site shows): scores spread out and every encounter is well-formed.
const broad = JSON.parse(readFileSync(new URL('./fixtures/scoring-profiles.json', import.meta.url)));
const scores = [];
for (let i = 0; i < broad.length; i++) for (let j = i + 1; j < broad.length; j++) {
  const e = generateProfileEncounter(broad[i], broad[j]);
  assert.equal(e.conversation.length, 6);
  assert.ok(e.conversation.every(t => /[.!?]$/.test(t.message)), 'every message ends with punctuation');
  assert.ok(e.compatibilityScore >= 0 && e.compatibilityScore <= 100);
  scores.push(e.compatibilityScore);
}
const min = Math.min(...scores), max = Math.max(...scores);
console.log(`dataset scores: min ${min}, max ${max}, pairs ${scores.length}`);
const mean = scores.reduce((x, y) => x + y, 0) / scores.length;
console.log(`mean ${mean.toFixed(1)}`);
assert.ok(max - min >= 20, 'scores should vary meaningfully across real pairs');
assert.ok(mean >= 50 && mean <= 72, 'typical pairs should land in the middle, not all low or all high');
assert.ok(max >= 75, 'the best pairs should reach the high-compatibility tier');

// 5. One formula everywhere: weights add up to 100 and every saved total comes from its factors.
assert.equal(FACTORS.reduce((n, f) => n + f.weight, 0), 100);
assert.equal(weightedTotal({ values: { score: 80 }, interests: { score: 60 }, lifestyle: { score: 40 }, needs: { score: 100 } }), 69);
assert.equal(weightedTotal({ values: { score: 80 } }), null);
const matches = JSON.parse(readFileSync(new URL('../public/data/matches.json', import.meta.url)));
const rankings = JSON.parse(readFileSync(new URL('../public/data/rankings.json', import.meta.url)));
const verdicts = new Set(), tensions = new Set();
let saved = 0;
for (const [a, row] of Object.entries(matches)) for (const [b, m] of Object.entries(row)) {
  assert.equal(m.compatibilityScore, weightedTotal(m.breakdown));
  assert.equal(m.compatibilityScore, matches[b][a].compatibilityScore);
  assert.equal(rankings[a].ranked.find(r => String(r.id) === b).score, m.compatibilityScore);
  assert.ok(!/s's\b/.test(JSON.stringify([m.matchReason, m.conversation]).replace(/[a-z]+ss's/g, '')), 'no "Rivas\'s"');
  saved++;
  assert.equal(m.source, 'llm', `${a}_${b} was not written by the AI`);
  assert.ok(m.conversation.every((t, i) => t.name === people.find(p => String(p.id) === (t.agent === 'A' ? a : b)).name && (i === 0 || t.agent !== m.conversation[i - 1].agent)));
  verdicts.add(m.conversation[5].message);
  m.tensions.forEach(t => tensions.add(t));
}
console.log(`saved dates: ${verdicts.size} different verdicts, ${tensions.size} different tensions`);
// each date is stored once from each side; no two dates share an ending or a friction
assert.equal(verdicts.size, saved / 2);
assert.ok(tensions.size >= saved / 2);

// 6. Names and verdicts
assert.equal(possessive('Mateo Rivas'), 'Mateo Rivas\u2019');
assert.equal(possessive('Hannah Whitfield'), 'Hannah Whitfield\u2019s');
assert.deepEqual([90, 75, 74, 60, 59].map(s => verdictFor(s).tier), ['high', 'high', 'moderate', 'moderate', 'low']);
// 7. Blank optional fields: no penalty and nothing invented
const blank = { ...a, needs: [], dealbreakers: [] };
const both = scoreProfiles(blank, { ...blank, name: 'C' });
assert.ok(both.breakdown.needs >= 85, `blank needs scored ${both.breakdown.needs}`);
assert.equal(scoreProfiles(blank, empty).breakdown.needs, scoreProfiles({ ...blank, needs: undefined }, empty).breakdown.needs);
const quiet = generateProfileEncounter(blank, { ...blank, name: 'C' });
assert.match(quiet.breakdown.needs.label, /^No needs given/);
assert.match(quiet.conversation[4].message, /has not named any dealbreakers/);
assert.match(generateProfileEncounter(blank, empty).breakdown.needs.label, /what B needs$/);
console.log('ALL COMPATIBILITY TESTS PASSED');
