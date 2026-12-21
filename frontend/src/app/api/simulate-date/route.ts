import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { generateProfileEncounter, weightedTotal, type Profile } from '@/lib/compatibility';
import { clientIp, rateLimit } from '@/lib/rateLimit';

// Override with GEMINI_MODELS="model-a,model-b" if Google renames models.
const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
// Total time we are willing to spend on the LLM before using the profile engine.
const LLM_BUDGET_MS = 20000;
// Google is often overloaded for a few seconds only: pauses before trying the models again.
const RETRY_PAUSES_MS = [1500, 3000, 4000];
export const maxDuration = 30;

/** Overloaded or a hiccup on Google's side. Not 429: more calls would only burn the quota. */
const isTemporary = (err: any) => [500, 502, 503].includes(err?.status);

const pause = (ms: number, signal: AbortSignal) => new Promise<void>(resolve => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
});

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '');
const list = (v: unknown) =>
  Array.isArray(v) ? v.slice(0, 10).map(x => String(x).slice(0, 120)) : [];

/** Keep only the fields the simulation uses, with size caps (no prompt stuffing). */
function sanitize(p: any): Profile | null {
  if (!p || typeof p !== 'object' || p.id === undefined || !str(p.name, 80)) return null;
  return {
    id: String(p.id).slice(0, 64),
    name: str(p.name, 80),
    gender: str(p.gender, 20),
    headline: str(p.headline, 200),
    summary: str(p.summary, 1500),
    lifestyle: str(p.lifestyle, 300),
    interests: list(p.interests),
    values: list(p.values),
    hobbies: list(p.hobbies),
    needs: list(p.needs),
    dealbreakers: list(p.dealbreakers),
    personality: list(p.personality),
  };
}

function isValidEncounter(d: any): boolean {
  return (
    d &&
    weightedTotal(d.breakdown) !== null &&
    Array.isArray(d.conversation) &&
    d.conversation.length >= 6 &&
    d.conversation.every((t: any) => t && (t.agent === 'A' || t.agent === 'B') && typeof t.message === 'string')
  );
}

