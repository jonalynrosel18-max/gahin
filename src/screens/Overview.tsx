import { ChevronRight, HandHeart, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { DailyCard } from '../components/DailyCard'
import { PurchaseCheck } from '../components/PurchaseCheck'
import { TimelineStrip } from '../components/TimelineStrip'
import { Peso, Progress, SectionTitle, card, quietButton } from '../components/ui'
import { byDue, committed, dueDate, safeToSpend, total } from '../lib/budget'
import type { Action } from '../lib/budget'
import { daysUntil, formatDay } from '../lib/dates'
import { receivables } from '../lib/clients'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { dailyBudget, runway } from '../lib/tools'
import type { State } from '../lib/types'
import { useFeedback } from '../components/feedback'

function dueLabel(days: number) {
  if (days < 0) return t('{n} days overdue', { n: -days })
  if (days === 0) return t('Due today')
  return days === 1 ? t('1 day left') : t('{n} days left', { n: days })
}

export function Overview({
  state,
  today,
  dispatch,
  notify,
  onTithe,
  onSettings,
  onClients,
  onCalendar,
  onAdd,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onTithe: () => void
  onSettings: () => void
  onClients: () => void
  onCalendar: () => void
  onAdd: () => void
}) {
  const { ask } = useFeedback()
  const safe = safeToSpend(state)
  const owed = receivables(state).owed
  const daily = dailyBudget(state, today)
  const ef = runway(state)
  const efTarget = ef.essentials * state.settings.efMonths
  const { wants } = state
  const wantsStale = wants.resetOn !== null && daysUntil(wants.resetOn, today) >= 7
  const [checking, setChecking] = useState(false)
  const upNext = state.buckets
    // The emergency fund has no due date, and an empty card cover has nothing to pay.
    .filter((b) => b.category !== 'emergency' && !(b.category === 'cover' && b.saved === 0))
    .sort(byDue)
    .filter((b) => daysUntil(today, dueDate(b)) <= 30)
    .slice(0, 3)

  return (
    <div className="space-y-6">
      <section aria-label={t('Balances')} className={card}>
        <div className="px-4 pb-4 pt-5">
          <p className="text-sm text-muted">{t('Safe to Spend')}</p>
          <p className={`text-4xl font-semibold tracking-tight ${safe < 0 ? 'text-danger' : ''}`}>
            <Peso value={safe} />
          </p>
          {safe < 0 && <p className="mt-1 text-sm text-danger">{t("You've set aside more than you have.")}</p>}
        </div>
        <div className="border-t border-line px-4 py-3">
          <p className="text-xs text-muted">{t('Daily safe budget')}</p>
          <p className="text-lg font-semibold">
            <Peso value={daily.perDay} /> <span className="text-sm font-normal text-muted">{t('/ day')}</span>
          </p>
          <p className="text-xs text-muted">
            {state.settings.pay.kind === 'none'
              ? t('Spread over the next 7 days')
              : t(daily.days === 1 ? '1 day until {date}' : '{n} days until {date}', {
                  n: daily.days,
                  date: formatDay(daily.payday),
                })}
            {daily.due > 0 && ` · ${t('{amount} held for dues before then', { amount: formatPeso(daily.due) })}`}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className={quietButton} onClick={() => setChecking(true)}>
              {t('Can I afford this?')}
            </button>
            <button type="button" className={quietButton} onClick={onTithe}>
              <HandHeart size={14} /> {t('Tithe')}
            </button>
          </div>
        </div>
        {owed > 0 && (
          <button
            type="button"
            onClick={onClients}
            className="flex w-full items-center justify-between gap-3 border-t border-line px-4 py-3 text-left text-sm"
          >
            <span className="text-muted">{t('Client receivables')}</span>
            <span className="flex items-center gap-1 font-semibold">
              <Peso value={owed} />
              <ChevronRight size={16} aria-hidden />
            </span>
          </button>
        )}
        <dl className="grid grid-cols-2 divide-x divide-line border-t border-line">
          <div className="px-4 py-3">
            <dt className="text-xs text-muted">{t('Total Cash & E-Wallets')}</dt>
            <dd className="text-lg font-medium">
              <Peso value={total(state)} />
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-xs text-muted">{t('Committed')}</dt>
            <dd className="text-lg font-medium">
              <Peso value={committed(state)} />
            </dd>
          </div>
        </dl>
      </section>

      <DailyCard state={state} today={today} dispatch={dispatch} onAdd={onAdd} />

      <section aria-label={t('Guilt-free wants')} className={`${card} px-4 py-3`}>
        {wants.cap > 0 ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted">{t('Guilt-free wants this week')}</p>
                <p className="text-lg font-semibold">
                  <Peso value={wants.left} />{' '}
                  <span className="text-sm font-normal text-muted">
                    {t('left of {amount}', { amount: formatPeso(wants.cap) })}
                  </span>
                </p>
              </div>
              <button
                type="button"
                className={quietButton}
                onClick={() =>
                  ask({
                    title: t('Start a new week?'),
                    detail: t('Your wants refill to {amount}.', { amount: formatPeso(wants.cap) }),
                    onYes: () => {
                      dispatch({ type: 'resetWants', today })
                      notify(t('New week started'))
                    },
                  })
                }
              >
                <RotateCcw size={14} /> {t('New week')}
              </button>
            </div>
            <div className="mt-2">
              <Progress value={wants.left} max={wants.cap} />
            </div>
            {wantsStale && <p className="mt-1 text-xs text-due">{t('A week has passed. Tap New week to refill.')}</p>}
          </>
        ) : (
          <button type="button" className="text-left text-sm text-muted underline" onClick={onSettings}>
            {t('Set a weekly wants cap in Settings.')}
          </button>
        )}
      </section>

      <section aria-label={t('Emergency fund runway')} className={`${card} px-4 py-3 text-sm`}>
        {state.buckets.some((b) => b.category === 'emergency') ? (
          <>
            <div className="flex justify-between gap-3">
              <span className="font-semibold">
                {ef.months === null ? t('Emergency Fund') : t('EF Runway: {n} months', { n: ef.months.toFixed(1) })}
              </span>
              <Peso value={ef.fund} className="font-semibold" />
            </div>
            {efTarget > 0 && (
              <>
                <div className="my-2">
                  <Progress value={ef.fund} max={efTarget} />
                </div>
                <p className="text-xs text-muted">
                  {t('Target {n} months = {amount}', { n: state.settings.efMonths, amount: formatPeso(efTarget) })}
                </p>
              </>
            )}
          </>
        ) : (
          <span className="text-muted">{t('No Emergency Fund yet — add one in Buckets to see your runway.')}</span>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.3em] text-primary">Jan–Dec</h2>
          <button type="button" className="text-xs font-semibold text-primary" onClick={onCalendar}>
            {t('Full Calendar')} →
          </button>
        </div>
        <TimelineStrip buckets={state.buckets} today={today} />
      </section>

      <section className="space-y-2">
        <SectionTitle>{t('Up next · 30 days')}</SectionTitle>
        <ul className={`${card} divide-y divide-line`}>
          {upNext.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted">{t('Nothing due in the next 30 days.')}</li>
          )}
          {upNext.map((b) => {
            const days = daysUntil(today, dueDate(b))
            const needs = Math.max(0, b.target - b.saved - b.spent)
            return (
              <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{b.name}</p>
                  <p className="text-xs text-muted">
                    {formatDay(dueDate(b))} ·{' '}
                    <span className={days <= 7 ? 'font-medium text-due' : ''}>{dueLabel(days)}</span>
                  </p>
                </div>
                {needs ? (
                  <p className="shrink-0 text-sm font-medium">{t('Needs {amount}', { amount: formatPeso(needs) })}</p>
                ) : (
                  <p className="shrink-0 text-sm font-medium text-sage-ink">{t('Funded')}</p>
                )}
              </li>
            )
          })}
        </ul>
      </section>
      {checking && <PurchaseCheck state={state} today={today} onClose={() => setChecking(false)} />}
    </div>
  )
}
