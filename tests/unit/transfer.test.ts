import { describe, expect, it } from 'vitest'
import { EMPTY_FIELDS } from '../../src/domain/fields'
import en from '../../locales/en.json'
import uk from '../../locales/uk.json'
import { readCsv, writeCsv } from '../../src/domain/csv'
import {
  exportTable,
  formatDate,
  IMPORT_LIMITS,
  parseDate,
  planImport,
  type ImportContext,
  type TransferLabels,
} from '../../src/domain/transfer'
import type { Application } from '../../src/domain/types'

const labelsOf = (locale: typeof en): TransferLabels => ({
  columns: locale.transfer.columns,
  stages: locale.stages,
  colors: locale.colors,
  reasons: locale.rejection.reasons,
  periods: locale.fields.periods,
  workFormats: locale.fields.workFormats,
  channels: locale.fields.channels,
})
const EN = labelsOf(en)
const UK = labelsOf(uk as typeof en)
const kyiv = () => 120
const NOW = '2026-11-18T12:00:00.000Z'

let seq = 0
function app(fields: Partial<Application> & Pick<Application, 'title'>): Application {
  const stage = fields.stage ?? 'applied'
  return {
    id: `id-${++seq}`,
    company: 'Acme',
    url: null,
    stage,
    order: 0,
    color: null,
    ...EMPTY_FIELDS,
    nextStep: null,
    rejectionReason: null,
    stageHistory: [{ stage, at: '2026-11-01T08:00:00.000Z' }],
    notes: [],
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
    ...fields,
  }
}

const context = (extra: Partial<ImportContext> = {}): ImportContext => ({
  labels: [EN, UK],
  existing: [],
  hiddenStages: [],
  now: NOW,
  ...extra,
})

describe('dates (spec 008 FR-005)', () => {
  it('formats with the local offset, to the second', () => {
    expect(formatDate('2026-11-18T08:30:15.123Z', kyiv)).toBe('2026-11-18T10:30:15+02:00')
    expect(formatDate('2026-11-18T02:00:00.000Z', () => -330)).toBe('2026-11-17T20:30:00-05:30')
    expect(formatDate('2026-11-18T08:30:00.000Z', () => 0)).toBe('2026-11-18T08:30:00+00:00')
  })

  it('parses ISO dates back to UTC, and nothing else', () => {
    expect(parseDate('2026-11-18T10:30:15+02:00')).toBe('2026-11-18T08:30:15.000Z')
    expect(parseDate(' 2026-11-18T08:30Z ')).toBe('2026-11-18T08:30:00.000Z')
    expect(parseDate('2026-11-18')).toBe('2026-11-18T00:00:00.000Z')
    expect(parseDate('18.11.2026')).toBeNull()
    expect(parseDate('2026-13-45')).toBeNull()
    expect(parseDate('')).toBeNull()
  })
})