function fallback(personA: Profile, personB: Profile, reason: string) {
  console.warn(`simulate-date: using profile engine (${reason})`);
  return NextResponse.json({ success: true, data: generateProfileEncounter(personA, personB) });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(`sim:${clientIp(req)}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many dates at once. Try again in a minute.', retryable: true },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }

  const personA = sanitize(body?.personA);
  const personB = sanitize(body?.personB);
  if (!personA || !personB) {
    return NextResponse.json(
      { error: 'Both candidate profiles (with id and name) are required.' },
      { status: 400 },
    );
  }
  if (personA.id === personB.id) {
    return NextResponse.json({ error: 'Cannot simulate a date with the same person.' }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallback(personA, personB, 'GEMINI_API_KEY not set');

  try {
    const prompt = `
You are writing a clearly fictional, light-hearted 6-stage dating conversation between two AI agents, each built only from the public profile summary below.
The agents are not the people themselves: never invent private facts, relationships, scandals or quotes, and keep everything respectful.
Each agent speaks STRICTLY on behalf of their person based only on their real personality, background, values, interests, and lifestyle.

AGENT A represents: ${personA.name}
- Gender: ${personA.gender || 'Not specified'}
- Headline: ${personA.headline || 'Not given'}
- Summary: ${personA.summary || 'Not given'}
- Interests: ${(personA.interests || []).join(', ') || 'Not given'}
- Values: ${(personA.values || []).join(', ') || 'Not given'}
- Lifestyle: ${personA.lifestyle || (personA.hobbies || []).join(', ')}
- Needs: ${(personA.needs || []).join(', ') || 'Not given'}
- Dealbreakers: ${(personA.dealbreakers || []).join(', ') || 'Not given'}

AGENT B represents: ${personB.name}
- Gender: ${personB.gender || 'Not specified'}
- Headline: ${personB.headline || 'Not given'}
- Summary: ${personB.summary || 'Not given'}
- Interests: ${(personB.interests || []).join(', ') || 'Not given'}
- Values: ${(personB.values || []).join(', ') || 'Not given'}
- Lifestyle: ${personB.lifestyle || (personB.hobbies || []).join(', ')}
- Needs: ${(personB.needs || []).join(', ') || 'Not given'}
- Dealbreakers: ${(personB.dealbreakers || []).join(', ') || 'Not given'}

CONVERSATION RULES:
1. Simulate exactly 6 conversational exchanges (turns), exactly 1 exchange per stage:
   - Turn 0 (Stage 01: INTRO): Speaker A introduces themselves and their person's world/passions, and asks an open, warm question. Speaker A DOES NOT know anything about Speaker B beforehand. NEVER claim to have "analyzed your verified profiles".
   - Turn 1 (Stage 02: INTERESTS): Speaker B introduces their person in response, shares what gives them energy outside of work, and asks about Speaker A's rhythm.
   - Turn 2 (Stage 03: VALUES): Speaker A shares what matters deeply to their person (real values from profile) and asks about trust and growth.
   - Turn 3 (Stage 04: LIFESTYLE): Speaker B discusses daily routines, how they recharge, and what they need in a supportive partner.
   - Turn 4 (Stage 05: FUTURE & DEALBREAKERS): Speaker A shares perspectives on real dealbreakers (from profile) and how they handle disagreements.
   - Turn 5 (Stage 06: DECISION & VERDICT): Speaker B reflects on the conversation, gives an honest mutual verdict, and suggests a specific first date activity.
2. ABSOLUTELY NO TEMPLATE JARGON:
   - Do NOT say "analyzed your verified profiles" or "internal compatibility algorithms".
   - Do NOT use unnatural buzzwords like "sovereign boundaries", "craft devotion", or "status games" unless specifically stated in profile data.
   - Tone must feel like a genuine, intelligent, charming, and specific first date dialogue between two real adults.
3. Every message MUST be complete, natural, and end with proper punctuation (. ! ?). Never leave a sentence unfinished.
4. For each turn, include an agent thought ("thought") explaining the strategic internal evaluation before speaking.
5. Score each of the four factors (values, interests, lifestyle, needs) honestly from 0 to 100. Use the full range: weak overlap is below 50. The total is calculated from them (30/25/25/20), so the verdict in Turn 5 must match those scores.
   - Sparks, tensions and factor labels must be specific to these two people. Never reuse the example wording below.
6. Where a detail says "Not given", do not make one up: leave it out or have the agent say it does not know yet.
7. Return ONLY a single raw JSON object with NO markdown formatting, NO backticks.

SCHEMA:
{
  "matchReason": "2 sentences explaining the genuine dynamic and chemistry between both individuals.",
  "breakdown": {
    "values": { "score": 82, "label": "Strong alignment on principles" },
    "interests": { "score": 80, "label": "Shared creative focus" },
    "lifestyle": { "score": 85, "label": "Balanced daily rhythms" },
    "needs": { "score": 78, "label": "Mutually supportive" }
  },
  "sparks": [
    "Genuine mutual respect for independent projects and ambition",
    "Shared curiosity and love for learning without superficial pretense",
    "Direct, transparent communication and emotional maturity"
  ],
  "tensions": [
    "One concrete difference taken from their two profiles",
    "A dealbreaker of one person that the other might trigger"
  ],
  "conversation": [
    { "agent": "A", "name": "${personA.name}", "thought": "...", "message": "..." },
    { "agent": "B", "name": "${personB.name}", "thought": "...", "message": "..." },
    { "agent": "A", "name": "${personA.name}", "thought": "...", "message": "..." },
    { "agent": "B", "name": "${personB.name}", "thought": "...", "message": "..." },
    { "agent": "A", "name": "${personA.name}", "thought": "...", "message": "..." },
    { "agent": "B", "name": "${personB.name}", "thought": "...", "message": "..." }
  ]
}
`;

    const models = (process.env.GEMINI_MODELS || '').split(',').map(m => m.trim()).filter(Boolean);
    const candidateModels = models.length ? models : DEFAULT_MODELS;
    const genAI = new GoogleGenerativeAI(apiKey);
    const deadline = Date.now() + LLM_BUDGET_MS;

    let parsed: any = null;
    let usedModel = '';
    let queue = candidateModels;
    let retry: string[] = [];
    for (let round = 0; queue.length && !parsed && round <= RETRY_PAUSES_MS.length; round++, queue = retry) {
      if (round > 0) {
        const wait = RETRY_PAUSES_MS[round - 1];
        if (deadline - Date.now() < wait + 4000) break; // no time left for a full answer
        await pause(wait, req.signal);
      }
      retry = [];
      for (const modelName of queue) {
        if (req.signal.aborted) break; // the visitor left: stop spending quota
        const remaining = deadline - Date.now();
        if (remaining < 2000) break;
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const model = genAI.getGenerativeModel({
            model: modelName,
            generationConfig: { maxOutputTokens: 4096, temperature: 0.7, responseMimeType: 'application/json' },
          });
          const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('timeout')), remaining);
          });
          const text = await Promise.race([model.generateContent(prompt, { timeout: remaining, signal: req.signal }).then(r => r.response.text()), timeout]);
          const json = text.replace(/```(json)?/g, '').match(/\{[\s\S]*\}/)?.[0];
          const candidate = json ? JSON.parse(json) : null;
          if (isValidEncounter(candidate)) {
            parsed = candidate;
            usedModel = modelName;
            break;
          }
          console.warn(`simulate-date: ${modelName} returned an invalid shape`);
        } catch (err: any) {
          console.warn(`simulate-date: ${modelName} failed: ${err?.message}`);
          if (isTemporary(err)) retry.push(modelName);
        } finally {
          clearTimeout(timer);
        }
      }
    }

    if (!parsed) return fallback(personA, personB, 'all models failed or timed out');

    parsed.compatibilityScore = weightedTotal(parsed.breakdown);
    parsed.conversation = parsed.conversation.slice(0, 6).map((turn: any) => {
      let msg = String(turn.message).trim();
      if (!/[.!?]$/.test(msg)) {
        const lastPunct = Math.max(msg.lastIndexOf('.'), msg.lastIndexOf('!'), msg.lastIndexOf('?'));
        msg = lastPunct > 25 ? msg.slice(0, lastPunct + 1) : `${msg}.`;
      }
      return { ...turn, message: msg };
    });
    parsed.source = 'llm';
    parsed.model = usedModel;

    return NextResponse.json({ success: true, data: parsed });
  } catch (err: any) {
    console.error('simulate-date error:', err);
    return fallback(personA, personB, err?.message || 'unexpected error');
  }
}
