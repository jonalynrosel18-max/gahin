import { t } from '../lib/i18n'
import { byDue } from '../lib/budget'
import type { Action } from '../lib/budget'
import { formatPeso } from '../lib/money'
import type { Rollover, State } from '../lib/types'
import { Peso, SectionTitle, Sheet, card } from './ui'
import { useFeedback } from './feedback'

export function RolloverPrompt({
  rollover,
  state,
  dispatch,
  notify,
  onClose,
}: {
  rollover: Rollover
  state: State
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const debts = state.debts.filter((d) => d.balance > 0).sort((a, b) => a.balance - b.balance)
  const goals = state.buckets.filter((b) => b.category === 'event').sort(byDue)
  const option = `${card} flex w-full justify-between gap-3 px-4 py-3 text-left text-sm font-medium`

  const { ask } = useFeedback()

  function choose(to: Extract<Action, { type: 'rollover' }>['to'], message: string) {
    ask({
      title: t('Use {amount} / month this way?', { amount: formatPeso(rollover.amount) }),
      detail: message,
      onYes: () => {
        dispatch({ type: 'rollover', id: rollover.id, to })
        notify(message)
      },
    })
  }

  return (
    <Sheet title={`${t('Paid off!')} 🎉`} onClose={onClose}>
      <p className="mb-3 text-sm">
        {t('{name} is paid off. Where should {amount} / month go?', { name: rollover.name, amount: formatPeso(rollover.amount) })}
      </p>
      <div className="space-y-2">
        {debts.length > 0 && <SectionTitle>{t('Next debt')}</SectionTitle>}
        {debts.map((d, i) => (
          <button
            key={d.id}
            type="button"
            className={option}
            onClick={() => choose({ kind: 'debt', id: d.id }, t('Added to {name}', { name: d.name }))}
          >
            <span className="truncate">
              {d.name}
              {i === 0 && <span className="ml-2 text-xs text-sage-ink">{t('Recommended')}</span>}
            </span>
            <Peso value={d.balance} className="text-muted" />
          </button>
        ))}
        {goals.length > 0 && <SectionTitle>{t('Jan–Dec goals')}</SectionTitle>}
        {goals.map((b) => (
          <button
            key={b.id}
            type="button"
            className={option}
            onClick={() => choose({ kind: 'bucket', id: b.id }, t('Added to {name}', { name: b.name }))}
          >
            <span className="truncate">{b.name}</span>
            <Peso value={b.target} className="text-muted" />
          </button>
        ))}
        <button type="button" className={option} onClick={() => choose({ kind: 'free' }, t('Kept in Safe to Spend'))}>
          {t('Keep it in Safe to Spend')}
        </button>
      </div>
    </Sheet>
  )
}
