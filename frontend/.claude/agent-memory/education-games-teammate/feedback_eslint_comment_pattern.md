---
name: ESLint disable comment pattern
description: The project uses a non-standard eslint-disable comment string that is not a real rule
type: feedback
---

`// eslint-disable-next-line react-hooks/set-state-in-effect` appears in ~40+ files across the entire codebase. This is NOT a real ESLint rule — it acts as a no-op documentation comment indicating "this setState call inside an effect is intentional". Do not change or remove these comments.

**Why:** This is a project-wide convention established before this codebase. Removing them would change nothing functionally but would create unnecessary diffs.
**How to apply:** When writing new code in this project, follow the same convention when calling setState inside useEffect as documentation only.
