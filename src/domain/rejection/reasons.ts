// Spec 028: why an application was rejected.
import type { StageId } from '../stages'
import type { Application } from '../types'

export const REJECTED_STAGE: StageId = 'rejected'

/** FR-001: the choices, in the order the dialog shows them (D-1) */
export const REJECTION_REASONS = ['company', 'no_response', 'declined', 'other'] as const
export type RejectionReason = (typeof REJECTION_REASONS)[number]

/** A reason, or `none` for an application in Rejected without one (FR-021, FR-030) */
export type ReasonKey = RejectionReason | 'none'
export const REASON_KEYS: readonly ReasonKey[] = [...REJECTION_REASONS, 'none']

/** FR-030: the reason filter of the Rejected column */
export type ReasonFilter = ReasonKey | 'all'

export function isRejectionReason(value: unknown): value is RejectionReason {
  return (REJECTION_REASONS as readonly unknown[]).includes(value)
}

/** FR-002, FR-003: a move from another stage to Rejected; a reorder inside it is not one */
export function isMoveToRejected(from: StageId, to: StageId): boolean {
  return from !== REJECTED_STAGE && to === REJECTED_STAGE
}

export function reasonKey(application: Pick<Application, 'rejectionReason'>): ReasonKey {
  return application.rejectionReason ?? 'none'
}

/** FR-030: applications outside Rejected always match; the filter is for that column only */
export function matchesReason(application: Application, filter: ReasonFilter): boolean {
  return (
    filter === 'all' || application.stage !== REJECTED_STAGE || reasonKey(application) === filter
  )
}
