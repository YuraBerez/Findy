# Tasks: Rejection reason

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

Legend: `[P]` — can run in parallel with other `[P]` tasks in the same phase.
Each task references the requirement(s) it satisfies.

## Phase 1 — Setup

- [x] T001 Plan, tasks; `docs/data-model.md`, `docs/contracts/database.md`, `docs/contracts/ipc.md` describe the reason

## Phase 2 — Foundations

- [x] T010 Tests + `domain/rejection/reasons.ts`, `Application.rejectionReason`, `applyMove` clears it (FR-001, FR-005)
- [x] T011 Tests + migration 006 and `ApplicationStore`: read, update (set/clear, `NotRejectedError`), move (clear out, keep inside, set from target), `deleteStageChange` clears, import writes (FR-001, FR-005, FR-006, FR-043, NFR-002)
- [x] T012 Tests + zod: `rejectionReason` in patch and move target; IPC maps `NotRejectedError` to `VALIDATION` (FR-043)

## Phase 3 — US-1, US-2 (P1)

- [ ] T020 `features/rejection`: names hook, `RejectionDialog`; `useAppState` asks after a confirmed move into Rejected only; `App` shows it after other dialogs, drops it when the card left Rejected (FR-002…FR-004, FR-051, NFR-001)
- [ ] T021 Card label (`Badge` in the card name) and the details panel `RejectionReasonField` (FR-007, FR-010, FR-011)
- [ ] T022 Strings in `en`, `uk`, `pl` (FR-050)

## Phase 4 — US-3 (P1)

- [ ] T030 Tests + `domain/rejection/analytics.ts` (FR-020…FR-023, D-7)
- [ ] T031 Analytics: `StackedChart` out of `StagesChart`; `ReasonsChart`, `RejectionReasons`, `RejectionStages`; colour tokens (FR-021…FR-024, NFR-003)

## Phase 5 — US-4 (P2)

- [ ] T040 Tests + `matchesReason`; `ReasonFilter` in the Rejected column; `Board` filters and maps positions; state in `App` (FR-030…FR-032)

## Phase 6 — CSV and AI assistant

- [x] T050 Tests + CSV column, export and import (FR-040…FR-042)
- [x] T051 Tests + MCP: return the reason; `update_application` and `move_application` take it; skill text (FR-043)

## Phase 7 — Polish

- [ ] T090 E2E: move → dialog → label; close without a reason; details change; move out clears; filter; analytics; keyboard (US-1…US-4)
- [ ] T091 Full gate: format, lint, coverage ≥ 80 %, e2e
