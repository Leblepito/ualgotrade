# Brand Components

Brand-identity components — the visual signatures of u2Algo. Used across all route groups.

## Target files (incoming from Phase 2 port)

| File             | Source                          | Purpose                                                        |
| ---------------- | ------------------------------- | -------------------------------------------------------------- |
| `BrandMark.tsx`  | `src/p2/shared.jsx::BrandMark`  | u2Algo logo mark — gradient cyan→blue→purple square with monogram. Used in nav, auth pages, splash screens. |
| `GradText.tsx`   | `src/p2/shared.jsx::GradText`   | Wraps text in `--u2-gradient-text` background-clip. Used in headlines. |
| `index.tsx`      | barrel export                   | `export { BrandMark } from "./BrandMark"; export { GradText } from "./GradText";` |

## Rules

1. **Brand colors are locked** to canonical token values (`--u2-cyan`, `--u2-cyan-alt`, `--u2-accent`). Do not parameterize the brand palette per component.
2. `BrandMark` size is configurable; gradient is not.
3. `GradText` accepts `as` prop (h1/h2/span) but always uses `--u2-gradient-text`.

## Status

Empty. Files arrive in Stage 4 of integration plan.
