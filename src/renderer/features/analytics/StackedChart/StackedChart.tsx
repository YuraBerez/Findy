import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BarChart, ChartLegend } from '@ui'
import type { BucketLabels } from '../useBucketLabels'
import { ChartCard } from '../ChartCard'

export interface StackedSeries {
  key: string
  label: string
  /** A CSS colour token */
  color: string
  values: number[]
}

interface Props {
  title: string
  /** Accessible name of the legend */
  legend: string
  labels: BucketLabels
  series: StackedSeries[]
  /** Texts of one bar: an item, all items, no items (spec 005 FR-025) */
  text: {
    item(label: string, count: number): string
    value(date: string, list: string): string
    none(date: string): string
  }
}

/**
 * Values per bucket, stacked, with a legend that turns series on and off and a table view
 * (spec 005 FR-021, FR-026). Used for stages (spec 005) and rejection reasons (spec 028).
 */
export function StackedChart({ title, legend, labels, series, text }: Props) {
  const { t, i18n } = useTranslation()
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const shown = series.filter((s) => !off.has(s.key))

  const describe = (i: number) => {
    const parts = shown.filter((s) => s.values[i]).map((s) => text.item(s.label, s.values[i]!))
    if (parts.length === 0) return text.none(labels.long[i]!)
    return text.value(
      labels.long[i]!,
      new Intl.ListFormat(i18n.language, { type: 'unit' }).format(parts),
    )
  }

  const toggle = (key: string) => {
    const next = new Set(off)
    if (!next.delete(key)) next.add(key)
    setOff(next)
  }

  return (
    <ChartCard
      title={title}
      table={{
        columns: [t('analytics.table.period'), ...shown.map((s) => s.label)],
        rows: labels.long.map((label, i) => [label, ...shown.map((s) => s.values[i]!)]),
      }}
    >
      <ChartLegend
        label={legend}
        items={series.map((s) => ({
          key: s.key,
          label: s.label,
          color: s.color,
          shown: !off.has(s.key),
        }))}
        onToggle={toggle}
      />
      <BarChart
        label={title}
        categories={labels.short}
        series={shown.map((s) => ({ key: s.key, color: s.color, values: s.values }))}
        describe={describe}
        hint={t('analytics.chartHint')}
      />
    </ChartCard>
  )
}
