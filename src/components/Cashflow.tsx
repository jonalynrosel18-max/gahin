import { useState } from 'react'
import { MONTHS } from '../lib/dates'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { projectYear } from '../lib/tools'
import type { State } from '../lib/types'
import { Peso, Segmented, SectionTitle, card } from './ui'

export function Cashflow({ state, today }: { state: State; today: string }) {
  const [thisYear, thisMonth] = today.split('-').map(Number)
  // In December the year worth looking at is the next one.
  const [year, setYear] = useState(thisMonth === 12 ? thisYear + 1 : thisYear)
  const months = projectYear(state, year)
  const largest = Math.max(1, ...months.map((m) => Math.max(m.income, m.out)))

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Projected cashflow')}</SectionTitle>
      <Segmented
        label={t('Year')}
        value={String(year)}
        onChange={(y) => setYear(Number(y))}
        options={[thisYear, thisYear + 1].map((y) => [String(y), String(y)])}
      />
      {state.settings.incomes.every((i) => i.amount === 0) && (
        <p className="text-xs text-muted">{t('Add your income in Settings to see what is left each month.')}</p>
      )}
      <ul className={`${card} divide-y divide-line`}>
        {months.map((m) => (
          <li
            key={m.month}
            className={`px-4 py-2 ${year === thisYear && m.month < thisMonth ? 'opacity-50' : ''}`}
          >
            <div className="flex justify-between text-sm">
              <span className="font-medium">{MONTHS[m.month - 1]}</span>
              <span className={`font-semibold ${m.net < 0 ? 'text-danger' : 'text-sage-ink'}`}>
                {m.net > 0 ? '+' : ''}
                <Peso value={m.net} />
              </span>
            </div>
            <div aria-hidden className="my-1 space-y-0.5">
              <div className="h-1 rounded-full bg-sage" style={{ width: `${(m.income / largest) * 100}%` }} />
              <div className="h-1 rounded-full bg-moss" style={{ width: `${(m.out / largest) * 100}%` }} />
            </div>
            <p className="text-xs text-muted">
              {t('In {income} · Out {out}', { income: formatPeso(m.income), out: formatPeso(m.out) })}
              {m.events > 0 && ` · ${t('incl. events {amount}', { amount: formatPeso(m.events) })}`}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">
        {t('An estimate from your income, monthly bills, debts, yearly goals and wants cap. Tithes and daily spending are not included.')}
      </p>
    </section>
  )
}
