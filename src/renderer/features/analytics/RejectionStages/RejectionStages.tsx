import { useTranslation } from 'react-i18next'
import type { RejectionData } from '@domain/rejection'
import { DataTable, Section } from '@ui'
import { useReasonNames } from '../../rejection'
import styles from './RejectionStages.module.css'

/**
 * Spec 028 US-3.2, FR-022: rejections for each reason and the stage just before them. A
 * table is the chart here: it reads the same with and without colour (FR-024).
 */
export function RejectionStages({ data }: { data: RejectionData }) {
  const { t } = useTranslation()
  const names = useReasonNames()
  const title = t('analytics.rejections.stagesTitle')
  return (
    <div className={styles.card}>
      <Section title={title}>
        <p className={styles.hint}>{t('analytics.rejections.stagesHint')}</p>
        {data.total === 0 ? (
          <p className={styles.hint}>{t('analytics.rejections.empty')}</p>
        ) : (
          <DataTable
            caption={title}
            columns={[
              t('analytics.table.reason'),
              ...data.stages.map((stage) => t(`stages.${stage}`)),
              t('analytics.rejections.total'),
            ]}
            rows={data.byStage
              .filter((row) => row.total > 0)
              .map((row) => [names.name(row.key), ...row.counts, row.total])}
          />
        )}
      </Section>
    </div>
  )
}
