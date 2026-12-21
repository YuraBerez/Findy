// Spec 028: rejection reason rules
import { describe, expect, it } from 'vitest'
import { buckets, periodRange } from '../../src/domain/analytics'
import { applyMove } from '../../src/domain/board'
import { EMPTY_FIELDS } from '../../src/domain/fields'
import {
  isMoveToRejected,
  isRejectionReason,
  matchesReason,
  REASON_KEYS,
  reasonKey,
  rejectedAt,
  rejectionAnalytics,
  REJECTION_REASONS,
  type RejectionReason,
} from '../../src/domain/rejection'
import type { StageId } from '../../src/domain/stages'
import type { Application } from '../../src/domain/types'

const NOW = '2026-12-21T10:00:00.000Z'

function app(
  id: string,
  stage: StageId,
  rejectionReason: RejectionReason | null = null,
): Application {
  return {
    id,
    title: id,
    company: 'c',
    url: null,
    stage,
    order: 0,
    color: null,
    ...EMPTY_FIELDS,
    nextStep: null,
    rejectionReason,
    stageHistory: [{ stage, at: NOW }],
    notes: [],
    createdAt: NOW,
    updatedAt: NOW,
  }
}

describe('rejection reasons (FR-001, D-1)', () => {
  it('has the four choices in dialog order and a "none" key', () => {
    expect(REJECTION_REASONS).toEqual(['company', 'no_response', 'declined', 'other'])
    expect(REASON_KEYS).toEqual(['company', 'no_response', 'declined', 'other', 'none'])
  })

  it('knows only the ids', () => {
    expect(isRejectionReason('declined')).toBe(true)
    expect(isRejectionReason('none')).toBe(false)
    expect(isRejectionReason(null)).toBe(false)
  })

  it('gives "none" for no reason', () => {
    expect(reasonKey({ rejectionReason: null })).toBe('none')
    expect(reasonKey({ rejectionReason: 'other' })).toBe('other')
  })
})

describe('isMoveToRejected (FR-002, FR-003)', () => {
  it('is a move from another stage into Rejected', () => {
    expect(isMoveToRejected('hr_interview', 'rejected')).toBe(true)
  })
  it('is not a reorder inside Rejected or a move elsewhere', () => {
    expect(isMoveToRejected('rejected', 'rejected')).toBe(false)
    expect(isMoveToRejected('rejected', 'applied')).toBe(false)
    expect(isMoveToRejected('applied', 'offered')).toBe(false)
  })
})

describe('matchesReason (FR-030)', () => {
  const company = app('a', 'rejected', 'company')
  const none = app('b', 'rejected')
  const other = app('c', 'applied')

  it('shows every card with "all"', () => {
    expect([company, none, other].every((a) => matchesReason(a, 'all'))).toBe(true)
  })
  it('filters only the Rejected column', () => {
    expect(matchesReason(company, 'company')).toBe(true)
    expect(matchesReason(none, 'company')).toBe(false)
    expect(matchesReason(other, 'company')).toBe(true)
  })
  it('"none" matches the rejections without a reason', () => {
    expect(matchesReason(none, 'none')).toBe(true)
    expect(matchesReason(company, 'none')).toBe(false)
  })
})

describe('applyMove keeps the reason only in Rejected (FR-005)', () => {
  it('clears it on a move out', () => {
    const moved = applyMove(
      [app('a', 'rejected', 'declined')],
      'a',
      { stage: 'applied', index: 0 },
      NOW,
    )
    expect(moved[0]!.rejectionReason).toBeNull()
  })
  it('keeps it on a reorder inside Rejected', () => {
    const moved = applyMove(
      [app('a', 'rejected', 'declined'), { ...app('b', 'rejected'), order: 1 }],
      'a',
      { stage: 'rejected', index: 1 },
      NOW,
    )
    expect(moved.find((a) => a.id === 'a')!.rejectionReason).toBe('declined')
  })
})

describe('rejectionAnalytics (FR-020…FR-023)', () => {
  // Local dates, so the tests pass in every time zone
  const at = (d: number) => new Date(2026, 11, d, 12).toISOString()
  const view = { period: '7d' as const, grouping: 'day' as const }
  const NOW_DATE = new Date(2026, 11, 21, 15)

  function rejected(
    id: string,
    reason: RejectionReason | null,
    moves: [StageId, number][],
  ): Application {
    const stageHistory = moves.map(([stage, d]) => ({ stage, at: at(d) }))
    return {
      ...app(id, stageHistory.at(-1)!.stage, reason),
      stageHistory,
      createdAt: stageHistory[0]!.at,
    }
  }

  const run = (applications: Application[]) => {
    const range = periodRange(view.period, NOW_DATE, applications)
    return rejectionAnalytics({
      applications,
      range,
      buckets: buckets(range, view.grouping),
      grouping: view.grouping,
    })
  }

  const data = run([
    rejected('a', 'company', [
      ['applied', 10],
      ['hr_interview', 12],
      ['rejected', 20],
    ]),
    rejected('b', 'company', [
      ['applied', 10],
      ['technical_interview', 14],
      ['rejected', 21],
    ]),
    rejected('c', null, [
      ['applied', 10],
      ['rejected', 20],
    ]),
    // Created in Rejected: counts at Applied (D-7)
    rejected('d', 'declined', [['rejected', 19]]),
    // Before the period
    rejected('e', 'company', [
      ['applied', 1],
      ['rejected', 2],
    ]),
    // Was rejected, now back in a stage: not counted (FR-020)
    rejected('f', null, [
      ['applied', 15],
      ['rejected', 16],
      ['hr_interview', 17],
    ]),
  ])

  it('counts applications now in Rejected that moved there in the period', () => {
    expect(data.total).toBe(4)
  })

  it('gives the count and share of each reason and "none" (FR-021)', () => {
    expect(data.byReason).toEqual([
      { key: 'company', count: 2, share: 0.5 },
      { key: 'no_response', count: 0, share: 0 },
      { key: 'declined', count: 1, share: 0.25 },
      { key: 'other', count: 0, share: 0 },
      { key: 'none', count: 1, share: 0.25 },
    ])
  })

  it('splits by the stage before the rejection, only stages that have one (FR-022)', () => {
    expect(data.stages).toEqual(['applied', 'hr_interview', 'technical_interview'])
    expect(data.byStage.find((row) => row.key === 'company')).toEqual({
      key: 'company',
      counts: [0, 1, 1],
      total: 2,
    })
    expect(data.byStage.find((row) => row.key === 'none')!.counts).toEqual([1, 0, 0])
    expect(data.byStage.find((row) => row.key === 'declined')!.counts).toEqual([1, 0, 0])
  })

  it('puts each rejection in the bucket of its last move to Rejected (FR-023)', () => {
    const company = data.series.find((s) => s.key === 'company')!.values
    // 15…21 December
    expect(company).toEqual([0, 0, 0, 0, 0, 1, 1])
    expect(data.series.find((s) => s.key === 'declined')!.values).toEqual([0, 0, 0, 0, 1, 0, 0])
  })

  it('has zeros and no shares without rejections', () => {
    const empty = run([rejected('x', null, [['applied', 20]])])
    expect(empty.total).toBe(0)
    expect(empty.stages).toEqual([])
    expect(empty.byReason.every((row) => row.share === 0)).toBe(true)
  })

  it('rejectedAt skips repeated Rejected entries and uses the last rejection', () => {
    const twice = rejected('t', null, [
      ['applied', 1],
      ['test_task', 2],
      ['rejected', 3],
      ['offered', 4],
      ['rejected', 5],
    ])
    expect(rejectedAt(twice)).toBe('offered')
  })
})
