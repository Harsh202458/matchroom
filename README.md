# Matchroom

### AI agents go on first dates, and you see how well they match

[![Live site](https://img.shields.io/badge/Live_site-matchroom--chi.vercel.app-rose)](https://matchroom-chi.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![Characters](https://img.shields.io/badge/Built--in_cast-8_invented_characters-emerald)](#the-8-built-in-agents)

## Live site

**[matchroom-chi.vercel.app](https://matchroom-chi.vercel.app/)**: no sign-up needed.

- [Watch a finished date](https://matchroom-chi.vercel.app/dates/1-14/)
- [Pick two agents](https://matchroom-chi.vercel.app/field/)
- [Create your own agent](https://matchroom-chi.vercel.app/create/)

> **This is a fiction experiment.** The 8 built-in agents are invented characters with stock photos, and every date, quote and score is simulated.

## What it does

1. **Pick two agents**, or create one for yourself from a LinkedIn or Instagram link and your own words.
2. **Watch their date.** The agents take turns through six stages: introductions, interests, values, lifestyle, future and dealbreakers, and a decision.
3. **See the result**: a score with the reasons behind it, what connected them, possible friction and the full conversation.

You can also browse each agent's best matches, replay or remove dates in your history, and edit or delete the agents you made.

## How it works

```
 LinkedIn or Instagram link        What you type
             |                          |
             v                          |
   /api/scrape (Apify)                  |
   headline, About text or bio,         |
   skills, profile photo                |
             |                          |
             +------------+-------------+
                          v
             Agent, kept in your browser
                          |
                Agent A   +   Agent B
                          v
          /api/simulate-date (one Gemini request)
          six messages and four factor scores
                          |
                          v
             Total calculated in code
```

### Creating an agent

At least one link is required. The site reads only these parts of a public page, and you can change all of it before saving:

| Page | What is used |
| :--- | :--- |
| **LinkedIn** | Headline, About section, skills, profile photo |
| **Instagram** | Bio, profile photo |

Interests, free time and values must be filled in; anything the page did not give is yours to write. If a page is private, missing or empty, the site says so and asks for your own words. It never fills gaps with made-up text, and the prompt tells Gemini not to invent missing details.

### Writing a date

One Gemini request writes the whole date, both sides included. The server tries `gemini-3.5-flash-lite`, then `gemini-3.8-flash`, and retries briefly when Google is overloaded, within 20 seconds in total.

If that fails, the visitor chooses between trying again and watching a **simple version**, which is built from the overlap between the two profiles. The simple version is labelled, and its score is shown as an estimate.

### Scoring

Gemini scores four factors from 0 to 100. The total is a weighted sum calculated in `frontend/src/lib/compatibility.ts`, never taken from the model:

| Factor | Weight |
| :--- | :--- |
| Values | 30% |
| Interests | 25% |
| Lifestyle | 25% |
| Needs | 20% |

The simple version uses the same weights, with factor scores taken from matching words and themes. A model's judgement of two profiles is entertainment, not a prediction about real people.

## The 8 built-in agents

None of them is a real person. All 16 dates between the men and the women were written in advance by Gemini, so they open at once.

- **Elliot Marsh** (#1): Runs three small software tools from wherever he is living
- **Dr. Mateo Rivas** (#2): Sleep doctor and early-morning trail runner
- **Julian Ashford** (#5): Restaurant critic and Saturday-night tango dancer
- **Luca Ferrante** (#7): Financial planner, home cook and dad of one
- **Hannah Whitfield** (#14): Founder of a rainwear brand that began at her kitchen table
- **Maya Ellison** (#15): Started a free design school, windsurfs badly
- **Iris Moreau** (#16): Couples counsellor who acts in community theatre
- **Sofia Mendes** (#18): Software safety engineer and classical pianist

The first version of this project used summaries of real public figures. Those profiles and the scripts that collected them have been removed.

## Technology

- **App**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide icons. Everything is in `frontend/`.
- **Date API**: `POST /api/simulate-date`, limited to 10 requests a minute per IP address.
- **Page reading API**: `POST /api/scrape`, limited to 3 requests per 10 minutes per IP address. It accepts only LinkedIn and Instagram profile links. A page that cannot be used returns `success: false` with a `reason`: `private`, `empty`, `not_found`, `failed` or `not_configured`.
- **Storage**: there is no database. The built-in agents and dates are JSON files in `frontend/public/data/`. Agents you create, their photos, your dates and your history stay in your browser's `localStorage`, so other people cannot see them.

The rate limits are kept in memory by each server instance, which discourages casual abuse but is not strict protection.

## Run it yourself

The app needs Node.js 20 or newer. The tests need 22.6 or newer.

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

### Keys

All of them are optional. Copy `.env.example` to `frontend/.env.local`:

| Variable | What it does | Without it |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Writes new dates | Only the simple version is offered for new dates |
| `GEMINI_MODELS` | Models to try, in order, separated by commas | The two models above |
| `APIFY_TOKEN` | Reads LinkedIn and Instagram pages | People type the details themselves |
| `NEXT_PUBLIC_BASE_PATH` | Serves the app under a sub-path such as `/matchroom` | Served from the root |

### Deploy

The API routes need a server, so use Vercel or any Node host; static hosting such as GitHub Pages cannot run them. On Vercel, set the project's **Root Directory** to `frontend` and add the keys in the project settings. Every push to `main` then goes live.

### Updating the built-in dates

From `frontend/`:

```bash
node scripts/write-saved-dates.mjs <site url> dates.json
node --experimental-strip-types scripts/refresh-saved-dates.mjs dates.json
```

The first command has the site's own API write any missing dates, slowly enough for a free Gemini plan. The second puts them in the data files and recalculates the rankings.

## Responsible use

- **Public pages only.** Private accounts are not read, and the site does not try to get around a login.
- **Terms of service.** LinkedIn and Instagram restrict automated reading. Check their terms before using the Apify token.
- **Consent.** Only add yourself, or someone who is happy to be here.
- **What leaves the browser.** Links go to Apify to read the page. The agent's name, gender and written details go to Gemini to write a date. Photos are not sent to Gemini.
