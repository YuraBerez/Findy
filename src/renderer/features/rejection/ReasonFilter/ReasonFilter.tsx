import { useTranslation } from 'react-i18next'
import type { ReasonFilter as Filter } from '@domain/rejection'
import { Field, Select } from '@ui'
import { useReasonNames } from '../useReasonNames'
import styles from './ReasonFilter.module.css'

interface Props {
  value: Filter
  onChange(filter: Filter): void
}

/** Spec 028 US-4, FR-030: show only the rejections with one reason, or "No reason". */
export function ReasonFilter({ value, onChange }: Props) {
  const { t } = useTranslation()
  const names = useReasonNames()
  return (
    <div className={styles.filter}>
      <Field label={t('rejection.filter')} hideLabel>
        {(control) => (
          <Select
            {...control}
            block
            className={styles.select}
            data-testid="reason-filter"
            value={value}
            onChange={(event) => onChange(event.target.value as Filter)}
          >
            <option value="all">{t('rejection.filterAll')}</option>
            {names.options.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  )
}