describe('exportTable (FR-003…FR-006)', () => {
  const board = [
    app({ title: 'Second', stage: 'hr_interview', order: 0 }),
    app({
      title: 'First',
      company: 'Globex',
      url: 'https://globex.com/1',
      color: 'green',
      order: 0,
      stage: 'hr_interview',
      stageHistory: [
        { stage: 'applied', at: '2026-11-01T08:00:00.000Z' },
        { stage: 'hr_interview', at: '2026-11-05T09:00:00.000Z' },
      ],
      notes: [
        {
          id: 'n2',
          text: 'Call on Friday',
          createdAt: '2026-11-06T10:00:00.000Z',
          updatedAt: null,
        },
        {
          id: 'n1',
          text: 'Sent CV\nwith letter',
          createdAt: '2026-11-02T10:00:00.000Z',
          updatedAt: null,
        },
      ],
    }),
    app({ title: 'Hidden', stage: 'rejected', rejectionReason: 'no_response' }),
  ]
  board[0]!.order = 1

  it('writes headers and rows in board order, hidden stages included', () => {
    const [header, ...rows] = exportTable(board, EN, kyiv)
    expect(header).toEqual([
      'Title',
      'Company',
      'Link',
      'Stage',
      'Rejection reason',
      'Colour',
      'Created',
      'In stage since',
      'Stage history',
      'Notes',
      'Salary from',
      'Salary to',
      'Currency',
      'Salary period',
      'Work format',
      'Location',
      'Source',
      'Contact name',
      'Contact details',
      'Next step',
      'Next step date',
    ])
    expect(rows.map((row) => row[0])).toEqual(['First', 'Second', 'Hidden'])
    expect(rows[0]).toEqual([
      'First',
      'Globex',
      'https://globex.com/1',
      'HR interview',
      '',
      'Green',
      '2026-11-01T10:00:00+02:00',
      '2026-11-05T11:00:00+02:00',
      '2026-11-01T10:00:00+02:00 — Applied\n2026-11-05T11:00:00+02:00 — HR interview',
      '[2026-11-06T12:00:00+02:00]\nCall on Friday\n\n[2026-11-02T12:00:00+02:00]\nSent CV\nwith letter',
      ...Array(11).fill(''),
    ])
    expect(rows[1]!.slice(2, 6)).toEqual(['', 'HR interview', '', ''])
    // Spec 028 FR-040
    expect(rows[2]!.slice(3, 5)).toEqual(['Rejected', 'No response'])
  })

  it('uses the active language (D-4)', () => {
    const [header, row] = exportTable([board[1]!], UK, kyiv)
    expect(header![0]).toBe('Назва')
    expect(row!.slice(3, 6)).toEqual([uk.stages.hr_interview, '', 'Зелений'])
  })
})

