# A-Z Roofing Solutions — talking website

One-page site for A-Z Roofing Solutions (Corsicana, TX) with a live Retell
voice agent embedded. Visitors can talk to "Rae", ask about metal, shingle,
flat-roof and storm-damage work, and have her book a free roof inspection
straight onto the Cal.com calendar.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open <http://localhost:5174>.

Build for production with `npm run build` (output goes to `dist/`).

## What's wired up

| Piece | Value |
| --- | --- |
| Retell agent | `agent_a1428a4f194115382a06cbca3f` ("A-Z Roofing Solutions - Rae") |
| Retell LLM | `llm_ff2e3023528f44e342213391c98d` (gpt-4.1, voice `11labs-Kate`) |
| Booking | Cal.com event type `6526761` — 30 min, real availability, America/Chicago |
| Phone | (903) 871-0043 local, (888) 528-8998 toll-free, click-to-call throughout |
| Hours | Mon–Thu 8 AM–5 PM, Fri–Sun closed (per the Google Business listing) |
| Booking page | `/book.html` — Cal.com inline embed, same event type as the agent |

Two pages: `index.html` (marketing) and `book.html` (booking). Both share
`src/styles.css` and `src/voice.js`, so the voice agent and the design system
live in one place. `vite.config.js` registers both as build entry points.

The agent has three tools: `check_availability`, `book_appointment` (both
Retell's native Cal.com integrations) and `end_call`. It is told never to quote
a price — A-Z does not publish them — and to offer the free inspection once
rather than pushing it.

The voice agent is built on Retell's official `retell-client-js-sdk`. Clicking
"Talk to us" runs a microphone preflight, calls `POST /v2/create-web-call` with
the **public** key, then connects with the returned access token. If there is no
microphone, permission is denied, or the page is not on HTTPS, the site shows a
friendly notice with the phone number instead of throwing.

The SDK (~536 kB) is code-split and only fetched when a visitor is actually
invited to talk, so the initial page load stays at ~6.5 kB of JavaScript.

A rotating invitation appears 5 seconds after load, stays 5 seconds, hides for
5 seconds, then cycles to the next message. It stops for good once someone
starts a call or dismisses it, and pauses while the tab is in the background.

## Hours — one thing to confirm

The site now shows **Monday–Thursday 8 AM–5 PM, Friday–Sunday closed**, which
is what the Google Business listing says. An earlier build had Monday–Friday.
If Friday really is a working day, change the three places in `index.html`
(the `hours-row` block, the `openingHoursSpecification` in the JSON-LD, and
the sample-call transcript) and skip the script below.

The voice agent's prompt was written under the old Monday–Friday assumption
and lives on Retell's servers, not in this repo, so it needs correcting too:

```bash
node --env-file=.env scripts/sync-agent-hours.mjs          # show what changes
node --env-file=.env scripts/sync-agent-hours.mjs --write  # apply it
```

It reads the live prompt, rewrites only the hours sentences, and prints a
diff before touching anything.

## Who it is aimed at

Homeowners. The page leads with shingle roofs, hail and storm damage, leaks
and insurance claims, and every photograph is of a house or a residential job.
Commercial, industrial and multi-family work is real and still mentioned — one
line under the services grid, and a paragraph in the voice agent's prompt it
only uses if the caller has a business or a rental — but it does not lead.

## The look

Deep navy, clean white, and the red off the A-Z logo reserved for the things
you click. Navy is what roofing and insurance brands use because it reads
established and safe; the red keeps it theirs. Navy bands (hero, the
phone-line section, the closing CTA, the footer) carry a faint roof-pitch
chevron texture; everything else is white cards on a cool off-white.

All type colours clear WCAG AA — the lowest pair on the page is 5.21:1.

Nothing floats behind the content. There is no ambient shader, film grain or
cursor effect: an earlier build had a fixed WebGL layer that showed straight
through every translucent panel, which is what made the page look broken.

**Nothing is ever upscaled.** Every photo A-Z has is 400x300 except the wide
roof banner, so the hero puts type on solid navy with that one 1920px banner
as a full-width strip beneath it, and the 400px photos are only ever used in
card and gallery cells narrower than 400px.

Animation never gates visibility. The headline, the scroll reveals and the
call transcript all start hidden and are revealed by script — so each one has
a timeout that forces it visible with the transition switched off, **and
pauses the anime.js timeline before it does**. A frozen timeline is not dead:
when frames start arriving again it carries on writing interpolated values
straight over the rescue, which is what left the first headline word stranded
at a fifth opacity and pushed out of its line.

## Images

Every photograph on the page is A-Z Roofing's own, pulled from
a-zroofingsolutions.com into `public/img/`. Nothing is generated or stock.

The Gemini key in `.env` returns `429 Too Many Requests` on every image model
(`gemini-2.5-flash-image`, `gemini-3.1-flash-*`, `gemini-3-pro-image`), so no
imagery was generated. If that quota is ever topped up, a proper
hero-resolution photograph of a Texas house with a new shingle roof is the one
asset worth generating — everything else is covered by real work photos.

The Google Maps embed sits over a real fallback showing the address and a link
out to Maps, so a blocked iframe leaves useful content rather than a grey box.
The fallback is only hidden once the iframe actually fires `load`, because a
loading iframe paints transparent and the two used to overlap.

## Opening it without a server

`vite.config.js` sets `base: './'` and the internal links are relative, so
after `npm run build` you can double-click `dist/index.html` and it works off
disk. **The files in the project root will not** — `index.html` there points
at `/src/styles.css`, which only resolves when something is serving the
folder. If the page ever looks completely unstyled, that is why: run
`npm run dev`, or open `dist/index.html` instead.

## Keys

`.env` is gitignored and holds the secret keys (Retell API key, Cal.com key,
Gemini key). Nothing reads it at runtime — those keys were only used to create
the agent and read the calendar during setup.

The Retell **public** key and agent ID are in `src/voice.js` on purpose. Public
keys are designed to be exposed in frontend code; they can only start a web call
for an agent on their own account.

> **Note on the public key.** The key supplied at setup
> (`public_key_fad582d84f59311994df7`) belongs to a different Retell account
> from the API key, and returns `agent not found` for this agent. The key wired
> into `src/voice.js` is the one on the same account as the agent. If the agent
> is ever rebuilt under the other account, swap that one line.

## Deploying to Vercel (no command line)

1. Put this folder on GitHub — GitHub Desktop, or "Add file → Upload files" on a
   new empty repo. Do **not** upload `.env` (`.gitignore` already excludes it).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. Vercel detects Vite automatically. Confirm:
   - Build command `npm run build`
   - Output directory `dist`
   - No environment variables needed.
4. Click **Deploy**.
5. Add the custom domain under **Settings → Domains**.

### After deploying — required

Add the live domain to the Retell public key's allowed domains, or the voice
agent will not connect from production:

Retell dashboard → **Keys** → the public key → add your Vercel domain
(e.g. `az-roofing.vercel.app`) and the custom domain. Keep `localhost` there for
local testing.

## Notes

- Voice needs HTTPS. Vercel provides it; `localhost` is also treated as secure.
- The Retell account's credit balance must be topped up before web calls will
  connect — an exhausted balance returns `402` and the site falls back to its
  "call us instead" notice.
- The Cal.com booking page still shows the account's own profile name and
  "30 min meeting". Rename the profile and the event type in Cal.com settings
  so callers see A-Z Roofing and "Free roof inspection" instead.
