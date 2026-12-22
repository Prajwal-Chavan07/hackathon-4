# ClassRescue

Timetable disruption resolver built for **AIgnite 2026 (ACES, Dept. of Computer Engineering, JSPM's RSCOE, Pune)**.

ClassRescue is a static, client-side React + Vite single-page app with zero backend and zero database. Coordinators enter disruptions in everyday language, see which classes are affected, get a clash-free minimum-change fix with plain-English reasons, watch the timetable update live (with yellow `"was ..."` highlights and red cancelled rows), and copy a ready-to-send WhatsApp student notice.

---

## Quick Start

```bash
npm install
npm run dev      # starts local dev server on port 3000
npm test         # runs unit & randomized property tests
npm run lint     # TypeScript type-check (no emit)
npm run build    # outputs static files to dist/
```

---

## Deploy as Static Files

`npm run build` outputs a pure static bundle in `dist/` with no server required:

- **Netlify**: Push this repo to GitHub and import it on Netlify — `netlify.toml` and `public/_redirects` are already included (Node 22, build `npm run build`, publish `dist`). Or run `npm run build` and drag-and-drop `dist/` into Netlify Drop.
- **Vercel**: Import the repo with Framework Preset `Vite`, build command `npm run build`, output directory `dist`.
- **GitHub Pages**: Build with `npx vite build --base=/<repo-name>/` and publish `dist/` using `gh-pages` or GitHub Actions.
- **Docker**: Build and run the included multi-stage `Dockerfile` (Node 22 → Nginx) or `docker-compose.yml`:
  ```bash
  docker compose up -d --build
  # or:
  docker build -t classrescue .
  docker run -d -p 8080:80 --name classrescue classrescue
  ```
  Then open `http://localhost:8080`.

---

## Architecture

- **`src/data/timetableConfig.json`** — Single source of truth for slots, faculty, classrooms/labs, free periods, and initial sessions. Edit this JSON to customize for another department or day.
- **`src/engine/types.ts`** — Shared TypeScript interfaces.
- **`src/engine/scheduler.ts`** — Pure, DOM-free deterministic scheduling engine:
  - Availability computation (`freePeriods ∪ originallyScheduledSlots`, minus active disruptions).
  - Independent validator (`validateTimetable`) checking teacher clashes, class clashes, room clashes, resource availability, and lab/lecture room type matching.
  - Branch-and-bound DFS backtracking solver optimizing **fewest cancelled classes first**, then **lowest change cost** (`slot change = 1000`, `teacher change = 100 + load × 5`, `room change = 10`).
  - Cumulative re-validation that detects and explicitly reports when an earlier fix is invalidated by a later disruption.
  - WhatsApp-style student notice generator grouped by class.
- **`src/engine/parser.ts`** — Pure rule-based natural-language parser handling honorifics (`sir`, `madam`, `mam`, `prof`, `dr`), case differences, varied phrasings, explicit time interpretations, and clarifying questions when information is missing or ambiguous.
- **`src/engine/llmParser.ts`** — Optional browser-only OpenAI-compatible extractor (`{ entities, from, to }`) configured via **Settings**. Strictly validates returned entities/slots against `timetableConfig.json` and automatically falls back to the rule-based parser on missing key, error, or invalid output.
- **`src/engine/__tests__/scheduler.test.ts`** — Unit tests for phrasing equivalence, accumulated disruptions, earlier-fix invalidation, unsolvable cases, clarifying questions, and a 250-trial randomized property test.
- **`src/components/`** — `TimetableBoard.tsx` (Schedule timeline + Table view), `ResultPanel.tsx` (4-section output & Copy button), and `SettingsModal.tsx`.

---

## Time & Phrasing Interpretation Rules

Slots are indexed by start hour: `10` (`10-11`), `11` (`11-12`), `12` (`12-1`).

| Input phrasing | Interpreted slots | Rule |
| --- | --- | --- |
| `"after 11"`, `"post 11"`, `"11 onwards"` | `11-12`, `12-1` | Unavailable from the 11-12 slot onwards |
| `"till 12"`, `"until 12"`, `"before 12"` | `10-11`, `11-12` | Unavailable up to 12:00 |
| `"from 11 to 12"`, `"11-12"`, `"at 11"` | `11-12` | Single slot starting at 11 |
| `"from 11 to 1"` | `11-12`, `12-1` | Hour range mapped to slots 11 and 12 |
| `"today"`, `"all day"`, `"full day"` | `10-11`, `11-12`, `12-1` | All slots in today's schedule |
| `"Patil is absent"` (no time) | Clarifying question | Never guesses missing time |
| `"something is wrong"` | Clarifying question | Never guesses missing entity or time |

---

## 3-Message Demo Script for Judges

1. **`Patil sir is on leave after 11`**
   - Shows `11-12` SY-B DSA reassigned from **Patil** to **Deshmukh** (lowest load: 0 classes vs Joshi's 1). SY-A DSA at `10-11` stays untouched. Badge reads **Verified: no clashes**.
2. **`Lab 2 PCs are down today`**
   - Keeps the Patil fix intact while moving SY-A DBMS Lab from `11-12` **Lab 2** to `12-1` **Lab 1** with **Kulkarni** (never placing a lab in a classroom). Notice includes `"was 11-12"` and Copy button.
3. **`Deshmukh sir is absent today`**
   - Explicitly flags: *"Earlier fix for SY-B DSA is no longer valid because Deshmukh is unavailable (10-1)."* Automatically repairs SY-B DSA to **Kulkarni** (or **Joshi** if run without step 2) in Room 302 at `11-12` — both have load 1, zero clashes.

---

## Known Limitations

- **Single-day, 3-slot sample window** (`10-11`, `11-12`, `12-1`) in `timetableConfig.json` — extending to a full day or multi-day week only requires adding entries to the JSON config, though large timetables may benefit from tighter pruning.
- **No subject-expertise matrix** — any available faculty member in `timetableConfig.json` is treated as eligible to cover any subject.
- **Browser-side optional LLM calls** — endpoints without permissive CORS headers will fall back cleanly to the built-in rule-based parser.
- **No persistence across page refreshes** — timetable state resets on reload (only optional LLM settings persist in `localStorage`).
