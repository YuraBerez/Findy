import { useTranslation } from 'react-i18next'
import { REASON_KEYS, type ReasonKey } from '@domain/rejection'

/** Spec 028: translated names of the reasons and of "No reason", and their chart colours */
export function useReasonNames() {
  const { t } = useTranslation()
  const name = (key: ReasonKey) =>
    key === 'none' ? t('rejection.none') : t(`rejection.reasons.${key}`)
  return {
    name,
    options: REASON_KEYS.map((key) => ({ key, label: name(key) })),
  }
}

/** FR-011, FR-024: one token per reason and theme (global.css) */
export function reasonColor(key: ReasonKey): string {
  return `var(--chart-reason-${key})`
}
