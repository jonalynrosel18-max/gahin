import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Action } from '../lib/budget'
import { paidOn } from '../lib/clients'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import type { Centavos, Project, WalletId } from '../lib/types'
import { DangerButton, Field, MoneyInput, Sheet, WalletSelect, inputClass, primaryButton } from './ui'
import { useFeedback } from './feedback'

export function ProjectForm({
  project,
  today,
  dispatch,
  notify,
  onClose,
}: {
  project?: Project
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const [client, setClient] = useState(project?.client ?? '')
  const [name, setName] = useState(project?.name ?? '')
  const [fee, setFee] = useState<Centavos>(project?.fee ?? 0)
  const [down, setDown] = useState<Centavos>(0)
  const [credit, setCredit] = useState(true)
  const [due, setDue] = useState(project?.due ?? today)
  const [walletId, setWallet] = useState<WalletId>(project?.walletId ?? 'gcash')

  const paid = project ? paidOn(project) : down
  const error = fee > 0 && paid > fee ? t('The fee cannot be less than {amount} already paid.', { amount: formatPeso(paid) }) : ''
  const valid = client.trim() && name.trim() && fee > 0 && due && !error

  const { ask } = useFeedback()

  function submit(e: FormEvent) {
    e.preventDefault()
    ask({
      title: t('Save this project?'),
      detail: `${client} · ${name} · ${formatPeso(fee)}`,
      onYes: () => {
        dispatch({
          type: 'saveProject',
          input: { id: project?.id, client, name, fee, walletId, due },
          downpayment: { amount: down, credit },
          now: new Date().toISOString(),
          today,
        })
        notify(t('Project saved'))
        onClose()
      },
    })
  }

  return (
    <Sheet title={project ? t('Edit project') : t('New project')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('Client name')}>
          <input className={inputClass} value={client} onChange={(e) => setClient(e.target.value)} maxLength={40} />
        </Field>
        <Field label={t('Project name')}>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </Field>
        <Field label={t('Total agreed fee')}>
          <MoneyInput label={t('Total agreed fee')} value={fee} onChange={setFee} />
        </Field>
        {project ? (
          <p className="text-xs text-muted">
            {t('{amount} paid so far. Use Log payment to add more, or Undo in the history to fix a mistake.', {
              amount: formatPeso(paid),
            })}
          </p>
        ) : (
          <>
            <Field label={t('Downpayment already paid (optional)')}>
              <MoneyInput label={t('Downpayment already paid (optional)')} value={down} onChange={setDown} />
            </Field>
            {down > 0 && (
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={credit} onChange={(e) => setCredit(e.target.checked)} />
                {t('Add it to my wallet balance (untick if it is already counted)')}
              </label>
            )}
          </>
        )}
        <Field label={t('Agreed due date')}>
          <input type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} required />
        </Field>
        <WalletSelect label={t('Receiving wallet')} value={walletId} onChange={setWallet} />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" className={primaryButton} disabled={!valid}>
          {t('Save project')}
        </button>
        {project && (
          <>
            <DangerButton
              label={t('Delete project')}
              onClick={() =>
                ask({
                  title: t('Delete {name}?', { name: project.name }),
                  detail: t('Money already received stays in your wallets and activity.'),
                  yes: t('Delete'),
                  danger: true,
                  onYes: () => {
                    dispatch({ type: 'deleteProject', id: project.id })
                    notify(t('Project deleted'))
                    onClose()
                  },
                })
              }
            />
            <p className="text-xs text-muted">{t('Money already received stays in your wallets and activity.')}</p>
          </>
        )}
      </form>
    </Sheet>
  )
}
