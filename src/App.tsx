import { CalendarDays, Eye, EyeOff, Plus, Settings } from 'lucide-react'
import { useEffect, useReducer, useRef, useState } from 'react'
import { BottomNav, tabs } from './components/BottomNav'
import { useFeedback } from './components/feedback'
import type { View } from './components/BottomNav'
import { PaydayWizard } from './components/PaydayWizard'
import { QuickLogSheet } from './components/QuickLogSheet'
import { RolloverPrompt } from './components/RolloverPrompt'
import { SettingsSheet } from './components/SettingsSheet'
import { Welcome } from './components/Welcome'
import { reducer, total } from './lib/budget'
import { todayISO } from './lib/dates'
import { setLang, t } from './lib/i18n'
import { formatPeso, setAmountsHidden } from './lib/money'
import { emptyState, seedState } from './lib/seed'
import { fromStorageEvent, loadState, saveState } from './lib/storage'
import type { State } from './lib/types'
import { Buckets } from './screens/Buckets'
import { Calendar } from './screens/Calendar'
import { Clients } from './screens/Clients'
import { Overview } from './screens/Overview'
import { Wallets } from './screens/Wallets'

export default function App() {
  const [today, setToday] = useState(() => todayISO())
  const [saved] = useState(loadState)
  const [state, dispatch] = useReducer(reducer, saved, (s) => s ?? emptyState())
  // Nothing is saved until the first-launch choice is made.
  const [fresh, setFresh] = useState(saved === null)
  const fromOtherTab = useRef<State | null>(null)
  const [tab, setTab] = useState<View>('overview')
  // Where the header's calendar button returns to.
  const [back, setBack] = useState<View>('overview')
  const [sheet, setSheet] = useState<'log' | 'tithe' | 'settings' | null>(null)
  const [resets, setResets] = useState(0)
  // Rollover prompts the user closed without choosing.
  const [later, setLater] = useState<string[]>([])
  const rollover = state.rollovers.find((r) => !later.includes(r.id))

  const { hideAmounts: hidden, lang, theme } = state.settings
  // Set during render so everything below is formatted with the current choices.
  setAmountsHidden(hidden)
  setLang(lang)

  const replace = (next: State) => {
    dispatch({ type: 'replace', state: next })
    setResets((n) => n + 1)
    setLater([])
  }

  const go = (next: View) => {
    if (next === 'calendar' && tab !== 'calendar') setBack(tab)
    setTab(next)
    window.scrollTo(0, 0)
  }

  const { ask, notify } = useFeedback()

  useEffect(() => {
    // Writing another tab's data straight back would bounce it between the two.
    if (fresh || state === fromOtherTab.current) return
    if (!saveState(state)) notify(t("This browser isn't saving changes"), 'warn')
  }, [state, fresh, notify])

  // Two open tabs must not overwrite each other's entries.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      const next = fromStorageEvent(e.key, e.newValue)
      if (!next) return
      fromOtherTab.current = next
      dispatch({ type: 'replace', state: next })
      setFresh(false)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#17110B' : '#E6E0D4')
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'ceb'
    document.title = `Gahin — ${t('budget, envelopes and debts')}`
  }, [lang])

  // A tab left open overnight should not keep yesterday's date.
  useEffect(() => {
    const refresh = () => setToday(todayISO())
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  if (fresh) {
    const begin = (next: State) => {
      replace({ ...next, settings: { ...next.settings, lang } })
      setFresh(false)
    }
    return (
      <Welcome
        lang={lang}
        onLang={(next) => {
          dispatch({ type: 'setSettings', patch: { lang: next } })
          notify(next === 'en' ? 'Language changed' : 'Giusab ang pinulongan')
        }}
        onStart={(balances) => {
          const next = { ...emptyState(), balances }
          ask({
            title: t('Start with these balances?'),
            detail: formatPeso(total(next)),
            onYes: () => {
              begin(next)
              notify(t('Welcome to Gahin'))
            },
          })
        }}
        onSample={() =>
          ask({
            title: t('Look around with sample data?'),
            detail: t('You can erase it later in Settings.'),
            onYes: () => {
              begin(seedState(today))
              notify(t('Sample data loaded'))
            },
          })
        }
      />
    )
  }

  return (
    <div className={`mx-auto min-h-dvh max-w-md border-line bg-paper sm:border-x ${hidden ? 'hide-amounts' : ''}`}>
      <header className="sticky top-0 z-10 flex items-center justify-between bg-paper px-4 pb-2 pt-4">
        <div>
          <p className="font-display text-base font-bold tracking-[0.3em] text-primary">GAHIN</p>
          <h1 className="text-xl font-semibold tracking-tight">{tab === 'calendar' ? t('Calendar') : tabs().find((x) => x.id === tab)!.label}</h1>
        </div>
        <div className="-mr-2 flex text-muted">
          <button
            type="button"
            aria-label={t('Calendar')}
            aria-pressed={tab === 'calendar'}
            onClick={() => go(tab === 'calendar' ? back : 'calendar')}
            className={`rounded-lg p-2 ${tab === 'calendar' ? 'bg-primary text-on-primary' : ''}`}
          >
            <CalendarDays size={20} />
          </button>
          <button
            type="button"
            aria-label={t('Hide balances')}
            aria-pressed={hidden}
            onClick={() => {
              dispatch({ type: 'setSettings', patch: { hideAmounts: !hidden } })
              notify(hidden ? t('Balances shown') : t('Balances hidden'))
            }}
            className="p-2"
          >
            {hidden ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
          <button type="button" aria-label={t('Settings')} onClick={() => setSheet('settings')} className="p-2">
            <Settings size={20} />
          </button>
        </div>
      </header>

      <main className="px-4 pb-40 pt-2">
        {tab === 'overview' && (
          <Overview
            state={state}
            today={today}
            dispatch={dispatch}
            notify={notify}
            onTithe={() => setSheet('tithe')}
            onSettings={() => setSheet('settings')}
            onClients={() => go('clients')}
            onCalendar={() => go('calendar')}
            onAdd={() => setSheet('log')}
          />
        )}
        {tab === 'buckets' && (
          <Buckets
            state={state}
            today={today}
            dispatch={dispatch}
            onChooseRollover={() => setLater([])}
            notify={notify}
          />
        )}
        {tab === 'payday' && (
          <PaydayWizard key={resets} state={state} today={today} dispatch={dispatch} notify={notify} />
        )}
        {tab === 'clients' && <Clients state={state} today={today} dispatch={dispatch} notify={notify} />}
        {tab === 'calendar' && <Calendar state={state} today={today} dispatch={dispatch} notify={notify} />}
        {tab === 'wallets' && (
          <Wallets state={state} today={today} dispatch={dispatch} notify={notify} />
        )}
      </main>

      {tab !== 'payday' && tab !== 'clients' && tab !== 'calendar' && (
        <button
          type="button"
          aria-label={t('Quick log')}
          onClick={() => setSheet('log')}
          className="fixed bottom-20 right-[max(1rem,calc(50%-13rem))] z-10 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary"
        >
          <Plus size={24} />
        </button>
      )}

      <BottomNav tab={tab} onChange={go} />

      {rollover && !sheet && (
        <RolloverPrompt
          key={rollover.id}
          rollover={rollover}
          state={state}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setLater((ids) => [...ids, rollover.id])}
        />
      )}
      {(sheet === 'log' || sheet === 'tithe') && (
        <QuickLogSheet
          titheOnly={sheet === 'tithe'}
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'settings' && (
        <SettingsSheet
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onReplace={replace}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  )
}
