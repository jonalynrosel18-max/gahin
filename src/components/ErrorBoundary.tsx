import { Component } from 'react'
import type { ReactNode } from 'react'
import { todayISO } from '../lib/dates'
import { download } from '../lib/download'
import { t } from '../lib/i18n'
import { backupOfRaw, savedRaw } from '../lib/storage'
import { card, primaryButton, quietButton } from './ui'

/** A crash shows a way to get the data out instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const raw = savedRaw()
    return (
      <main role="alert" className="mx-auto max-w-md space-y-3 px-4 py-10">
        <div className={`${card} space-y-3 p-4`}>
          <h1 className="text-lg font-semibold">{t('Something went wrong')}</h1>
          <p className="text-sm text-muted">{t('Your saved data was not deleted. Download a copy, then reload.')}</p>
          {raw && (
            <button
              type="button"
              className={`${quietButton} h-11 w-full`}
              onClick={() => download(backupOfRaw(raw), 'application/json', `gahin-recovery-${todayISO()}.json`)}
            >
              {t('Download my data')}
            </button>
          )}
          <button type="button" className={primaryButton} onClick={() => location.reload()}>
            {t('Reload')}
          </button>
        </div>
      </main>
    )
  }
}
