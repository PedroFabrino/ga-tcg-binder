# Specification: Competitive-Scoped Watchlist Ledger & Shortage Offset Warnings

## Problem Statement

Collectors using the automated MyP **Watchlist Ledger** currently have two friction points:

1. **4Fun Deck Pollution & Under-Counted Competitive Demand**: The Watchlist reconciliation currently pulls demand from **all** of a Collector's Decks regardless of **Deck Section** (`Competitive` vs `4Fun`), and computes **Hard Shortage** / **Shared Shortage** across all Decks using simple peak/sum heuristics rather than two-section reservation math. As a result, casual `4Fun` brews flood the Collector's MyP *Quero* list, while two `Competitive` Decks needing the same non-shared Card only watch enough copies for one Deck.
2. **Invisible Store Listings on Shortages & Watchlist Sync**: Unclaimed **Store Listings** (physical copies the Collector already has listed for sale on their own MyP Store) are isolated from active **Binder** holdings. When viewing Shortages or preparing to push new **Watchlist Entries** to MyP, Collectors receive no warning that they already have copies listed for sale (**Shortage Offset**), risking buying cards they already own in their store inventory.

## Solution

1. **Competitive-Only Watchlist Scope & Two-Section Quota Math**:
   - Add a per-Collector `watchlistCompetitiveOnly` setting (defaulting to `true`) so Deck-derived Watchlist **Quota** calculations consider only `Competitive` Decks by default, while allowing Collectors to opt in to `4Fun` Decks in settings.
   - Align Watchlist **Quota** math with two-section reservation rules: `Competitive` Decks never share **Owned Copies**, so all `Competitive` Deck demand is summed concurrently. When `watchlistCompetitiveOnly` is disabled, `Hard` (`peakDemand`) vs `Shared` (`totalDemand`) policies govern `4Fun` Deck demand on top of `Competitive` demand. **Meta Staples** (`Staple Deficit`) remain an independent opt-in policy toggle.
2. **Orthogonal Shortage Offset Status & Watchlist Warning**:
   - Enrich aggregated Shortage cards with the Collector's unclaimed **Store Listing** count (`Shortage Offset`).
   - Display an orthogonal **Shortage Offset** status badge on matching Shortage card rows, add a corresponding filter chip in the Shortages filter bar, and surface a non-blocking warning in the **Watchlist Sync Banner** linking directly to the Collection MyP Store tab so Collectors can claim their own copies before purchasing.

## User Stories

1. As a Collector, I want my automated MyP **Watchlist Ledger** to watch only my `Competitive` **Deck Section** by default, so that casual `4Fun` brews do not clutter my MyP *Quero* list.
2. As a Collector, I want a setting to toggle `Competitive only` on or off for Watchlist Sync, so that I can include `4Fun` Decks if I choose to acquire cards for them later.
3. As a Collector running two `Competitive` Decks that share a Card name, I want the Watchlist **Quota** to sum demand across both `Competitive` Decks concurrently, so that I acquire enough **Owned Copies** to sleeve both Decks without sharing.
4. As a Collector who disables `Competitive only`, I want `Hard` vs `Shared` **Quota** policies to apply to my `4Fun` Decks on top of my `Competitive` demand, so that `4Fun` sharing rules remain consistent with the Shortages view.
5. As a Collector with **Meta Staples** enabled in Watchlist settings, I want **Staple Deficits** to continue syncing independently of `Competitive only`, so that format staples are still watched even when no `Competitive` Deck currently lists them.
6. As a Collector, I want my existing **Standard Playable Printing** expansion and **Collector Printing** protection rules preserved, so that manually watched Foil, CSR, Curio, and Full Art cards on MyP are never overwritten or removed.
7. As a Collector, I want Watchlist mutations to remain batched in the daily sync pipeline and manual **Sync Now** trigger (via FlareSolverr or the auditable browser userscript), so that Deck edits do not trigger slow live HTTP requests or rate limits on MyP.
8. As a Collector viewing my Shortages, I want to see a clear **Shortage Offset** badge showing how many copies of a missing Card I already have listed for sale in my MyP Store, so that I know I can claim them back instead of buying new ones.
9. As a Collector with a partial **Shortage Offset** (for example, missing 3 copies and listing 2 for sale), I want the **Shortage Offset** status to appear alongside the **Hard Shortage** or **Shared Shortage** demand status, so that I still see the remaining copies I need to acquire.
10. As a Collector filtering my Shortages list, I want a **Shortage Offset** filter chip, so that I can quickly isolate all missing cards that I already have for sale in my store.
11. As a Collector about to sync my **Watchlist Ledger** to MyP, I want a non-blocking warning in the **Watchlist Sync Banner** whenever queued cards have unclaimed **Store Listings**, with a direct link to the Collection MyP Store tab, so that I can pull back my own copies first.
12. As a Collector using either English (`en`) or Portuguese (`pt-BR`), I want all new toggles, badges, filter chips, and banner warnings to be fully translated while preserving canonical Grand Archive **Game Nomenclature**.

