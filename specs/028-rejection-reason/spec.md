# Feature Spec: Rejection reason

- **ID:** 028-rejection-reason
- **Status:** Implemented (0.10.0)
- **Approved:** 2026-12-21 (owner)
- **Author(s):** owner
- **Created:** 2026-12-21
- **Builds on:** [001-mvp-board](../001-mvp-board/spec.md) (stages, moves, search),
  [004-mcp-server](../004-mcp-server/spec.md), [005-analytics](../005-analytics/spec.md),
  [008-csv-import-export](../008-csv-import-export/spec.md),
  [013-offer-thanks](../013-offer-thanks/spec.md) (a dialog after a move)

## Summary

The Rejected column holds very different results: the company said no, the company never
answered, or the user declined. Today the board shows them all the same, so the user
cannot see why the search stops. With this feature, when the user moves an application to
Rejected, Findy asks for the reason. The user can skip the question. The reason shows as a
label on the card in the Rejected column and in the details panel, where the user can
change it. The Analytics screen shows rejections by reason, by the stage where they
happened, and over time. The user can filter the Rejected column by reason. The reason is
also in the CSV file and in the AI assistant tools.

## User stories

### US-1 — Give the reason when an application is rejected (P1)

As a user, I want to record why an application was rejected, at the moment I move it, so
that I do not forget it.

**Acceptance scenarios**

1. **Given** an application in any stage except Rejected, **When** the user moves it to
   Rejected in the app (drag and drop, keyboard, card menu or details panel), **Then** the
   move is saved at once, and a dialog asks "Why was it rejected?" with the choices
   **Rejected by the company**, **No response**, **I declined** and **Other**.
2. **When** the user selects a choice, **Then** the dialog closes and the card in the
   Rejected column shows the reason as a label.
3. **When** the user closes the dialog (Esc, the close button, a click outside), **Then**
   the application stays in Rejected without a reason and the card shows no label.
4. **Given** an application in Rejected, **When** the user reorders it in the column,
   **Then** the dialog does not open.

### US-2 — See and change the reason (P1)

As a user, I want to see the reason on the card and change it later.

**Acceptance scenarios**

1. **Given** an application in Rejected with a reason, **Then** its card shows the reason
   label, and the details panel shows the reason.
2. **Given** an application in Rejected, **When** the user selects another reason, or no
   reason, in the details panel, **Then** the card label changes at once.
3. **Given** an application with a reason, **When** the user moves it to another stage,
   **Then** the reason is removed. A later move to Rejected asks again.
4. **Given** an application that is not in Rejected, **Then** the details panel shows no
   reason control.

### US-3 — Analyse rejections (P1)

As a user, I want to see why and where my applications are rejected, so that I know what
to improve.

**Acceptance scenarios**

1. **Given** the selected analytics period, **Then** the Analytics screen shows the number
   and the percentage of rejections for each reason, and for "No reason".
2. **Given** 5 applications rejected by the company after the HR interview and 2 after the
   technical interview, **Then** the reason × stage view shows 5 for "Rejected by the
   company / HR interview" and 2 for "Rejected by the company / Technical interview".
3. **Given** the selected grouping (day, week, month), **Then** a chart shows the number
   of rejections in each group, split by reason.
4. **Given** no rejections in the period, **Then** the rejection views show the
   "No activity in this period" note of spec 005.

### US-4 — Filter the Rejected column by reason (P2)

As a user, I want to show only the rejections with one reason.

**Acceptance scenarios**

1. **Given** the board, **When** the user selects a reason in the filter of the Rejected
   column, **Then** the column shows only the applications with that reason, and the
   column count shows the filtered number.
2. **Given** a reason filter and a search text, **Then** the column shows only the
   applications that match both.
3. **When** the user selects "All reasons", **Then** the column shows all applications
   again.

## Functional requirements

### Reason

- **FR-001** An application in Rejected MAY have one rejection reason: `company`
  (Rejected by the company), `no_response` (No response), `declined` (I declined) or
  `other` (Other). An application in another stage MUST NOT have a reason.
- **FR-002** A move of an application from another stage to Rejected, that the user made
  in the app (drag and drop, keyboard, card menu, details panel), MUST save the move first
  and then show the reason dialog (US-1).
- **FR-003** The app MUST NOT show the dialog for a reorder inside Rejected, for a CSV
  import, for a move from an AI assistant, or when an application is created in Rejected.
- **FR-004** Closing the dialog without a choice MUST leave the application in Rejected
  with no reason. The dialog MUST NOT undo or block the move.
- **FR-005** A move of an application out of Rejected MUST remove its reason.
- **FR-006** A change of the reason MUST update the "last changed" time of the
  application, MUST NOT add a stage history entry and MUST NOT change the card position.
- **FR-007** The details panel of an application in Rejected MUST let the user set, change
  or remove the reason.

### Display

- **FR-010** A card in Rejected with a reason MUST show the reason as a short label. A card
  without a reason shows no label.
- **FR-011** The label MUST be readable with the card colours of spec 007 and in the light
  and dark themes (WCAG 2.1 AA contrast).

