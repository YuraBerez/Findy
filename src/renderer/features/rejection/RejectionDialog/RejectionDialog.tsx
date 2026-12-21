import { useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { REJECTION_REASONS, type RejectionReason } from '@domain/rejection'
import type { Application } from '@shared/ipc'
import { Button, Dialog } from '@ui'
import { useReasonNames } from '../useReasonNames'
import styles from './RejectionDialog.module.css'

interface Props {
  application: Application
  /** FR-002: the choice is saved at once */
  onChoose(reason: RejectionReason): void
  /** FR-004: closed without a choice; the application stays without a reason */
  onClose(): void
}

const NEXT: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

/**
 * Spec 028 US-1: why the application was rejected. The move is already saved; each choice
 * is one button, Tab and the arrow keys move between them (FR-051).
 */
export function RejectionDialog({ application, onChoose, onClose }: Props) {
  const { t } = useTranslation()
  const names = useReasonNames()
  const group = useRef<HTMLDivElement>(null)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = NEXT[event.key]
    if (!step) return
    const buttons = [...(group.current?.querySelectorAll('button') ?? [])]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    event.preventDefault()
    buttons[(at + step + buttons.length) % buttons.length]?.focus()
  }

  return (
    <Dialog
      title={t('rejection.dialogTitle')}
      onClose={onClose}
      closeLabel={t('common.close')}
      testId="rejection-dialog"
    >
      <p>{t('rejection.dialogText', { title: application.title, company: application.company })}</p>
      <div
        ref={group}
        role="group"
        aria-label={t('rejection.choices')}
        className={styles.choices}
        onKeyDown={onKeyDown}
      >
        {REJECTION_REASONS.map((reason, index) => (
          <Button key={reason} autoFocus={index === 0} onClick={() => onChoose(reason)}>
            {names.name(reason)}
          </Button>
        ))}
      </div>
    </Dialog>
  )
}
