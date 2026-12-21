import { useTranslation } from 'react-i18next'
import type { RejectionData } from '@domain/rejection'
import { ShareBars } from '@ui'
import { formatShare } from '../../../format'
import { reasonColor, useReasonNames } from '../../rejection'
import { ChartCard } from '../ChartCard'
import styles from './RejectionReasons.module.css'

/** Spec 028 US-3.1, FR-021: the count and share of each reason and "No reason". */
export function RejectionReasons({ data }: { data: RejectionData }) {
  const { t, i18n } = useTranslation()
  const names = useReasonNames()
  const share = (value: number) => formatShare(value, i18n.language)
  return (
    <ChartCard
      title={t('analytics.rejections.reasonsTitle')}
      table={{
        columns: [
          t('analytics.table.reason'),
          t('analytics.table.rejections'),
          t('analytics.table.share'),
        ],
        rows: data.byReason.map((row) => [names.name(row.key), row.count, share(row.share)]),
      }}
    >
      {/* The edge case of the spec: these count applications now in Rejected */}
      <p className={styles.hint}>{t('analytics.rejections.hint')}</p>
      {data.total === 0 ? (
        <p className={styles.hint}>{t('analytics.rejections.empty')}</p>
      ) : (
        <ShareBars
          testId="rejection-reasons"
          items={data.byReason.map((row) => ({
            key: row.key,
            label: names.name(row.key),
            color: reasonColor(row.key),
            count: row.count,
            share: row.share,
            shareText: share(row.share),
          }))}
        />
      )}
    </ChartCard>
  )
}
