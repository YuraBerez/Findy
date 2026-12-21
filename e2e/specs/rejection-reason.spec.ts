import { expect, test } from '../fixtures/app'

test.describe('rejection reason (spec 028)', () => {
  test(
    'US-1, US-2: a drag to Rejected asks; the label shows; details change it; a move out clears it',
    { tag: '@critical' },
    async ({ findy }) => {
      const { board, rejectionDialog, details } = findy.pages
      await findy.api.seed([
        { title: 'Frontend Developer', stage: 'hr_interview' },
        { title: 'QA Engineer', stage: 'applied' },
      ])
      // Fewer columns, so Rejected is on screen for the drag
      await findy.api.setHiddenStages(['test_task', 'c_level_interview', 'offered'])
      await findy.refresh()

      await test.step('US-1.1, FR-002: the move is saved and the question shows', async () => {
        await board.dragCard('Frontend Developer', { stage: 'rejected' })
        await rejectionDialog.verifyAsked('Frontend Developer')
        await board.verifyCards('rejected', ['Frontend Developer'])
      })
      await test.step('US-1.2, FR-010: a choice shows the label on the card', async () => {
        await rejectionDialog.choose('No response')
        await rejectionDialog.verifyNoDialog()
        await board.verifyReasonLabel('Frontend Developer', 'No response')
      })
      await test.step('US-1.3: closed without a choice → no label', async () => {
        await board.moveWithMenu('QA Engineer', 'Rejected')
        await rejectionDialog.verifyAsked('QA Engineer')
        await rejectionDialog.close()
        await rejectionDialog.verifyNoDialog()
        await board.verifyReasonLabel('QA Engineer', null)
      })
      await test.step('US-2.2, FR-007: the details change the reason at once', async () => {
        await board.openCard('QA Engineer')
        await details.verifyRejectionReason('No reason')
        await details.chooseRejectionReason('I declined')
        await details.close()
        await board.verifyReasonLabel('QA Engineer', 'I declined')
      })
      await test.step('US-2.3, US-2.4: a move out clears it; the field is gone', async () => {
        await board.moveWithMenu('Frontend Developer', 'HR interview')
        await rejectionDialog.verifyNoDialog()
        await board.openCard('Frontend Developer')
        await details.verifyRejectionReason(null)
        await details.close()
        const state = await findy.api.state()
        expect(
          state.applications.find((app) => app.title === 'Frontend Developer')!.rejectionReason,
        ).toBeNull()
      })
      await test.step('NFR-002: the reason survives a restart', async () => {
        const { board: again } = await findy.restart()
        await again.verifyReasonLabel('QA Engineer', 'I declined')
      })
    },
  )

  test('FR-051: keyboard move, arrow keys and Enter; Escape keeps no reason', async ({ findy }) => {
    const { board, rejectionDialog } = findy.pages
    await findy.api.seed([
      { title: 'Backend Engineer', stage: 'offered' },
      { title: 'Data Analyst', stage: 'applied' },
    ])
    await findy.refresh()

    await test.step('a keyboard move asks; arrows move the focus; Enter chooses', async () => {
      await board.moveWithKeyboard('Backend Engineer', 'offered', [
        { key: 'ArrowRight', reaches: 'rejected' },
      ])
      await rejectionDialog.verifyAsked('Backend Engineer')
      await rejectionDialog.chooseWithKeyboard([
        { key: 'ArrowDown', reaches: 'No response' },
        { key: 'ArrowDown', reaches: 'I declined' },
        { key: 'ArrowUp', reaches: 'No response' },
      ])
      await rejectionDialog.verifyNoDialog()
      await board.verifyCardFocused('rejected', 'Backend Engineer')
      await board.verifyReasonLabel('Backend Engineer', 'No response')
    })
    await test.step('Escape closes without a reason', async () => {
      await board.moveWithMenu('Data Analyst', 'Rejected')
      await rejectionDialog.verifyAsked('Data Analyst')
      await rejectionDialog.closeWithEscape()
      await rejectionDialog.verifyNoDialog()
      await board.verifyReasonLabel('Data Analyst', null)
    })
  })

  test('US-4: the Rejected column filters by reason, with the search', async ({ findy }) => {
    const { board } = findy.pages
    await findy.api.seed([
      { title: 'Ghosted Dev', stage: 'rejected', rejectionReason: 'no_response' },
      { title: 'Declined Dev', stage: 'rejected', rejectionReason: 'declined' },
      { title: 'Ghosted QA', stage: 'rejected', rejectionReason: 'no_response' },
      { title: 'Silent Dev', stage: 'rejected' },
      { title: 'Open Dev', stage: 'applied' },
    ])
    await findy.refresh()

    await board.filterRejected('No response')
    await board.verifyCards('rejected', ['Ghosted Dev', 'Ghosted QA'])
    await board.verifyColumnCount('rejected', 2)
    // FR-030: the other columns are not filtered
    await board.verifyCards('applied', ['Open Dev'])

    await board.search('Dev')
    await board.verifyCards('rejected', ['Ghosted Dev'])

    await board.filterRejected('No reason')
    await board.verifyCards('rejected', ['Silent Dev'])

    await board.filterRejected('All reasons')
    await board.verifyCards('rejected', ['Ghosted Dev', 'Declined Dev', 'Silent Dev'])
  })

  test('US-3: analytics by reason and by the stage before the rejection', async ({ findy }) => {
    const { board, analytics } = findy.pages
    await findy.api.seed([
      { title: 'A', stage: 'hr_interview' },
      { title: 'B', stage: 'technical_interview' },
      { title: 'C', stage: 'rejected', rejectionReason: 'declined' },
      { title: 'D', stage: 'applied' },
    ])
    await findy.refresh()
    await board.moveWithMenu('A', 'Rejected')
    await findy.pages.rejectionDialog.choose('Rejected by the company')
    await board.moveWithMenu('B', 'Rejected')
    await findy.pages.rejectionDialog.choose('Rejected by the company')

    await analytics.openTab('Analytics')
    // The reason × stage table must not make the window scroll (one scroll, the panel)
    expect(await findy.api.hasVerticalScroll()).toBe(false)
    await analytics.verifyTable('Rejections by reason', [
      ['Rejected by the company', '2', /^66[.,]7\s?%$/],
      ['No response', '0', /0/],
      ['I declined', '1', /^33[.,]3\s?%$/],
      ['Other', '0', /0/],
      ['No reason', '0', /0/],
    ])
    await analytics.verifyPlainTable(
      'Where rejections happen',
      ['Reason', 'Applied', 'HR interview', 'Technical interview', 'Total'],
      [
        ['Rejected by the company', '0', '1', '1', '2'],
        ['I declined', '1', '0', '0', '1'],
      ],
    )
    await analytics.verifyLegend('Rejections over time', [
      'Rejected by the company',
      'No response',
      'I declined',
      'Other',
      'No reason',
    ])
  })
})
