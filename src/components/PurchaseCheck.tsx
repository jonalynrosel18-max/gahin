import { t } from '../lib/i18n'
import { useState } from 'react'
import { dueDate, remaining } from '../lib/budget'
import { cutoffsLeft, formatDay } from '../lib/dates'
import { formatPeso } from '../lib/money'
import { dailyBudget, previewPurchase } from '../lib/tools'
import type { Centavos, State } from '../lib/types'
import { Field, MoneyInput, Peso, Sheet, card } from './ui'

export function PurchaseCheck({ state, today, onClose }: { state: State; today: string; onClose: () => void }) {
  const [price, setPrice] = useState<Centavos>(0)
  const result = previewPurchase(state, price, today)
  const { payday } = dailyBudget(state, today)

  return (
    <Sheet title={t('Can I afford this?')} onClose={onClose}>
      <div className="space-y-3">
        <Field label={t('Price')}>
          <MoneyInput label={t('Price')} value={price} onChange={setPrice} />
        </Field>
        {price > 0 && (
          <div aria-live="polite" className="space-y-3">
            <div className={`${card} p-4`}>
              <p
                className={`text-lg font-semibold ${
                  result.verdict === 'fits' ? 'text-sage-ink' : result.verdict === 'no' ? 'text-danger' : ''
                }`}
              >
                {result.verdict === 'fits' && t('Yes, it fits.')}
                {result.verdict === 'delays' && t('Careful — it eats into your buckets.')}
                {result.verdict === 'no' && t('Not yet.')}
              </p>
              <p className="mt-2 text-sm text-muted">{state.settings.pay.kind === 'none'
                  ? t('Daily budget for the next 7 days')
                  : t('Daily budget until {date}', { date: formatDay(payday) })}</p>
              <p className="text-lg font-medium">
                <Peso value={result.before} /> → <Peso value={result.after} />
              </p>
            </div>
            {result.verdict === 'delays' && (
              <ul className={`${card} divide-y divide-line`}>
                {result.delayed.map(({ bucket, taken }) => {
                  const cutoffs = cutoffsLeft(today, dueDate(bucket), state.coveredThrough, state.settings.pay)
                  return (
                    <li key={bucket.id} className="px-4 py-3 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="truncate font-medium">{bucket.name}</span>
                        <span className="shrink-0">
                          −<Peso value={taken} />
                        </span>
                      </div>
                      {bucket.category === 'emergency' ? (
                        <p className="text-xs text-danger">{t('This eats into your emergency fund.')}</p>
                      ) : (
                      <p className="text-xs text-muted">
                        {t(
                          state.settings.pay.kind === 'none'
                            ? 'Then needs {amount} per week. Weeks left: {n}'
                            : 'Then needs {amount} per payday. Paydays left: {n}',
                          {
                          amount: formatPeso(Math.ceil((remaining(state, bucket) + taken) / cutoffs)),
                          n: cutoffs,
                          },
                        )}
                      </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="text-xs text-muted">{t('Preview only — nothing is saved.')}</p>
          </div>
        )}
      </div>
    </Sheet>
  )
}
