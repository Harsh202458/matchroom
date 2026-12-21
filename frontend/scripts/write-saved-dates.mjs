// Has the site's own date API (Gemini) write the pre-made dates, one request per pair.
// Resumable: finished dates are kept in the output file and skipped on the next run.
// Backup dates are never kept. Afterwards run scripts/refresh-saved-dates.mjs <output file>.
// Run: node scripts/write-saved-dates.mjs <site url> <output file> [max dates]
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

const [site, out, max = '999'] = process.argv.slice(2);
if (!site || !out) throw new Error('Usage: write-saved-dates.mjs <site url> <output file> [max dates]');

// Free Gemini plans allow 15 requests a minute, and one date can take four when Google is busy
const GAP_MS = 20_000;
const REST_MS = 60_000; // after a miss, to let an overload pass and leave quota for visitors
const MAX_MISSES = 15;
const read = f => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const byId = Object.fromEntries(read('profiles_analyzed.json').map(p => [String(p.id), p]));
const pairs = new Set();
for (const [a, row] of Object.entries(read('matches.json'))) for (const b of Object.keys(row)) pairs.add([a, b].sort((x, y) => x - y).join('_'));

const done = existsSync(out) ? JSON.parse(readFileSync(out)) : {};
const sleep = ms => new Promise(r => setTimeout(r, ms));
let queue = [...pairs].filter(k => !done[k]).slice(0, Number(max));
let missesInARow = 0;

async function write(key) {
  let [a, b] = key.split('_');
  if ((Number(a) + Number(b)) % 2) [a, b] = [b, a]; // vary who speaks first
  try {
    const res = await fetch(new URL('/api/simulate-date/', site), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personA: byId[a], personB: byId[b] }),
      signal: AbortSignal.timeout(45_000),
    });
    const data = (await res.json()).data;
    if (data?.source !== 'llm') throw new Error(data ? 'backup date' : `status ${res.status}`);
    done[key] = { ...data, first: a, second: b };
    writeFileSync(`${out}.tmp`, JSON.stringify(done));
    renameSync(`${out}.tmp`, out);
    missesInARow = 0;
    return true;
  } catch (err) {
    missesInARow++;
    console.log(`${key}: ${err.message}`);
    return false;
  }
}

for (let pass = 1; pass <= 4 && queue.length && missesInARow < MAX_MISSES; pass++) {
  const failed = [];
  for (const key of queue) {
    if (missesInARow >= MAX_MISSES) break; // out of quota, or Google is down: stop asking
    const ok = await write(key);
    if (!ok) failed.push(key);
    await sleep(ok ? GAP_MS : REST_MS);
  }
  queue = failed;
  console.log(`pass ${pass}: ${[...pairs].filter(k => done[k]).length} of ${pairs.size} dates written`);
}
if (missesInARow >= MAX_MISSES) console.log('stopped: too many misses in a row');
