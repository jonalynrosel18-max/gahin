import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ProjectCard } from '../components/ProjectCard'
import { ProjectForm } from '../components/ProjectForm'
import { PaymentSheet } from '../components/PaymentSheet'
import { Peso, card, quietButton } from '../components/ui'
import type { Action } from '../lib/budget'
import { owedOn, receivables } from '../lib/clients'
import { t } from '../lib/i18n'
import type { Project, State } from '../lib/types'

export function Clients({
  state,
  today,
  dispatch,
  notify,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
}) {
  const [editing, setEditing] = useState<Project | 'new' | null>(null)
  const [paying, setPaying] = useState<Project | null>(null)
  const sum = receivables(state)
  // Unpaid first, soonest due date first; fully paid ones sink to the bottom.
  const projects = [...state.projects].sort(
    (a, b) => Number(owedOn(a) === 0) - Number(owedOn(b) === 0) || a.due.localeCompare(b.due),
  )

  return (
    <div className="space-y-3">
      <dl aria-label={t('Project summary')} className={`${card} grid grid-cols-3 divide-x divide-line`}>
        {(
          [
            [t('Total fees'), sum.fee],
            [t('Paid'), sum.paid],
            [t('Still owed'), sum.owed],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="px-3 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-base font-semibold">
              <Peso value={value} />
            </dd>
          </div>
        ))}
      </dl>

      {projects.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('No projects yet.')}</p>}
      {projects.map((p) => (
        <ProjectCard
          key={p.id}
          project={p}
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onEdit={() => setEditing(p)}
          onPay={() => setPaying(p)}
        />
      ))}
      <button type="button" onClick={() => setEditing('new')} className={`${quietButton} h-11 w-full`}>
        <Plus size={16} /> {t('New project')}
      </button>

      {editing && (
        <ProjectForm
          project={editing === 'new' ? undefined : editing}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setEditing(null)}
        />
      )}
      {paying && (
        <PaymentSheet
          project={paying}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setPaying(null)}
        />
      )}
    </div>
  )
}
