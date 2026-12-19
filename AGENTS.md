# AGENTS.md

## Context Pointers

- **Domain Glossary**: Read [`CONTEXT.md`](CONTEXT.md) before designing, naming symbols, writing specs, or drafting tickets. Update it inline the moment a new domain term crystallizes.
- **Architecture Decisions**: Read [`docs/adr/`](docs/adr/) before modifying persistence, authentication, scanner pairing, meta synchronization, or marketplace pipelines.

## Issue Tracker & Spec Publishing

- **Tracker**: GitHub Issues (`gh issue`) is the single authoritative issue tracker. Use the `ready-for-agent` triage label on all published specs and tickets.
- **Specs (`/to-spec`)**: Save the spec to `docs/<feature-slug>-spec.md` and always publish it to GitHub Issues via `gh issue create --label "ready-for-agent" --body-file docs/<feature-slug>-spec.md`.
- **Tickets (`/to-tickets`)**: Publish tracer-bullet tickets in dependency order (blockers first) to GitHub Issues via `gh issue create --label "ready-for-agent"` so every `Blocked by` edge references real GitHub issue numbers (`#NN`), and mirror each ticket locally under `.scratch/<feature-slug>/issues/<NN>-<ticket-slug>.md`.

## Internationalization (i18n) & Static Text Policy

- **Zero Hardcoded Static Text**: ANY and ALL user-facing static texts across both the Next.js Web App (`src/`) and the Companion Scanner Mobile App (`apps/mobile/`)—including headings, labels, buttons, tooltips, placeholders, empty states, toasts, modals, error messages, and `aria-label` attributes—MUST be covered by translation keys in the shared `@ga/contracts` i18n catalog (`en` and `pt-BR`). Never introduce hardcoded English or Portuguese user-facing strings directly in JSX/TSX components.
- **Compile-Time & Test Parity**: Every new or modified translation key MUST be added to both `en` and `pt-BR` dictionaries simultaneously. All changes must pass both TypeScript strict dictionary parity (`tsc --noEmit`) and the automated i18n completeness test suite (`vitest`).
- **Game Nomenclature Boundary**: Per [`CONTEXT.md`](CONTEXT.md) and [`docs/adr/0011-compile-time-typed-i18n-catalog.md`](docs/adr/0011-compile-time-typed-i18n-catalog.md), keep official Grand Archive **Game Nomenclature** (Card names, Elements, Rarities, Deck zones `Main Deck` / `Material Deck` / `Sideboard`, and Finishes `Foil` / `Normal`) in canonical English, while translating all surrounding UI chrome and domain concepts (e.g., *Shortages* → *Cartas Necessárias*, *Hard Shortage* → *Compra Necessária*, *Shared Shortage* → *Revezamento entre Decks*).

## Engineering Directives

Rules are **hard** for all new and modified code. Existing violations are tracked as debt in [`docs/adr/0012-layered-architecture-and-code-limits.md`](docs/adr/0012-layered-architecture-and-code-limits.md) and fixed when the file is touched, never worsened.

### Layering (see ADR 0012)

- **Database access only in `src/db/repositories/*`**: Drizzle/libSQL queries (`drizzle-orm`, `@libsql/client`, `db` imports) are forbidden in services, API routes, pages, components, auth callbacks, and mobile code. Services orchestrate pure domain logic and call repositories.
- **Thin entry points**: API routes and pages only parse input, authorize, call a service, and respond. No business logic, no queries.
- **Components never import `src/db/*` or server-only services**; they consume data via props, hooks, or API calls.
- **Validate at the boundary**: all external input (API bodies, scanner payloads, scraped meta/marketplace data) is parsed with a schema before reaching a service.

### File & Code Size

- **No God files**: one module, one responsibility. If a file needs "and" to describe it, split it.
- **Max 400 lines per source file** (tests exempt). Split by responsibility before crossing it.
- **Functions** do one thing; extract when nesting or length hurts readability.

### Duplication

- **Card pictures use `CardImage`** (`src/components/CardImage.tsx`) and card names in list rows use `FlippableCardName`; hover previews use `CardPreviewTrigger`. All three find flip cards' back faces in the shared flip index (`/api/catalog/faces`), so no view loads back faces itself. Never render a card picture with a raw `<img>` or `next/image`; `card-image-usage.test.ts` enforces this.
- On the **second copy** of non-trivial logic (more than ~5 lines, or any business rule), extract a helper. Place it in the feature module first; promote to `packages/` only when both web and mobile need it.

### Quality

- Every behavior change ships with a `vitest` test.
- No `any` and no `@ts-ignore`/`@ts-expect-error` without a one-line reason comment.
- No dead or commented-out code. `noUnusedLocals`/`noUnusedParameters` stay enabled for `apps/table` and `services/ws-gateway`; do not disable them.
- Degradation must be observable: a `catch` that falls back to a placeholder, cache miss, or network path must `console.warn` with a reason or return a typed failure. Never swallow an error silently.
- Client hooks must not hide mutable state in module-level singletons without a reset seam; expose a test reset or pass state through context.
- Spec/ADR ↔ code parity: when a change ships behavior that differs from its spec or ADR, update the doc in the same change (or file a blocking follow-up). Never leave spec, ADR, and code disagreeing.
- Finite state machines ship one orchestration test that walks the full lifecycle — including its exclusion/negative invariants — in addition to per-transition branch tests.
- Secrets come from environment variables only; never commit or log them.
- No new dependency, layer, or language without an ADR in `docs/adr/`. The stack is TypeScript only; no Go or other languages.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues, driven with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles map to labels named exactly after them — `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `CONTEXT.md` glossary plus `docs/adr/`. See `docs/agents/domain.md`.
