import { expect, type Locator, type Page } from '@playwright/test'
import { BaseComponent } from 'playwright-e2e-kit'

export type Reason = 'Rejected by the company' | 'No response' | 'I declined' | 'Other'

/** Spec 028: the question after a move to Rejected, in English. */
export class RejectionDialogScreen extends BaseComponent {
  private readonly dialog: Locator

  constructor(page: Page) {
    super(page)
    this.dialog = page.getByTestId('rejection-dialog')
  }

  private choice(reason: Reason): Locator {
    return this.dialog.getByRole('button', { name: reason, exact: true })
  }

  /** US-1.1, FR-051: the four choices, the first one focused */
  async verifyAsked(title: string): Promise<void> {
    await expect(this.dialog.getByRole('heading')).toHaveText('Why was it rejected?')
    await expect(this.dialog).toContainText(title)
    await expect(
      this.dialog.getByRole('group', { name: 'Rejection reason' }).getByRole('button'),
    ).toHaveText(['Rejected by the company', 'No response', 'I declined', 'Other'])
    await expect(this.choice('Rejected by the company')).toBeFocused()
  }

  async verifyNoDialog(): Promise<void> {
    await expect(this.dialog).toHaveCount(0)
  }

  /**
   * After a mouse drag, dnd-kit swallows clicks for a moment (its guard against the click
   * that ends a drag), and the dialog opens faster than a person clicks; so try again.
   */
  async choose(reason: Reason): Promise<void> {
    await expect(this.choice(reason)).toBeVisible()
    await expect(async () => {
      if ((await this.dialog.count()) > 0) await this.choice(reason).click()
      await expect(this.dialog).toHaveCount(0, { timeout: 500 })
    }).toPass()
  }

  /** FR-051: from the focused first choice, arrow keys move the focus; Enter picks it */
  async chooseWithKeyboard(
    steps: { key: 'ArrowDown' | 'ArrowUp'; reaches: Reason }[],
  ): Promise<void> {
    let current: Reason = 'Rejected by the company'
    for (const step of steps) {
      await this.choice(current).press(step.key)
      await expect(this.choice(step.reaches)).toBeFocused()
      current = step.reaches
    }
    await this.choice(current).press('Enter')
  }

  /** US-1.3 */
  async close(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Close' }).click()
  }

  async closeWithEscape(): Promise<void> {
    await this.choice('Rejected by the company').press('Escape')
  }
}
