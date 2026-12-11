import { daysUntil } from './dates'
import type { Project, State } from './types'

export const paidOn = (p: Project) => p.payments.reduce((n, x) => n + x.amount, 0)

export const owedOn = (p: Project) => Math.max(0, p.fee - paidOn(p))

export function receivables(s: State) {
  const fee = s.projects.reduce((n, p) => n + p.fee, 0)
  const paid = s.projects.reduce((n, p) => n + paidOn(p), 0)
  return { fee, paid, owed: s.projects.reduce((n, p) => n + owedOn(p), 0) }
}

export function dueStatus(p: Project, today: string) {
  const days = daysUntil(today, p.due)
  const kind = owedOn(p) === 0 ? 'paid' : days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon'
  return { kind, days } as const
}