describe('planImport (FR-012…FR-016)', () => {
  const plan = (csv: string, extra: Partial<ImportContext> = {}) =>
    planImport(readCsv(csv), context(extra))

  it('US-2.6: a two-column table becomes applications in the first visible stage', () => {
    const result = plan('Title,Company\r\nDev,Acme\r\nQA,Globex', { hiddenStages: ['applied'] })
    expect(result.fatal).toBeNull()
    expect(result.items).toEqual([
      {
        title: 'Dev',
        company: 'Acme',
        url: null,
        stage: 'hr_interview',
        color: null,
        rejectionReason: null,
        fields: EMPTY_FIELDS,
        nextStep: null,
        createdAt: NOW,
        stageHistory: [{ stage: 'hr_interview', at: NOW }],
        notes: [],
      },
      expect.objectContaining({ title: 'QA' }),
    ])
  })

  it('reads the rejection reason in every language and as an id (spec 028 FR-041)', () => {
    const result = plan(
      'Title,Company,Stage,Rejection reason\r\n' +
        'a,x,Rejected,no response\r\nb,x,Відмова,Відмова з мого боку\r\nc,x,rejected,COMPANY\r\n' +
        'd,x,rejected,\r\ne,x,Offer,Other',
    )
    expect(result.errors).toEqual([])
    expect(result.items.map((item) => item.rejectionReason)).toEqual([
      'no_response',
      'declined',
      'company',
      null,
      // A reason outside Rejected is ignored
      null,
    ])
  })

  it('skips a row with an unknown rejection reason (spec 028 FR-041)', () => {
    const result = plan('Title,Company,Stage,Rejection reason\r\na,x,Rejected,ghosted')
    expect(result.items).toEqual([])
    expect(result.errors).toEqual([{ row: 2, field: 'rejectionReason', problem: 'invalid' }])
  })

  it('matches headers without case and spaces, in Ukrainian too, and ignores others', () => {
    const result = plan(' назва ;КОМПАНІЯ;Salary;етап\r\nDev;Acme;1000;Офер')
    expect(result.items[0]).toMatchObject({ title: 'Dev', company: 'Acme', stage: 'offered' })
  })

  it('accepts stage and colour names in both languages and ids', () => {
    const result = plan(
      'Title,Company,Stage,Colour\r\na,x,Offer,Red\r\nb,x,Відмова,сірий\r\nc,x,test_task,blue',
    )
    expect(result.items.map((item) => [item.stage, item.color])).toEqual([
      ['offered', 'red'],
      ['rejected', 'grey'],
      ['test_task', 'blue'],
    ])
  })

  it.each([
    ['Title', 'missingColumns'],
    ['Company,Notes', 'missingColumns'],
  ])('refuses a file without required columns: %s', (header, reason) => {
    expect(plan(`${header}\r\nx`).fatal).toMatchObject({ reason })
  })

  it('names the missing columns', () => {
    expect(plan('Stage\r\nx').fatal).toEqual({
      reason: 'missingColumns',
      columns: ['title', 'company'],
    })
  })

  it('refuses a file with only a header, or nothing', () => {
    expect(plan('Title,Company\r\n').fatal).toEqual({ reason: 'noRows' })
    expect(plan('').fatal).toEqual({ reason: 'noRows' })
  })

  it('NFR-004: refuses more than 5 000 rows', () => {
    const csv = 'Title,Company\r\n' + 'a,b\r\n'.repeat(IMPORT_LIMITS.rows + 1)
    expect(plan(csv).fatal).toEqual({ reason: 'tooManyRows' })
  })

  it('FR-014: skips rows with bad values and lists every problem by row number', () => {
    const result = plan(
      [
        'Title,Company,Link,Stage,Colour,Created,In stage since,Stage history',
        `,${'x'.repeat(201)},ftp://a,Hired,Pink,yesterday,soon,bad line`,
        'ok,x,,,,,,',
        `a,b,https://${'x'.repeat(2048)}`,
      ].join('\r\n'),
    )
    expect(result.items.map((item) => item.title)).toEqual(['ok'])
    expect(result.errors).toEqual([
      { row: 2, field: 'title', problem: 'required' },
      { row: 2, field: 'company', problem: 'tooLong' },
      { row: 2, field: 'url', problem: 'invalid' },
      { row: 2, field: 'stage', problem: 'invalid' },
      { row: 2, field: 'color', problem: 'invalid' },
      { row: 2, field: 'createdAt', problem: 'invalid' },
      { row: 2, field: 'inStageSince', problem: 'invalid' },
      { row: 2, field: 'history', problem: 'invalid' },
      { row: 4, field: 'url', problem: 'tooLong' },
    ])
  })

  it('FR-014: row numbers match the spreadsheet with empty and multi-line rows', () => {
    const result = plan('\r\nTitle,Company,Notes\r\nok,x,"two\nlines"\r\n\r\n,missing\r\n')
    expect(result.items.map((item) => item.title)).toEqual(['ok'])
    expect(result.errors).toEqual([{ row: 5, field: 'title', problem: 'required' }])
  })

  it('skips a note longer than the limit', () => {
    const result = plan(`Title,Company,Notes\r\na,b,${'x'.repeat(10_001)}`)
    expect(result.errors).toEqual([{ row: 2, field: 'notes', problem: 'tooLong' }])
  })

  it('FR-015: skips duplicates of the board and of earlier rows', () => {
    const result = plan('Title,Company,Link\r\n dev ,ACME,\r\nQA,Acme,\r\nqa,acme,', {
      existing: [app({ title: 'Dev', company: 'Acme' })],
    })
    expect(result.items.map((item) => item.title)).toEqual(['QA'])
    expect(result.duplicates).toBe(2)
  })

  it('FR-016: counts rows that go to hidden columns and keeps their stage', () => {
    const result = plan('Title,Company,Stage\r\na,x,Rejected\r\nb,x,Applied', {
      hiddenStages: ['rejected'],
    })
    expect(result.items.map((item) => item.stage)).toEqual(['rejected', 'applied'])
    expect(result.hidden).toBe(1)
  })

  it('removes the formula guard and treats a bare formula as text (NFR-002)', () => {
    const result = plan("Title,Company\r\n'=cmd,=SUM(A1)")
    expect(result.items[0]).toMatchObject({ title: '=cmd', company: '=SUM(A1)' })
  })

  it('builds history: sorted, and ends with the row stage at "In stage since"', () => {
    const result = plan(
      [
        'Title,Company,Stage,Created,In stage since,Stage history',
        'a,x,Offer,2026-11-01T10:00:00+02:00,2026-11-10T10:00:00+02:00,"2026-11-05T10:00:00+02:00 — HR interview\n2026-11-01T10:00:00+02:00 - Applied"',
        'b,x,Offer,2026-11-01T10:00:00+02:00,2026-11-10T10:00:00+02:00,',
        'c,x,Offer,2026-11-01T10:00:00+02:00,,',
      ].join('\r\n'),
    )
    expect(result.items.map((item) => item.stageHistory)).toEqual([
      [
        { stage: 'applied', at: '2026-11-01T08:00:00.000Z' },
        { stage: 'hr_interview', at: '2026-11-05T08:00:00.000Z' },
        { stage: 'offered', at: '2026-11-10T08:00:00.000Z' },
      ],
      [{ stage: 'offered', at: '2026-11-10T08:00:00.000Z' }],
      [{ stage: 'offered', at: '2026-11-01T08:00:00.000Z' }],
    ])
  })

  it('never puts the last change before the history it follows', () => {
    const result = plan(
      'Title,Company,Stage,In stage since,Stage history\r\na,x,Offer,2026-11-01,2026-11-05 — Applied',
    )
    expect(result.items[0]!.stageHistory.at(-1)).toEqual({
      stage: 'offered',
      at: '2026-11-05T00:00:00.000Z',
    })
  })

  it('reads notes: date lines start notes, free text is one note dated now', () => {
    const result = plan(
      'Title,Company,Notes\r\n' +
        'a,x,"[2026-11-02T10:00:00+02:00]\nfirst\n\nstill first\n\n[2026-11-06T10:00:00+02:00]\nsecond"\r\n' +
        'b,x,"just text\nwith lines"\r\n' +
        'c,x,"[2026-11-02T10:00:00+02:00]\n\n[not a date]\nkept"',
    )
    expect(result.items.map((item) => item.notes)).toEqual([
      [
        { text: 'second', createdAt: '2026-11-06T08:00:00.000Z' },
        { text: 'first\n\nstill first', createdAt: '2026-11-02T08:00:00.000Z' },
      ],
      [{ text: 'just text\nwith lines', createdAt: NOW }],
      [{ text: '[not a date]\nkept', createdAt: '2026-11-02T08:00:00.000Z' }],
    ])
  })
})

