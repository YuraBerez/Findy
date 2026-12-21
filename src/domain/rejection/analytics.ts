// Spec 028 US-3: why and where applications are rejected, for the analytics screen.
import {
  bucketStart,
  dateKey,
  type AnalyticsGrouping,
  type Bucket,
  type DateRange,
} from '../analytics'
import { DEFAULT_STAGE, STAGES, type StageId } from '../stages'
import { enteredStageAt } from '../time'
import type { Application } from '../types'
import { REASON_KEYS, reasonKey, REJECTED_STAGE, type ReasonKey } from './reasons'

export interface ReasonCount {
  key: ReasonKey
  count: number
  /** Part of all rejections of the period, 0…1 */
  share: number
}

export interface ReasonStages {
  key: ReasonKey
  /** Rejections per stage, in the order of `RejectionData.stages` */
  counts: number[]
  total: number
}

export interface RejectionData {
  /** FR-020: applications now in Rejected that moved there in the period */
  total: number
  /** FR-021: every reason and "none", in order */
  byReason: ReasonCount[]
  /** FR-022: the stages with at least one rejection, in board order */
  stages: StageId[]
  byStage: ReasonStages[]
  /** FR-023: rejections per bucket, for each reason and "none" */
  series: { key: ReasonKey; values: number[] }[]
}

export interface RejectionInput {
  applications: readonly Application[]
  range: DateRange
  buckets: readonly Bucket[]
  grouping: AnalyticsGrouping
}

/**
 * FR-022, D-7: the stage just before the last move to Rejected; an application that was
 * created in Rejected counts as rejected at Applied.
 */
export function rejectedAt(application: Application): StageId {
  const history = application.stageHistory
  for (let i = history.length - 1; i > 0; i--) {
    if (history[i]!.stage === REJECTED_STAGE && history[i - 1]!.stage !== REJECTED_STAGE)
      return history[i - 1]!.stage
  }
  return DEFAULT_STAGE
}

/** Spec 028 FR-020…FR-023, in one pass over the applications (NFR-003). */
export function rejectionAnalytics({
  applications,
  range,
  buckets,
  grouping,
}: RejectionInput): RejectionData {
  const index = new Map(buckets.map((bucket, i) => [bucket.key, i]))
  const stageIndex = new Map(STAGES.map((stage, i) => [stage, i]))
  const counts = new Map(REASON_KEYS.map((key) => [key, 0]))
  const perStage = new Map(REASON_KEYS.map((key) => [key, STAGES.map(() => 0)]))
  const series = new Map(REASON_KEYS.map((key) => [key, buckets.map(() => 0)]))
  let total = 0

  for (const application of applications) {
    if (application.stage !== REJECTED_STAGE) continue
    const date = new Date(enteredStageAt(application))
    if (date < range.start || date >= range.end) continue
    const key = reasonKey(application)
    total++
    counts.set(key, counts.get(key)! + 1)
    perStage.get(key)![stageIndex.get(rejectedAt(application))!]!++
    const bucket = index.get(dateKey(bucketStart(date, grouping)))
    if (bucket !== undefined) series.get(key)![bucket]!++
  }

  const used = STAGES.map((_, i) => REASON_KEYS.some((key) => perStage.get(key)![i]! > 0))
  const stages = STAGES.filter((_, i) => used[i])
  return {
    total,
    byReason: REASON_KEYS.map((key) => ({
      key,
      count: counts.get(key)!,
      share: total ? counts.get(key)! / total : 0,
    })),
    stages,
    byStage: REASON_KEYS.map((key) => {
      const all = perStage.get(key)!
      return { key, counts: all.filter((_, i) => used[i]), total: counts.get(key)! }
    }),
    series: REASON_KEYS.map((key) => ({ key, values: series.get(key)! })),
  }
}
