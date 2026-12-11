import { useState } from 'react'
import { t } from '../lib/i18n'
import { spending } from '../lib/tools'
import { SPEND } from '../lib/types'
import type { Entry, Spend } from '../lib/types'
import { Peso, Segmented, SectionTitle, card } from './ui'

const labels = (): Record<Spend, string> => ({
  needs: t('Needs (bills & debt)'),
  goals: t('Jan–Dec goals'),
  tithe: t('Tithes'),
  wants: t('Wants'),
  other: t('Other'),
})

export function Analytics({ entries, today }: { entries: Entry[]; today: string }) {
  const [range, setRange] = useState<'month' | 'all'>('month')
  const totals = spending(entries, range === 'month' ? today.slice(0, 7) : '')
  const largest = Math.max(...SPEND.map((k) => totals[k]))
  const sum = SPEND.reduce((n, k) => n + totals[k], 0)

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Where the money went')}</SectionTitle>
      <Segmented
        label={t('Period')}
        value={range}
        onChange={setRange}
        options={[
          ['month', t('This month')],
          ['all', t('All time')],
        ]}
      />
      <div className={`${card} space-y-3 p-4`}>
        {sum === 0 ? (
          <p className="text-sm text-muted">{t('No spending logged yet.')}</p>
        ) : (
          SPEND.map((k) => (
            <div key={k}>
              <div className="flex justify-between gap-3 text-sm">
                <span>{labels()[k]}</span>
                <span className="font-medium">
                  <Peso value={totals[k]} /> <span className="text-muted">{Math.round((totals[k] / sum) * 100)}%</span>
                </span>
              </div>
              <div aria-hidden className="mt-1 h-1.5 rounded-full bg-line">
                <div className="h-full rounded-full bg-sage" style={{ width: `${(totals[k] / largest) * 100}%` }} />
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