describe('extra fields (spec 014 FR-041, FR-042)', () => {
  const plan = (csv: string) => planImport(readCsv(csv), context())
  const header =
    'Title,Company,Salary from,Salary to,Currency,Salary period,Work format,Location,Source,Contact name,Contact details'

  it('reads every field, in both languages and as ids', () => {
    const result = plan(
      `${header}\r\n` +
        'a,x,3 000,4000,usd,Per month,Remote,Lviv,Djinni,Olena,t.me/olena\r\n' +
        'b,x,,50000,UAH,На рік,гібрид,,Реферал,,\r\n' +
        'c,x,,,EUR,,office,,Acme careers,,',
    )
    expect(result.errors).toEqual([])
    expect(result.items.map((item) => item.fields)).toEqual([
      {
        salary: { min: 3000, max: 4000, currency: 'USD', period: 'month' },
        workFormat: 'remote',
        location: 'Lviv',
        source: { kind: 'site', id: 'djinni' },
        contactName: 'Olena',
        contactDetails: 't.me/olena',
      },
      {
        ...EMPTY_FIELDS,
        salary: { min: null, max: 50000, currency: 'UAH', period: 'year' },
        workFormat: 'hybrid',
        source: { kind: 'channel', id: 'referral' },
      },
      // FR-003: a currency without an amount is not a salary
      { ...EMPTY_FIELDS, workFormat: 'office', source: { kind: 'custom', name: 'Acme careers' } },
    ])
  })

  it('skips rows that break the rules, with the field and the reason (FR-014)', () => {
    const result = plan(
      `${header}\r\n` +
        'a,x,3k,,USD,month,,,,,\r\n' +
        'b,x,5000,4000,USD,month,,,,,\r\n' +
        'c,x,100,,,,,,,,\r\n' +
        'd,x,100,,JPY,week,,,,,\r\n' +
        `e,x,,,,,moon,${'x'.repeat(101)},${'x'.repeat(61)},${'x'.repeat(101)},${'x'.repeat(201)}`,
    )
    expect(result.items).toEqual([])
    expect(result.errors).toEqual([
      { row: 2, field: 'salaryMin', problem: 'invalid' },
      { row: 3, field: 'salaryMin', problem: 'invalid' },
      { row: 4, field: 'currency', problem: 'required' },
      { row: 4, field: 'salaryPeriod', problem: 'required' },
      { row: 5, field: 'currency', problem: 'invalid' },
      { row: 5, field: 'salaryPeriod', problem: 'invalid' },
      { row: 6, field: 'workFormat', problem: 'invalid' },
      { row: 6, field: 'source', problem: 'tooLong' },
      { row: 6, field: 'location', problem: 'tooLong' },
      { row: 6, field: 'contactName', problem: 'tooLong' },
      { row: 6, field: 'contactDetails', problem: 'tooLong' },
    ])
  })
})

