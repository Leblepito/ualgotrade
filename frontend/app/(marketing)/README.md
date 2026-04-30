# `(marketing)` Route Group

Public, SEO-indexable pages that share the marketing chrome (`MarketingNav` + `MarketingFooter`).

## Pages incoming from Phase 2

After Phase 2.5 source port completes:

| URL              | Source            | File                              |
| ---------------- | ----------------- | --------------------------------- |
| `/features`      | `src/p2/marketing.jsx::FeaturesPage`     | `(marketing)/features/page.tsx`         |
| `/how-it-works`  | `src/p2/marketing.jsx::HowItWorksPage`   | `(marketing)/how-it-works/page.tsx`     |
| `/pricing`       | `src/p2/marketing.jsx::PricingPage`      | `(marketing)/pricing/page.tsx`          |
| `/demo`          | `src/p2/marketing.jsx::DemoPage`         | `(marketing)/demo/page.tsx`             |

## Migration safety

Route group is **additive** — until any `page.tsx` exists inside `(marketing)/`, Next.js does not route through this group. Existing `app/features/page.tsx` etc. continue to serve the URL.

When migrating, MOVE the page directory wholesale:
```
git mv app/features app/(marketing)/features
git mv app/how-it-works app/(marketing)/how-it-works
git mv app/pricing app/(marketing)/pricing
git mv app/demo app/(marketing)/demo
```

URL stays the same; file path changes; the `(marketing)/layout.tsx` wraps the page.

## Status

Empty. `layout.tsx` is a stub — passes children through without chrome until `MarketingNav`/`MarketingFooter` arrive in `components/marketing/`.
