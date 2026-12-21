import { useTranslation } from 'react-i18next'
import { isRejectionReason, type RejectionReason } from '@domain/rejection'
import { Field, Select } from '@ui'
import { useReasonNames } from '../useReasonNames'

interface Props {
  value: RejectionReason | null
  /** FR-007: saved at once, not with "Save changes" */
  onChange(reason: RejectionReason | null): void
}

/** Spec 028 US-2: the reason of an application in Rejected; "No reason" removes it. */
export function RejectionReasonField({ value, onChange }: Props) {
  const { t } = useTranslation()
  const names = useReasonNames()
  return (
    <Field label={t('rejection.field')}>
      {(control) => (
        <Select
          {...control}
          block
          data-testid="rejection-reason"
          value={value ?? 'none'}
          onChange={(event) => {
            const key = event.target.value
            onChange(isRejectionReason(key) ? key : null)
          }}
        >
          {names.options.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  )
}
