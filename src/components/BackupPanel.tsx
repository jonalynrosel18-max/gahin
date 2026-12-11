import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { parseBackup, toBackup } from '../lib/backup'
import { total } from '../lib/budget'
import { toCsv, toSnapshotCsv } from '../lib/csv'
import { download } from '../lib/download'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import type { State } from '../lib/types'
import { SectionTitle, Sheet, card, primaryButton, quietButton } from './ui'
import { useFeedback } from './feedback'

export function BackupPanel({
  state,
  today,
  onRestore,
  notify,
}: {
  state: State
  today: string
  onRestore: (state: State) => void
  notify: (message: string, tone?: 'done' | 'warn') => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<State | null>(null)

  const { ask } = useFeedback()

  function save(content: string, type: string, name: string) {
    ask({
      title: t('Download this file?'),
      detail: name,
      onYes: () => {
        download(content, type, name)
        notify(t('File downloaded'))
      },
    })
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still fires
    if (!file) return
    try {
      const restored = file.size <= 2_000_000 ? parseBackup(await file.text()) : null
      if (restored) setPending(restored)
      else notify(t("That isn't a Gahin backup file — nothing changed"), 'warn')
    } catch {
      notify(t("Couldn't read that file — nothing changed"), 'warn')
    }
  }

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Export & backup')}</SectionTitle>
      <div className={`${card} space-y-2 p-4`}>
        <button
          type="button"
          className={`${quietButton} w-full`}
          onClick={() => save(toSnapshotCsv(state), 'text/csv;charset=utf-8', `gahin-balances-${today}.csv`)}
        >
          <FileSpreadsheet size={14} /> {t('Balances & buckets (.csv)')}
        </button>
        <button
          type="button"
          className={`${quietButton} w-full`}
          disabled={state.entries.length === 0}
          onClick={() => save(toCsv(state.entries), 'text/csv;charset=utf-8', `gahin-log-${today}.csv`)}
        >
          <FileSpreadsheet size={14} /> {t('Activity log (.csv)')}
        </button>
        <p className="text-xs text-muted">{t('In Google Sheets: File → Import → Upload.')}</p>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            className={quietButton}
            onClick={() => save(toBackup(state, today), 'application/json', `gahin-backup-${today}.json`)}
          >
            <Download size={14} /> {t('Backup (.json)')}
          </button>
          <button type="button" className={quietButton} onClick={() => input.current?.click()}>
            <Upload size={14} /> {t('Restore (.json)')}
          </button>
        </div>
        <input ref={input} type="file" accept=".json,application/json" onChange={pick} className="hidden" />
        <p className="text-xs text-muted">{t('These files hold your balances in plain text. Keep them private.')}</p>
      </div>

      {pending && (
        <Sheet title={t('Restore this backup?')} onClose={() => setPending(null)}>
          <p className="mb-1 text-sm">
            {t('{buckets} buckets, {debts} debts, {entries} log entries · {amount} in wallets', {
              buckets: pending.buckets.length,
              debts: pending.debts.length,
              entries: pending.entries.length,
              amount: formatPeso(total(pending)),
            })}
          </p>
          <p className="mb-3 text-sm text-muted">{t('This replaces everything currently in the app.')}</p>
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              onRestore(pending)
              setPending(null)
              notify(t('Backup restored'))
            }}
          >
            {t('Restore')}
          </button>
        </Sheet>
      )}
    </section>
  )
}
