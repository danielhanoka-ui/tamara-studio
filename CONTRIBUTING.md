# Contributing

Working conventions for this codebase. The product plan in `docs/` is the reference for behaviour and copy;
`docs/08-roadmap-backlog.md` holds task IDs and acceptance criteria.

## Before you push

```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm test:rules     # Firestore and Storage security rules (emulators)
pnpm e2e            # Playwright at 360px and desktop, against the emulators
```

CI runs the same checks plus a production build on every pull request to `main` and `develop`.

## Rules

1. **Contracts.** `src/core/schemas` defines every document shape. Server code reads and writes Firestore only
   through `src/core/data`. A new query or field goes there, with a test. Changing an existing schema is called
   out in the pull request.
2. **The browser never touches Firestore on public pages.** Public reads and writes go through server components
   or `/api` routes. Only the admin area uses the client SDK.
3. **RTL.** Logical CSS properties only (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`).
   Never `ml-*`, `mr-*`, `left-*`, `right-*`, `text-left`, `text-right`. Wrap numbers, prices, phone numbers,
   Latin text and inquiry codes in `<bdi>`.
4. **Design contract.** `docs/02-brand-design-system.md` is binding for every screen;
   `docs/design/00-design-template.md` is the detailed component reference. Use role utilities on grounds
   (`text-fg`, `text-fg-2`, `border-line`, `bg-raised`, `bg-action`, `border-outline`, `text-error`) and ink
   utilities only where a fixed ink is meant (`bg-paper`, `bg-burgundy`, `bg-rose`, `text-seal`). Grounds come
   from `<Band ground="…">`. No hex values, shadows, gradients, blur, radius above 2px (swatches and the seal
   excepted), uppercase or letter-spacing. The guard tests (`src/components/ui/guard.test.ts`,
   `src/features/guard.test.ts`) enforce this. One primary button, one ornament and one seal per screen; working
   screens (forms, lists, legal pages, the admin) carry no ornament near controls.
5. **Real photographs only for products,** shown as plates. Editorial illustrations live in
   `public/print/illustrations/` and are always labelled "איור". Sample products use the labelled placeholders
   in `public/graphics/sample/`.
6. **Accessibility is part of done:** visible labels, keyboard operable, 48px touch targets, visible focus,
   colour never the only signal, `prefers-reduced-motion` respected.
7. **Copy.** Tamara speaks in the first person; visitors are addressed in the infinitive or plural, never in the
   feminine singular. Short sentences, no exclamation marks. Wording comes from `docs/01` section 1.8 and
   `docs/09` section 9.7.
8. **No personal data in logs.** No names, phone numbers or message text in `console.*`.

## Branches

`main` deploys to production and `develop` to the preview backend (Firebase App Hosting). Work on a feature
branch and open a pull request against `develop`.