## Implementation Decisions

- **Collector Settings & Schema**:
  - Add a boolean `watchlistCompetitiveOnly` preference to the Collector profile schema (defaulting to `true`), persisted via the settings repository and exposed through the Settings API validation schema and UI.
  - Changing `watchlistCompetitiveOnly` triggers local Watchlist reconciliation, matching existing policy toggle behavior.
- **Watchlist Quota & Reconciliation**:
  - Extend the Watchlist reconciliation data loader to include each Deck's **Deck Section** (`competitive` or `4fun`) and **Deck Priority**.
  - Update **Quota** computation so `Competitive` Deck demand is always summed concurrently across all `Competitive` Decks (non-sharing). When `watchlistCompetitiveOnly` is `true`, `4Fun` Decks contribute `0` demand; when `false`, `4Fun` Decks contribute either `peakDemand` (if `Hard` is enabled) or `totalDemand` (if `Shared` is enabled). **Meta Staples** remain an independent maximum bound when enabled.
  - Keep **Store Listings** excluded from active **Binder** holdings in Watchlist **Quota** math so the Watchlist Ledger always reflects true Binder deficits.
- **Shortage Offset Enrichment & UI**:
  - Extend the Shortage repository and service to load unclaimed **Store Listings** grouped by canonical Card and attach `storeListedQty` and `isShortageOffset` to each aggregated Shortage Card, plus a summary count of offset cards and copies.
  - Add an orthogonal **Shortage Offset** badge to Shortage card rows, a **Shortage Offset** filter chip to the Shortages filter bar, and a non-blocking warning callout in the Watchlist Sync Banner linking to the Collection MyP Store tab.
- **Internationalization (i18n)**:
  - Add all new user-facing labels, descriptions, badges, filter chips, and warnings to both `en` and `pt-BR` dictionaries in `@ga/contracts` with strict TypeScript and test parity.
- **Documentation**:
  - Updated the **Quota** glossary entry in `CONTEXT.md` and amended ADR 0010 to document `watchlistCompetitiveOnly`, concurrent `Competitive` reservation math, and orthogonal **Shortage Offset** warnings.

## Testing Decisions

- **Good tests** assert external behavior (database state transitions, returned **Quota** and **Shortage Offset** counts, API responses, rendered badges/warnings) through the highest available seam without asserting internal helper call counts.
- **Service & Repository Seam**:
  - Test Watchlist reconciliation against an injected in-memory libSQL database with mocked remote MyP catalog/Quero fetchers: verify `4Fun` Decks are excluded when `watchlistCompetitiveOnly` is `true`, concurrent `Competitive` Decks sum demand rather than taking `peakDemand`, `4Fun` Decks obey `Hard`/`Shared` when `watchlistCompetitiveOnly` is `false`, and **Meta Staples** remain independent.
  - Test Shortage aggregation against an injected in-memory libSQL database: verify unclaimed **Store Listings** populate `storeListedQty` and `isShortageOffset` on matching Shortage Cards while claimed listings are excluded.
- **Settings API Seam**:
  - Test Settings persistence and validation for `watchlistCompetitiveOnly` (default `true`, toggle to `false`, triggering Watchlist reconciliation).
- **UI Component Seam**:
  - Test Settings MyP section for rendering and toggling `watchlistCompetitiveOnly`.
  - Test Shortage card row, filter bar, and Watchlist Sync Banner for rendering the **Shortage Offset** badge, filtering by **Shortage Offset**, and displaying the non-blocking Store Listing warning with link to Collection MyP Store.
  - Run i18n completeness tests and TypeScript typechecking to guarantee `en` and `pt-BR` dictionary parity.

## Out of Scope

- Automatically withdrawing or delisting items from the Collector's MyP Store when a **Shortage Offset** is detected.
- Subtracting unclaimed **Store Listings** from the Watchlist **Quota** automatically.
- Firing live FlareSolverr or MyP HTTP requests immediately on every Deck or Binder edit (batched daily + manual **Sync Now** cadence remains).
- Changing **Standard Playable Printing** expansion or **Collector Printing** protection rules.

## Further Notes

- Extends [ADR 0010: Managed MyP Watchlist Ledger and Dual Opt-In Sync Execution](docs/adr/0010-hybrid-myp-watchlist-sync-and-ledger.md).
