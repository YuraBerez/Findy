import { useTranslation } from 'react-i18next'
import type { StageSeries } from '@domain/analytics'
import type { BucketLabels } from '../useBucketLabels'
import { StackedChart } from '../StackedChart'

interface Props {
  labels: BucketLabels
  /** Visible stages in board order (FR-015) */
  series: StageSeries[]
}

/** US-3, FR-021: stage entries per bucket, stacked; the legend turns stages on and off. */
export function StagesChart({ labels, series }: Props) {
  const { t } = useTranslation()
  return (
    <StackedChart
      title={t('analytics.stages.title')}
      legend={t('analytics.stages.legend')}
      labels={labels}
      series={series.map((s) => ({
        key: s.stage,
        label: t(`stages.${s.stage}`),
        color: `var(--chart-${s.stage})`,
        values: s.values,
      }))}
      text={{
        item: (stage, count) => t('analytics.stages.item', { stage, count }),
        value: (date, list) => t('analytics.stages.value', { date, list }),
        none: (date) => t('analytics.stages.none', { date }),
      }}
    />
  )
}