describe('round trip (FR-019, SC-001)', () => {
  const board = [
    app({
      title: 'Дизайнер, "senior" 🎨',
      company: '=Acme',
      url: 'https://acme.com/jobs?id=1&x=2',
      stage: 'technical_interview',
      color: 'purple',
      nextStep: { text: 'Call Olena, "HR"', date: '2026-11-26', time: '15:00' },
      createdAt: '2026-10-01T07:15:30.000Z',
      stageHistory: [
        { stage: 'applied', at: '2026-10-01T07:15:30.000Z' },
        { stage: 'hr_interview', at: '2026-10-03T12:00:00.000Z' },
        { stage: 'technical_interview', at: '2026-10-09T16:45:01.000Z' },
      ],
      notes: [
        {
          id: 'b',
          text: 'Line 1\nLine 2, "quoted"\n\n- dash',
          createdAt: '2026-10-04T09:00:00.000Z',
          updatedAt: null,
        },
        { id: 'a', text: '+380 phone', createdAt: '2026-10-02T09:00:00.000Z', updatedAt: null },
      ],
      // Spec 014 FR-043
      salary: { min: 3000, max: 4000, currency: 'EUR', period: 'year' },
      workFormat: 'hybrid',
      location: 'Kyiv, "UA"',
      source: { kind: 'channel', id: 'recruiter' },
      contactName: 'Olena',
      contactDetails: '=t.me/olena',
    }),
    app({
      title: 'Mine',
      stage: 'offered',
      source: { kind: 'custom', name: 'Acme careers' },
      salary: { min: null, max: 10, currency: 'UAH', period: 'month' },
    }),
    app({
      title: 'Plain',
      stage: 'rejected',
      rejectionReason: 'declined',
      source: { kind: 'site', id: 'djinni' },
    }),
  ]

  for (const [name, labels] of [
    ['en', EN],
    ['uk', UK],
  ] as const) {
    it(`export → import gives the same applications (${name})`, () => {
      const csv = writeCsv(exportTable(board, labels, kyiv))
      const result = planImport(readCsv(csv), context({ hiddenStages: ['rejected'] }))
      expect(result.errors).toEqual([])
      expect(result.items).toEqual(
        board.map(
          ({ title, company, url, stage, color, createdAt, stageHistory, notes, ...rest }) => ({
            title,
            company,
            url,
            stage,
            color,
            rejectionReason: rest.rejectionReason,
            fields: {
              salary: rest.salary,
              workFormat: rest.workFormat,
              location: rest.location,
              source: rest.source,
              contactName: rest.contactName,
              contactDetails: rest.contactDetails,
            },
            nextStep: rest.nextStep,
            createdAt,
            stageHistory,
            notes: notes.map(({ text, createdAt }) => ({ text, createdAt })),
          }),
        ),
      )
      expect(result.hidden).toBe(1)
    })
  }

  it('NFR-003: 1 000 applications with 5 notes each in well under 2 s', () => {
    const many = Array.from({ length: 1_000 }, (_, i) =>
      app({
        title: `Job ${i}`,
        notes: Array.from({ length: 5 }, (_, n) => ({
          id: `${i}-${n}`,
          text: `Note ${n} with, some "text"\nand a line`,
          createdAt: `2026-11-0${n + 1}T10:00:00.000Z`,
          updatedAt: null,
        })),
      }),
    )
    const start = performance.now()
    const result = planImport(readCsv(writeCsv(exportTable(many, EN))), context())
    expect(result.items).toHaveLength(1_000)
    expect(performance.now() - start).toBeLessThan(2_000)
  })
})

