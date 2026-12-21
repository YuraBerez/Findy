// Spec 028: rejection reason rules
import { describe, expect, it } from 'vitest'
import { applyMove } from '../../src/domain/board'
import { EMPTY_FIELDS } from '../../src/domain/fields'
import {
  isMoveToRejected,
  isRejectionReason,
  matchesReason,
  REASON_KEYS,
  reasonKey,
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
