<div align="center">

# 🔁 Ganti

**The rota isn't the problem. What happens after someone can't make it is.**

*Shift swaps for Malaysian SME teams: mamak stalls, cafés and retail.*

![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind v4](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)
![Tests](https://img.shields.io/badge/legality_tests-11%2F11_passing-brightgreen)

</div>

---

Ganti is a mobile-first PWA for Malaysian SME shift workers to **swap, give away, or drop shifts**, with a manager approval flow that shows labour-law and overtime-cost warnings before anything is committed.

> 💸 *"Payroll pays reality, not the roster."*

## 📑 Contents

- [What it does](#-what-it-does)
- [The legality engine](#%EF%B8%8F-the-legality-engine)
- [Tech stack](#-tech-stack)
- [Getting started](#-getting-started)
- [Current progress](#-current-progress)
- [Testing](#-testing)
- [Refactoring priorities](#%EF%B8%8F-refactoring-priorities-post-demo-test-driven)
- [UI/UX: known gaps](#-uiux-known-gaps-to-fix)
- [Repo structure](#%EF%B8%8F-repo-structure)
- [Before the demo (Sunday)](#-before-the-demo-sunday)

## ✨ What it does

| Who | What they get |
|---|---|
| 👷 **Workers** | Post a shift they can't make (**Swap** / **Give away** / **Drop**) in ~30 seconds, share it to WhatsApp, and eligible coworkers claim it from a realtime cover board. |
| ⚡ **First tap wins** | The board is locked atomically. Two workers tapping the same shift at once produces exactly one winner (*"You got it!"*) and one loser (*"Too late"*). |
| 🧑‍💼 **Managers** | Approve or reject each swap from a card showing the claimer's week hours before → after, OT cost in RM, and legality findings (missing skills, rest day, 12h-day cap). |
| 📊 **Owners** | Export a payroll CSV reflecting what actually happened: hours moved, OT hours, cost delta per approved swap. |

## ⚖️ The legality engine

A pure, unit-tested TypeScript module (`src/lib/legality/`) based on the **Employment Act 1955 as amended in 2022 (Peninsular Malaysia)**:

- **45h** weekly normal-hours cap (2022 amendment)
- **3-week rolling average** for shift workers
- **RM4,000/month** OT threshold (above it, OT provisions don't apply)
- **OT rate:** HRP = monthly wage ÷ 26 ÷ 8, × 1.5 per OT hour
- **House rules** (labelled as such in the UI): 8h minimum gap between shifts, skill matching

Findings have three severities:

| Severity | Meaning |
|---|---|
| 🛑 `block` | Cannot approve |
| ⚠️ `warn` | Approvable, with cost shown |
| ℹ️ `info` | Informational only |

> [!NOTE]
> Guidance based on the Employment Act 1955 (Peninsular Malaysia). **Not legal advice.**

## 🧱 Tech stack

| Layer | Choice |
|---|---|
| Frontend | Vite + React + TypeScript + Tailwind v4 |
| Backend | Supabase (Postgres, Auth, Realtime, RLS) |
| Atomicity | Postgres RPCs (`claim_swap`, `approve_swap`, `reject_swap`) |
| Testing | Vitest (legality engine) |
| Deploy | Vercel (free tier) |
| Messaging | `wa.me` deep links (no API, no cost) |

## 🚀 Getting started

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # legality engine: 11 tests (T1–T11)
npm run build        # tsc + vite production build
```

Create a `.env` file in the project root:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon/publishable key>
```

### 🎭 Demo personas

Sign in via the persona picker (password: demo-only, see `src/lib/auth.ts`):

| Persona | Role |
|---|---|
| Aina | Worker |
| Logan | Manager |
| Worker B | Worker |
| Worker C | Worker |

## 📈 Current progress

**Core loop complete and deployed. ~85% of the hackathon scope.**

- [x] App shell, Tailwind, demo persona picker → real Supabase auth
- [x] Schema (8 tables), RLS, seed data (org, 7 users, 3 skills, 2-week rota)
- [x] Legality engine: pure TS, 11/11 tests passing
- [x] Atomic RPCs: first-tap-wins claim (with 2h lock expiry), approve, reject
- [x] Worker rota view + hours counter (current week)
- [x] Post-shift flow (Swap / Give / Drop) + WhatsApp share deep link
- [x] Realtime cover board (realtime + 10s polling fallback), server-side eligibility re-check
- [x] Manager dashboard: approval cards with hours before → after, legality findings, OT cost; approve/reject via RPC
- [x] Payroll CSV export (`ganti-payroll-YYYY-MM.csv`)
- [x] Deployed on Vercel, env vars configured, live
- [ ] Two-phone race test on the live URL (the demo money shot)
- [ ] Demo seed tuning: position Worker B at ~42h so the approval card shows 51h → 6h OT ≈ RM73.56
- [ ] Demo rehearsal (script: §13 of `GANTI-CONTEXT.md`)

## 🧪 Testing

### Unit tests ✅

`src/lib/legality/rules.test.ts`: **T1–T11** cover every rule:

- Weekly limit (inclusive at exactly 45h)
- 3-week averaging for shift workers
- OT cost calculation
- RM4k threshold behaviour
- 12h daily block
- Skill-missing block
- Shift-gap warning
- Rest day
- Public holiday

```bash
npm test
```

### End-to-end test plan (manual, on the deployed URL)

The demo-critical path, run as a script with three sign-ins in three browser profiles:

| # | Step | Actor | Expected result |
|:-:|---|---|---|
| 1 | Post Saturday shift as **Give away** | Aina | Shift disappears from her rota; appears on cover board; WhatsApp share button offers prefilled message |
| 2 | Claim the shift | Worker B | *"You got it! Pending manager approval."*; board shows it locked |
| 3 | Claim the same shift | Worker C | *"Too late — someone already took this."* (or no Take button; lock is visible) |
| 4 | Review approval card | Logan | Shows B's name, week hours before → after, legality findings, OT cost if over 45h |
| 5 | Reject with reason | Logan | Post returns to open on the board; B's rota unchanged |
| 6 | Re-claim (B), approve | B, Logan | Shift's `assigned_user_id` moves to B; disappears from Aina's rota; appears in B's |
| 7 | Export payroll CSV | Logan | One row for the approved swap: original = Aina, cover = B, hours moved, OT/cost or blank if not applicable |
| 8 | 🏁 **Race test** (the money shot) | B + C on two phones, simultaneous tap | Exactly one winner; the other sees *"Too late"* |

Between-step checks happen in the Supabase Table Editor (`swap_posts` status transitions, `shifts.assigned_user_id`) and the audit log.

## 🛠️ Refactoring priorities (post-demo, test-driven)

The codebase was written fast for a weekend demo. Refactor against tests, in this order:

1. **Extract a data-access layer.** Supabase queries are inline in hooks/components with hand-rolled snake_case → camelCase mapping (the source of two bugs already). Move mapping into typed, unit-tested mappers per table; components consume domain types only.
   *Gate: existing UI behaviour unchanged.*
2. **Unify the legality engine's inputs.** The engine's `Shift`/`Worker` types are manually assembled in three places (`useRota`, `ApprovalCard`, `payroll.ts`). Extract single `toDomainShift(row)` / `toDomainWorker(row)` functions, unit-test them, and have all call sites use them.
3. **Component decomposition.** `App.tsx` holds session/rota/manager routing in one file. Split into route pages with a real router when time allows; keep the current structure until after the demo.
4. **E2E automation** *(optional)*. The e2e plan above is manual; Playwright could automate the post → claim → approve flow against the live Supabase. Post-demo candidate.

## 🎨 UI/UX: known gaps to fix

Ranked by demo impact:

1. **Claim feedback is a page-level banner.** *"You got it! / Too late"* appears at the top of the board; it should be inline on the tapped card so the winner/loser moment reads instantly on a phone.
2. **No optimistic lock state on the Take button.** While the claim RPC is in flight, others can still tap; the card should flip to *"Claimed by X — pending approval"* the moment the lock lands, not after a refetch.
3. **OT cost is a footnote on the approval card.** For the pitch it should be the headline: big **"RM73.56"** with *"6h overtime"* underneath.
4. **Board cards lack ownership/type badges.** A *"Your post"* badge, and Drop posts should be visually distinct from Give/Swap.
5. **No loading skeletons.** First paint flashes *"Loading…"* text; skeletons stop the perceived jump on slow Wi-Fi.
6. **No toast + retry for worker-side failures.** Claim/RPC errors land in a banner; flaky demo networks need an inline retry.
7. **Accessibility.** The month input and reason field lack labels; the header sign-out tap target is small; no visible focus states on the dark theme.

## 🗂️ Repo structure

```text
src/
├─ App.tsx               # session / rota / manager routing
├─ main.tsx              # entry point
├─ components/           # PostShiftSheet, CoverBoard, ApprovalCard, ManagerDashboard
├─ hooks/                # useRota, useCoverBoard
├─ lib/
│  ├─ supabase.ts        # client (reads .env)
│  ├─ auth.ts            # demo personas
│  ├─ payroll.ts         # CSV builder
│  ├─ whatsapp.ts        # wa.me deep links
│  └─ legality/          # PURE legality engine + tests (config, rules, rules.test)
└─ index.css             # Tailwind v4
```

## 🎬 Before the demo (Sunday)

- [ ] Two-phone race test on the live URL
- [ ] Seed tuning SQL so Worker B sits at 42h pre-claim
- [ ] Verify the Supabase project is awake Sunday morning (free tier pauses)
- [ ] Full rehearsal of the 5-minute script ×3
- [ ] Record a fallback demo video

---

<div align="center">
<sub>Guidance based on the Employment Act 1955 (Peninsular Malaysia). Not legal advice.</sub>
</div>
