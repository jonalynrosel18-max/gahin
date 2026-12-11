import { CalendarPlus, Plus } from 'lucide-react'
import { useState } from 'react'
import { BucketCard } from '../components/BucketCard'
import { BucketForm } from '../components/BucketForm'
import { DebtList } from '../components/DebtList'
import { PayCardSheet } from '../components/PayCardSheet'
import { StartMonthSheet } from '../components/StartMonthSheet'
import { Segmented, quietButton } from '../components/ui'
import { byDue } from '../lib/budget'
import type { Action } from '../lib/budget'
import { t } from '../lib/i18n'
import type { Bucket, Category, State } from '../lib/types'

export function Buckets({
  state,
  today,
  dispatch,
  onChooseRollover,
  notify,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  onChooseRollover: () => void
  notify: (message: string) => void
}) {
  const [filter, setFilter] = useState<'all' | Category | 'utang'>('all')
  const [editing, setEditing] = useState<Bucket | 'new' | null>(null)
  const [starting, setStarting] = useState(false)
  const [paying, setPaying] = useState<Bucket | null>(null)
  const shown = state.buckets.filter((b) => filter === 'all' || b.category === filter).sort(byDue)

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" className={quietButton} onClick={() => setStarting(true)}>
          <CalendarPlus size={14} /> {t('Start Next Month')}
        </button>
      </div>
      <Segmented
        label={t('Filter buckets')}
        value={filter}
        onChange={setFilter}
        options={[
          ['all', t('All')],
          ['bill', t('Bills')],
          ['event', t('Events')],
          ['utang', t('Debts')],
        ]}
      />
      {filter === 'utang' ? (
        <DebtList state={state} today={today} dispatch={dispatch} onChooseRollover={onChooseRollover} />
      ) : (
        <>
          {shown.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('No buckets here yet.')}</p>}
          {shown.map((b) => (
            <div key={b.id}>
              <BucketCard bucket={b} state={state} today={today} onEdit={() => setEditing(b)} />
              {b.category === 'cover' && b.saved > 0 && (
                <button type="button" className={`${quietButton} mt-2 w-full`} onClick={() => setPaying(b)}>
                  {t('Pay card')}
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={() => setEditing('new')} className={`${quietButton} h-11 w-full`}>
            <Plus size={16} /> {t('New bucket')}
          </button>
        </>
      )}

      {starting && (
        <StartMonthSheet
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setStarting(false)}
        />
      )}
      {paying && (
        <PayCardSheet
          bucket={paying}
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setPaying(null)}
        />
      )}
      {editing && (
        <BucketForm
          bucket={editing === 'new' ? undefined : editing}
          state={state}
          today={today}
          dispatch={dispatch}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
