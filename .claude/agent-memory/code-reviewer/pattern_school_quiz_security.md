---
name: School Quiz Security Architecture
description: School service quiz system is 100% client-side — all answers, XP, progress, and certificates live in localStorage with zero server-side validation
type: project
---

The school service (school/) has a fundamental architecture decision: all quiz correctness logic, XP accumulation, streak tracking, and certificate issuance runs entirely in the browser with localStorage as the only persistence layer. There is no quiz submission endpoint, no server-side score verification, and no deduplication of XP events on the backend.

**Key facts:**
- `correctIndex` is shipped in the JS bundle for every question in every module
- `gamification.ts` reads/writes `u2algo_school_gamification` in localStorage; no server call
- `certification.ts` reads/writes `u2algo_school_certificates` + `u2algo_school_progress` in localStorage; no server call
- No `onComplete` handler in any module PageClient.tsx calls addXP or recordQuizCompletion
- `candle-quiz/page.tsx` onComplete only calls console.log — XP intentionally not awarded there yet
- The timer is a setInterval in QuizEngine.tsx — purely client-side, no server timestamp anchor
- Streak multiplier (up to 3x) is read from the same tamper-able localStorage key
- Certificate student name defaults to "U2Algo Student" if not provided — module PageClients pass no name

**Why this is acceptable for current state:**
The school XP/certificates are decorative (not tied to financial rewards, plan upgrades, or u2Coin). The platform currently shows planCode gating via the .NET backend JWT — school progress does not unlock premium features.

**When this becomes a problem:**
If school XP is ever linked to u2Coin rewards, plan upgrades, leaderboard rankings, or premium feature unlocks, the entire system becomes a trivial farming target.

**How to apply:** Flag any future feature that tries to link school XP/certificates to financial or access rewards — at that point a backend quiz submission endpoint with server-side scoring is mandatory.
