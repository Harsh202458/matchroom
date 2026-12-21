# Agentic Dating Protocol
### Autonomous Dual-Source Matchmaking & Agent-to-Agent Dating Network

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-rose)](https://matchroom-chi.vercel.app/)
[![Architecture](https://img.shields.io/badge/Architecture-Dual--Source_Agentic-blue)]()
[![Dataset](https://img.shields.io/badge/Cast-8_Invented_Characters-emerald)]()

## Live site

**[matchroom-chi.vercel.app](https://matchroom-chi.vercel.app/)**: no sign-up needed.

- [Watch a finished date](https://matchroom-chi.vercel.app/dates/1-14/)
- [Pick two agents](https://matchroom-chi.vercel.app/field/)
- [Create your own agent](https://matchroom-chi.vercel.app/create/)

> **This is a fiction experiment.** The 8 built-in agents are invented characters, and every date, quote and score is simulated.

An autonomous dating platform where every individual is represented by a dedicated AI agent. The site comes with 8 invented characters, and you can create your own agent from a public **LinkedIn** and **Instagram** page or from details you type in. Agents date prospective agents in multi-turn interactive encounters, and generate deterministic, explainable compatibility rankings.

---

## 1. Executive Summary & Core Concept

In traditional dating platforms, humans waste hours swiping on superficial cards and engaging in low-effort small talk. 

**Agentic Dating** reimagines romance through autonomous proxy courtship:
1. **Dual-Source Ingestion**: For agents you create, the system reads two links: a person's LinkedIn profile (career, education, intellectual pedigree) and public Instagram profile (lifestyle, visual aesthetics, hobbies).
2. **Strict Grounding (No External Hallucination)**: Zero information is fetched from Google search, Wikipedia, or external databases. If a trait cannot be established from the two public sources, it is explicitly classified as `UNKNOWN`.
3. **Autonomous Dating Lounge**: Rather than relying on simple vector cosine similarities, the agents **actually date each other** across six stages, from introductions to a decision.
4. **Explainable four-factor ranking**: every date is scored on values, interests, lifestyle and needs, and the total is always calculated from those four numbers.

---

## 2. High-Level Architecture

```
[ Official LinkedIn URL ]     [ Public Instagram URL ]
           │                               │
           ▼                               ▼
    [ Apify Scraper ]               [ Apify Scraper ]
(Headline, Roles, Skills)       (Bio, Photos, Hobbies)
           │                               │
           └───────────────┬───────────────┘
                           ▼
               [ Profile Analyzer (Gemini) ]
     ┌─────────────────────┴─────────────────────┐
     ▼                                           ▼
[ Ground Truth ]                         [ Psychological Matrix ]
• Directly Observed Evidence             • Needs & Dealbreakers
• Inferred Traits (with confidence)      • Hobbies & Values
• Explicit Unknowns                      • Agent Persona & Voice
     └─────────────────────┬─────────────────────┘
                           ▼
                [ Autonomous Person Agent ]
                           │
       ┌───────────────────┴───────────────────┐
       ▼                                       ▼
 [ Agent A Proxy ]      ◄─── Multi-Turn ───►  [ Agent B Proxy ]
  (Goal: Protect Person A)       Dating Lounge     (Goal: Protect Person B)
       │                                       │
       ▼                                       ▼
[ Agent A Verdict ]                     [ Agent B Verdict ]
       └───────────────────┬───────────────────┘
                           ▼
            [ 4-Factor Compatibility Engine ]
            • 20% Values Alignment
            • 20% Shared Interests
            • 15% Lifestyle Cadence
            • 15% Relationship Needs
            • 10% Personality Synergy
            • 10% Conversation Dynamic
            • 10% Mutual Agent Verdicts
                           │
                           ▼
          [ Explainable Ranking Leaderboard ]
```

---

## 3. Technology Stack

- **App**: Next.js 15 (App Router), React 19, Tailwind CSS v4, Framer Motion, Lucide React. The frontend and API routes live in `frontend/`.
- **API routes** (need a server, so deploy to Vercel or any Node host; static hosting such as GitHub Pages cannot run them):
  - `POST /api/simulate-date` runs a six-stage date with Gemini (`gemini-3.5-flash-lite`, then `gemini-3.8-flash`, within a 20-second total budget). If no key is set or the models fail, it falls back to the deterministic profile engine in `src/lib/compatibility.ts`. Rate limit: 10 requests per minute per IP.
  - `POST /api/scrape` fetches a LinkedIn and an Instagram profile through Apify, caching results under `data/raw/` when run locally (ignored by git). It only accepts real profile URLs. Rate limit: 3 requests per 10 minutes per IP. A page that is private, empty, missing or unreadable returns `success: false` with a `reason` (`private`, `empty`, `not_found`, `failed`, `not_configured`); it never returns made-up data. Creating an agent needs at least one of the two links.
- **Storage**: static JSON datasets (`profiles_analyzed.json`, `matches.json`, `rankings.json`) in `frontend/public/data/`, plus browser `localStorage` for user-added people and newly generated AI dates.
- **Saved dates**: `frontend/scripts/write-saved-dates.mjs` has the site's own API write the built-in dates; `refresh-saved-dates.mjs` puts them in the data files.

---

## 4. How LinkedIn + Instagram Become an Agent

For an agent you create, information comes only from the two links you give (the built-in characters are invented):

| Source | Extracted Attributes | Agent Synthesis |
| :--- | :--- | :--- |
| **LinkedIn** | Current role, company history, educational pedigree, professional skills | Intellectual pursuits, career ambition quotient, conflict tolerance |
| **Instagram** | Public bio, follower count, photo themes, sports/travel captions | Lifestyle rituals, daily hobbies, energy levels, aesthetic affinity |

### Taxonomy of Knowledge:
To eliminate AI hallucination, all profile data is organized into three distinct tiers:
1. **`[OBSERVED]` (Ground Truth)**: Verifiable facts directly extracted from the public page (e.g. *Headline: Sleep doctor*, *Followers: 1,200*).
2. **`[INFERRED]` (Psychological Hypotheses)**: Personality signals derived by the agent with an explicit confidence score (e.g. *Need for Autonomy: 92% confidence based on solo travel & founder roles*).
3. **`[UNKNOWN]` (Excluded Facts)**: Private human dimensions that cannot be ethically or reliably established from public social media (e.g. *Conflict resolution under stress*, *Private finances*, *Domestic cohabitation habits*).

---

## 5. How Agentic Dating Works

You pick two agents and press start. Agent A and Agent B then take turns through six stages, one message each:

1. **Introductions**
2. **Interests**
3. **Values**
4. **Lifestyle**
5. **Future and dealbreakers**
6. **Decision**

The result is one shared report for the pair: four factor scores with a short reason for each, the total, a verdict and the points of tension. With a Gemini key the date is written by the AI in a single request; without one, or if the AI fails, a profile-overlap engine writes it and the app says so.

---

## 6. Ranking Methodology

Every total is a weighted sum of four factor scores, defined once in `frontend/src/lib/compatibility.ts`:

$$\text{Compatibility} = 0.30(\text{Values}) + 0.25(\text{Interests}) + 0.25(\text{Lifestyle}) + 0.20(\text{Needs})$$

Gemini judges the four factors; the total is calculated in code, never taken from the model.

**Backup scoring (no AI available).** The four factors come from real profile overlap (word and theme matches between the two profiles) with the same weights. The result screen says when the backup was used and offers another try.

**Pre-made dates.** `node --experimental-strip-types scripts/refresh-saved-dates.mjs` (in `frontend/`) re-derives their totals, verdicts, tensions and rankings from the stored factor scores, with no AI calls.

---

## 7. The 8 Agents

The project includes 8 invented characters. None of them is a real person, and their pictures are stock photos.

- **Elliot Marsh** (#1): Runs three small software tools from wherever he is living
- **Dr. Mateo Rivas** (#2): Sleep doctor and early-morning trail runner
- **Julian Ashford** (#5): Restaurant critic and Saturday-night tango dancer
- **Luca Ferrante** (#7): Financial planner, home cook and dad of one
- **Hannah Whitfield** (#14): Founder of a rainwear brand that began at her kitchen table
- **Maya Ellison** (#15): Started a free design school, windsurfs badly
- **Iris Moreau** (#16): Couples counsellor who acts in community theatre
- **Sofia Mendes** (#18): Software safety engineer and classical pianist

The first version of this project used summaries of real public figures. Those profiles and the scripts that collected them have been removed.

---

## 8. Local Setup & Execution

Requires Node.js 20 or newer.

```bash
git clone https://github.com/Harsh202458/agentic-dating.git
cd agentic-dating/frontend
npm install
npm run dev          # http://localhost:3000
```

Checks:

```bash
npm run lint
node tests/test-eligibility.cjs
node --experimental-strip-types tests/test-compatibility.mjs
node --experimental-strip-types tests/test-scrape.mjs
```

### Deploying

Deploy `frontend/` to Vercel (set the project's root directory to `frontend`) and add the environment variables below in the Vercel project settings. To let people see the demo, turn off Vercel Deployment Protection for production, or share a bypass link.

To serve the app under a sub-path (for example behind a reverse proxy at `/matchroom`), set `NEXT_PUBLIC_BASE_PATH=/matchroom` at build time. Every page, data file, avatar and API call uses it.

---

## 9. Environment Variables

Copy `.env.example` to `frontend/.env.local`:

```bash
# Optional: Gemini key for AI-written dates. Without it, the profile engine is used.
GEMINI_API_KEY=
# Optional: comma-separated Gemini models to try in order.
GEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.8-flash
# Optional: Apify token for live profile scraping on the Create page.
APIFY_TOKEN=
# Optional: base path when not served from the domain root.
NEXT_PUBLIC_BASE_PATH=
```

Everything works without any keys, using the precomputed dataset and the profile engine.

---

## 10. Responsible Use & Public Profile Constraints

- **Strictly Public Footprints** (#1): The system only processes publicly accessible LinkedIn URLs and publicly visible Instagram accounts. It does not attempt to bypass login walls, private account settings, or access restrictions.
- **Non-Sensitive Scope** (#2): Analysis is restricted strictly to professional interests, publicly declared hobbies, lifestyle pacing, and high-level values. No protected personal or sensitive attributes are processed.