### Analytics

- **FR-020** A rejection, for analytics, is an application that is now in Rejected and
  whose last move to Rejected is in the selected period. Its date is the local calendar
  date of that move (spec 005 FR-011, FR-012).
- **FR-021** The Analytics screen MUST show, for the period, the count and the percentage
  of rejections for each reason and for "No reason". The percentages add up to 100 %.
- **FR-022** The Analytics screen MUST show, for each reason and "No reason", the number of
  rejections for each stage where the rejection happened. The stage where it happened is
  the stage of the history entry just before the last move to Rejected. An application
  created in Rejected counts as rejected at Applied (D-7).
- **FR-023** The Analytics screen MUST show the rejections in each day, week or month of
  the period (the grouping of spec 005), split by reason.
- **FR-024** All rejection views MUST be readable without colour: each reason also has a
  text name in the legend, and the values are available as text to a screen reader.

### Board filter

- **FR-030** The Rejected column MUST have a reason filter with "All reasons", each reason
  and "No reason". The default is "All reasons".
- **FR-031** The filter MUST work together with the text search of spec 001 FR-060, and
  the column count MUST show the number of visible cards.
- **FR-032** The filter is not kept after a restart of the app (D-8).

### CSV and AI assistant

- **FR-040** CSV export MUST add a column "Rejection reason" after "Stage", with the
  localized reason name, or empty.
- **FR-041** CSV import MUST accept the reason name in any supported language and the
  ids of FR-001, without regard to case. An empty or missing value means no reason. A
  reason on a row whose stage is not Rejected MUST be ignored. An unknown value MUST skip
  the row with an error (spec 008 FR-014).
- **FR-042** A Findy export MUST import back without loss of the reason (spec 008 FR-019).
- **FR-043** The AI assistant tools MUST return the reason of each application. A move to
  Rejected MAY set the reason, and an update MAY set, change or remove the reason of an
  application in Rejected. A reason for an application that is not in Rejected MUST be
  refused with a clear error.

### General

- **FR-050** All new texts MUST be in English, Ukrainian and Polish.
- **FR-051** The dialog, the details panel control and the filter MUST work with the
  keyboard: focus moves into the dialog when it opens, the choices are reachable with
  Tab and arrow keys, Esc closes the dialog without a choice, and focus returns to the
  moved card when it closes.

## Non-functional requirements

- **NFR-001** The dialog appears within 300 ms after the move.
- **NFR-002** The reason is stored on the user's computer with the application, survives
  updates and restarts, and is part of a board reset like the other application data.
  Applications that exist before this feature have no reason.
- **NFR-003** The rejection views of analytics show within 500 ms for 1 000 applications.

## Edge cases

- The user moves an application to Rejected and at once back → the dialog may still be
  open; a choice made after that MUST NOT set a reason on an application that is not in
  Rejected.
- The application is deleted while the dialog is open → the dialog closes.
- Several applications go to Rejected one after another while the dialog is open → the
  dialog asks about the last one; the others stay without a reason.
- The Rejected column is hidden (spec 002) → a move to it from the card menu or the
  details panel still shows the dialog.
- An application went to Rejected, back, and to Rejected again → analytics uses the last
  move to Rejected and the entry before it (FR-020, FR-022).
- The stage history entry before Rejected was deleted (spec 021) → the stage before the
  last Rejected entry in the current history is used.
- The reason filter hides all cards → the column shows its empty state.
- Spec 005 counts every stage entry to Rejected as a rejection, so its total can be
  larger than the sum of the reason views (FR-020). The rejection views say that they
  count applications now in Rejected.

## Out of scope

- A free-text reason or user-defined reasons (D-1).
- An automatic "No response" for stale applications (D-6).
- Reasons for other stages, for example why the user accepted an offer.
- A history of earlier reasons of one application.
- A filter of the whole board or of analytics by reason, other than FR-030.

## Success criteria

- **SC-001** A user records the reason with one extra click after the move.
- **SC-002** A user sees, on one screen, which reason and which stage give the most
  rejections in the selected period.

## Decisions

- **D-1** A fixed list: Rejected by the company, No response, I declined, Other. No free
  text (owner, 2026-12-21).
- **D-2** The move is saved first; the dialog can be closed without a reason, and the
  reason can be set later in the details panel (owner, 2026-12-21).
- **D-3** The reason also shows and can be edited in the details panel, and it is part of
  analytics, CSV and the AI assistant tools (owner, 2026-12-21).
- **D-4** A move out of Rejected removes the reason (owner, 2026-12-21).
- **D-5** Rejection analysis: by reason, reason × stage, reasons over time, and a reason
  filter on the board (owner, 2026-12-21).
- **D-6** No automatic "No response" for stale applications; the user sets it
  (owner, 2026-12-21).
- **D-7** An application created directly in Rejected counts as rejected at Applied
  (owner, 2026-12-21, with the approval of this spec).
- **D-8** The board reason filter lives only while the app runs, like the text search
  (owner, 2026-12-21, with the approval of this spec).

## Open questions

None.
