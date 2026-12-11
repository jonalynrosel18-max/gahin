import { ChevronDown } from 'lucide-react'
import type { Action } from '../lib/budget'
import { dueStatus, owedOn, paidOn } from '../lib/clients'
import { formatDay, formatStamp } from '../lib/dates'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Payment, Project, State } from '../lib/types'
import { DangerButton, Peso, Progress, card, quietButton } from './ui'
import { useFeedback } from './feedback'

export function ProjectCard({
  project,
  state,
  today,
  dispatch,
  notify,
  onEdit,
  onPay,
}: {
  project: Project
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string, tone?: 'done' | 'warn') => void
  onEdit: () => void
  onPay: () => void
}) {
  const paid = paidOn(project)
  const owed = owedOn(project)
  const status = dueStatus(project, today)
  const badge = {
    paid: { text: t('Fully paid'), tone: 'text-sage-ink' },
    overdue: { text: t('Overdue'), tone: 'text-danger' },
    today: { text: t('Due today'), tone: 'text-due' },
    soon: { text: t('Due in {n}d', { n: status.days }), tone: status.days <= 7 ? 'text-due' : 'text-muted' },
  }[status.kind]

  const { ask } = useFeedback()

  function undo(payment: Payment) {
    if (payment.credited && state.balances[payment.walletId] < payment.amount) {
      return notify(
        t('{wallet} only has {amount}', {
          wallet: WALLET_NAMES[payment.walletId],
          amount: formatPeso(state.balances[payment.walletId]),
        }),
        'warn',
      )
    }
    ask({
      title: t('Undo this payment?'),
      detail: `${project.client} · ${formatPeso(payment.amount)}`,
      yes: t('Undo'),
      danger: true,
      onYes: () => {
        dispatch({ type: 'undoPayment', id: project.id, paymentId: payment.id })
        notify(t('Payment removed'))
      },
    })
  }

  return (
    <article aria-label={project.name} className={`${card} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 truncate text-sm font-semibold">{project.name}</h2>
        <span className={`shrink-0 rounded-md border border-line px-1.5 py-0.5 text-xs font-medium ${badge.tone}`}>
          {badge.text}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-muted">
        {project.client} · {WALLET_NAMES[project.walletId]}
      </p>
      <p className="text-xs text-muted">
        {t('Agreed due date: {date}', { date: `${formatDay(project.due)}, ${project.due.slice(0, 4)}` })}
      </p>

      <div className="mt-3">
        <Progress value={paid} max={project.fee} />
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
        {(
          [
            [t('Total fee'), project.fee],
            [t('Paid so far'), paid],
            [t('Balance left'), owed],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-medium">
              <Peso value={value} />
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 flex gap-2">
        {owed > 0 && (
          <button type="button" className={quietButton} onClick={onPay}>
            {t('Log payment')}
          </button>
        )}
        <button type="button" className={quietButton} onClick={onEdit}>
          {t('Edit')}
        </button>
      </div>

      <details className="group mt-3 border-t border-line pt-2">
        <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-xs font-medium text-muted">
          {t('Payment history & timestamps ({n})', { n: project.payments.length })}
          <ChevronDown size={14} aria-hidden className="group-open:rotate-180" />
        </summary>
        <p className="py-1 text-xs text-muted">{t('Project created {date}', { date: formatStamp(project.createdAt) })}</p>
        <ul className="divide-y divide-line">
          {project.payments.map((x) => (
            <li key={x.id} className="py-2">
              <div className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  {x.note === 'Downpayment' ? t('Downpayment') : x.note || t('Payment')} · {WALLET_NAMES[x.walletId]}
                </span>
                <Peso value={x.amount} className="shrink-0 font-medium" />
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted">
                <span>
                  {formatStamp(x.at)}
                  {!x.credited && ` · ${t('not added to wallet')}`}
                </span>
                <DangerButton compact label={t('Undo')} onClick={() => undo(x)} />
              </div>
            </li>
          ))}
        </ul>
      </details>
    </article>
  )
}
