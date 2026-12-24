# PM Execution Studio

Build a clean, modern personal Product Manager Execution OS & Portfolio Tracker web app using React, Tailwind CSS, and Supabase. In fact I would like if the UI can look a bit artistic yet professional

CORE PAGES & NAVIGATION:
1. "Execution Command Center" (Main Dashboard):
   - Top KPI strip: Overall Readiness %, Verified SQL Problems Solved (synced daily), GitHub Commits This Week, and Shipped Portfolio Artifacts (X/6).
   - Phase & Parallel Lane Filter: Filter tasks by Phase (Phase 1: Foundation & App #1, Phase 2: AI Evals & Teardowns, Phase 3: SQL & Telemetry, Phase 4: Final Loops) and Parallel Lanes (Build, Tech/Data, Brand/Outreach).
   - Task Cards with "Checks & Balances":
     * Automated Tasks (SQL practice, GitHub commits) show a "Sync Verification" badge (Synced via HackerRank / GitHub API) and CANNOT be manually toggled without a verified log or fallback proof URL.
     * Manual Deliverable Tasks (PRDs, Figma Teardowns, AI Evals) require pasting a valid Proof URL (GitHub/Figma/Notion/Loom) + a short takeaway note before the "Mark Complete" button unlocks.

2. "Task Drill-Down Drawer":
   - Clicking any task opens a right-side slide-over drawer showing:
     * Clear step-by-step "What Exactly Needs to Be Done" checklist.
     * Acceptance Criteria (what "Good" looks like for Google/Microsoft PM recruiters).
     * Proof Submission / Live Sync history log.
     * Highlighted PM Jargon chips inside the instructions—clicking any chip opens its plain-English definition and real interview example.

3. "PM Jargon & Frameworks Glossary":
   - Searchable, filterable glossary pre-populated with 20 essential PM & AI terms: RICE, MoSCoW, JTBD, CIRCLES, North Star Metric, Guardrail Metrics, Novelty Effect, Painted Door Test, Wizard of Oz MVP, One-Way vs. Two-Way Doors, Flattening Retention Curve, Pre-Mortem, Cohort Analysis, RAG, LLM-as-a-Judge, Golden Dataset, Hallucination Rate, Context Window, Latency vs. Accuracy Trade-off, and PRD Acceptance Criteria.
   - Include an "Add New Term" form so I can log new jargon from reels and mock interviews.

Seed the database with the 4-phase Google/Microsoft Technical PM roadmap tasks so the app is immediately usable on first load. Use a crisp light/dark slate aesthetic with generous whitespace and zero cluttered borders.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e12cc649-f902-4c7e-8e0f-e24351df7229).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
