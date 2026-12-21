import styles from './ShareBars.module.css'

export interface ShareBar {
  key: string
  label: string
  /** A CSS colour, e.g. `var(--chart-applied)` */
  color: string
  count: number
  /** Width of the bar, 0…1 */
  share: number
  /** The share as text, e.g. "25 %" */
  shareText: string
}

/** One row per item: name, a bar of its share, the count and the share (spec 005, 028). */
export function ShareBars({ items, testId }: { items: ShareBar[]; testId?: string }) {
  return (
    <ol className={styles.rows} data-testid={testId}>
      {items.map((item) => (
        <li key={item.key} className={styles.row}>
          <span className={styles.name}>{item.label}</span>
          <span className={styles.track} aria-hidden="true">
            <span
              className={styles.bar}
              style={{ width: `${item.share * 100}%`, background: item.color }}
            />
          </span>
          <span className={styles.value}>
            {item.count} <span className={styles.share}>({item.shareText})</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
