# Implementation Plan: Rejection reason

- **Spec:** [spec.md](spec.md) · **Architecture:** [docs/architecture.md](../../docs/architecture.md)
- **Status:** Draft

## Summary

A new nullable column `rejection_reason` on `applications` (schema v6), with a database
check that only an application in Rejected has a value. `Application.rejectionReason`
goes through the existing calls: `updateApplication` sets or clears it, and
`moveApplication` clears it on a move out of Rejected and may set it on a move into
Rejected (MCP). No new IPC method. The renderer asks for the reason after a confirmed
move into Rejected, like the offer dialog of spec 013. A pure domain module computes the
rejection analytics; the analytics screen gets two cards and the board a reason filter.

## Technical context

| Item | Choice |
|------|--------|
| Language | TypeScript strict |
| Frameworks | React, i18next, zod (main only) |
| Storage | SQLite migration 006 (append-only) |
| Testing | Vitest (domain, db, IPC, MCP, transfer), Playwright e2e |
| Target platforms | Windows, macOS, Linux (no platform code) |

## Constitution check

| Principle | Complies? | Notes |
|-----------|-----------|-------|
| I. Spec first | Yes | Spec 028 approved 2026-12-21 |
| II. Local-first | Yes | The reason is a column in the local database; no network |
| III. Secure Electron | Yes | No new IPC method; the new fields are validated with zod in main |
| IV. Cross-platform | Yes | No platform code |
| V. i18n | Yes | All strings in `en`, `uk`, `pl`; CSV accepts the names of every language |
| VI. Tested | Yes | Unit tests for domain, db, IPC, MCP, CSV; e2e for US-1…US-4 |
| VII. Simplicity | Yes | Reuses `updateApplication`/`moveApplication`, the offer-dialog pattern, `BarChart`, `DataTable` |
| VIII. Accessible | Yes | Dialog with focus management and arrow keys; label in the card's name; chart has a table |

## Architecture

### Domain (`src/domain/rejection/`)

- `reasons.ts`: `REJECTION_REASONS = ['company', 'no_response', 'declined', 'other']`,
  `RejectionReason`, `isRejectionReason`, `REJECTED_STAGE`, `isMoveToRejected(from, to)`,
  `ReasonKey = RejectionReason | 'none'`, `REASON_KEYS`, `reasonKey(application)`,
  `ReasonFilter = ReasonKey | 'all'`, `matchesReason(application, filter)` (FR-030).
- `analytics.ts`: `rejectionAnalytics({ applications, range, buckets, grouping })` →
  `{ total, byReason: { key, count, share }[], byStage: Record<ReasonKey, Record<StageId, number>>,
  stagesWithRejections: StageId[], series: { key, values }[] }` (FR-020…FR-023). The
  stage of a rejection is the history entry before the last `rejected` entry, else
  `applied` (D-7). It uses `bucketStart`/`dateKey` from `domain/analytics.ts` (no cycle:
  `analytics.ts` does not import it).
- `types.ts`: `Application.rejectionReason: RejectionReason | null`.
- `board.ts` `applyMove`: clears the reason when the stage changes (FR-005, optimistic).
- `schema.ts`: `RejectionReasonSchema`; `rejectionReason` optional+nullable in
  `ApplicationPatchSchema` and `MoveTargetSchema`. A move target with a reason must have
  stage `rejected` (refine).

### Database

- `migrations/006-rejection-reason.ts`:
  `ALTER TABLE applications ADD COLUMN rejection_reason TEXT CHECK (rejection_reason IS NULL OR (stage = 'rejected' AND rejection_reason IN (…)))`.
- `ApplicationStore`:
  - `list`: unknown values read as `null`.
  - `update`: `patch.rejectionReason` set/clear; a non-null value on a card that is not
    in Rejected throws `NotRejectedError` (→ `VALIDATION`, FR-043).
  - `move`: into or inside Rejected keeps the reason unless the target gives one; any
    other stage writes `NULL` (FR-005).
  - `deleteStageChange`: a stage change writes `NULL`.
  - `importMany`: writes `item.rejectionReason`.

### IPC and MCP

- No new method. `updateApplication(id, { rejectionReason })` and
  `moveApplication(id, { stage, index, rejectionReason? })`; documented in
  `docs/contracts/ipc.md`.
- MCP: `summary` returns `rejectionReason`; `update_application` and `move_application`
  accept `rejectionReason` with a description; `NotRejectedError` gives a clear message.
- `skills/findy/SKILL.md`: one line about the reason.

### CSV

- `COLUMNS`: `rejectionReason` after `stage`; `TransferLabels.reasons`.
- Export: localized name or empty (FR-040). Import: ids and names of every language,
  case-insensitive; unknown → row error `invalid`; ignored unless the stage is Rejected
  (FR-041, FR-042).

### Renderer

- `features/rejection/` (new feature):
  - `useReasonNames()`: localized names of `ReasonKey`.
  - `RejectionDialog/`: four buttons in a group, arrow keys move the focus, Esc / close /
    click outside = no reason (FR-002, FR-004, FR-051).
  - `RejectionReasonField/`: a `Select` (No reason + 4) in the details panel, saved at once
    (FR-007).
  - `ReasonFilter/`: a `Select` in the header of the Rejected column (FR-030).
- `useAppState`: `reasonAsked: string | null` (application id), set after a confirmed move
  into Rejected (FR-002, FR-003); `setRejectionReason(id, reason)` through
  `updateApplication`.
- `App`: shows `RejectionDialog` when `reasonAsked` is set, no other dialog is open and the
  application is still in Rejected (edge cases); `reasonFilter` state next to `query`
  (D-8: not saved).
- `Board`/`Column`/`Card`: filter by reason with `toFullIndex` (FR-031); the column header
  of Rejected shows `ReasonFilter`; `CardContent` shows a `Badge` with the reason inside
  the handle, so it is in the card's accessible name (FR-010).
- Analytics: `StackedChart` is taken out of `StagesChart` (no duplication) and used by the
  new `ReasonsChart` (FR-023); `RejectionReasons` card with bars, count and share, and a
  table view (FR-021); `RejectionStages` section with a `DataTable` reason × stage (FR-022).
  Colours: `--chart-reason-<key>` tokens in light and dark (FR-011, FR-024).

## Key decisions

### D-1 — No new IPC method

- **Options considered:** `setRejectionReason` like `setApplicationColor`; a field of the patch.
- **Chosen:** a field of `updateApplication` and `moveApplication`.
- **Why:** MCP needs both anyway (FR-043); one validation path; fewer channels.

### D-2 — The database enforces "only in Rejected"

- **Chosen:** a CHECK that refers to `stage`.
- **Why:** every path that changes the stage (move, history delete, import) must clear
  the reason; a forgotten path fails loudly in tests instead of leaving stale data.

### D-3 — The dialog waits for other dialogs

- **Why:** the same as spec 013 plan D-3: a move from the details panel shows the dialog
  after the panel closes.

## Risks

- **CHECK on `ALTER TABLE ADD COLUMN` that refers to another column.** SQLite allows it;
  a migration test proves it on a v5 database with data.
- **Filter + drag positions.** A filter hides cards; `toFullIndex` already maps positions
  for the search filter; the same code runs when the reason filter is on.
- **Analytics totals differ** (spec edge case): the cards say that they count applications
  now in Rejected.
