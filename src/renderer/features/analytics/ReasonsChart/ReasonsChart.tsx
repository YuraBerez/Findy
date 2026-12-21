import { useTranslation } from 'react-i18next'
import type { RejectionData } from '@domain/rejection'
import { reasonColor, useReasonNames } from '../../rejection'
import type { BucketLabels } from '../useBucketLabels'
import { StackedChart } from '../StackedChart'

interface Props {
  labels: BucketLabels
  series: RejectionData['series']
}

/** Spec 028 US-3.3, FR-023: rejections per bucket, split by reason. */
export function ReasonsChart({ labels, series }: Props) {
  const { t } = useTranslation()
  const names = useReasonNames()
  return (
    <StackedChart
      title={t('analytics.rejections.chartTitle')}
      legend={t('analytics.rejections.legend')}
      labels={labels}
      series={series.map((s) => ({
        key: s.key,
        label: names.name(s.key),
        color: reasonColor(s.key),
        values: s.values,
      }))}
      text={{
        item: (reason, count) => t('analytics.rejections.item', { reason, count }),
        value: (date, list) => t('analytics.rejections.value', { date, list }),
        none: (date) => t('analytics.rejections.none', { date }),
      }}
    />
  )
}