describe('next step (spec 015 FR-051…FR-053)', () => {
  const header = ['Title', 'Company', 'Next step', 'Next step date']

  it('exports the text and the local date, with the time when set', () => {
    const rows = exportTable(
      [
        app({ title: 'A', nextStep: { text: 'Call', date: '2026-11-26', time: '15:00' } }),
        app({ title: 'B', nextStep: { text: 'Send CV', date: '2026-11-27', time: null } }),
        app({ title: 'C' }),
      ],
      EN,
      kyiv,
    )
    expect(rows[0]!.slice(-2)).toEqual(['Next step', 'Next step date'])
    expect(rows.slice(1).map((row) => row.slice(-2))).toEqual([
      ['Call', '2026-11-26T15:00'],
      ['Send CV', '2026-11-27'],
      ['', ''],
    ])
  })

  it('imports both cells, in Ukrainian headers too; both empty is no step', () => {
    const result = planImport(
      [
        ['Назва', 'Компанія', 'Наступний крок', 'Дата наступного кроку'],
        ['A', 'Acme', ' Call ', '2026-11-26T15:00'],
        ['B', 'Acme', '', ''],
      ],
      context(),
    )
    expect(result.errors).toEqual([])
    expect(result.items.map((item) => item.nextStep)).toEqual([
      { text: 'Call', date: '2026-11-26', time: '15:00' },
      null,
    ])
  })

  it('skips a text without a valid date, and a date without text (FR-052)', () => {
    const result = planImport(
      [
        header,
        ['A', 'Acme', 'Call', ''],
        ['B', 'Acme', 'Call', '26.11.2026'],
        ['C', 'Acme', '', '2026-11-26'],
        ['D', 'Acme', 'x'.repeat(201), '2026-11-26'],
        ['E', 'Acme', 'a\nb', '2026-11-26'],
      ],
      context(),
    )
    expect(result.items).toEqual([])
    expect(result.errors).toEqual([
      { row: 2, field: 'nextStepDate', problem: 'required' },
      { row: 3, field: 'nextStepDate', problem: 'invalid' },
      { row: 4, field: 'nextStep', problem: 'required' },
      { row: 5, field: 'nextStep', problem: 'tooLong' },
      { row: 6, field: 'nextStep', problem: 'invalid' },
    ])
  })
})
