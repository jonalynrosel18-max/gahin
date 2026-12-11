import { Plus, X } from 'lucide-react'
import type { Action } from '../lib/budget'
import { setLang, t } from '../lib/i18n'
import { newId } from '../lib/budget'
import { emptyState, seedState } from '../lib/seed'
import type { Income, Settings, State } from '../lib/types'
import { BackupPanel } from './BackupPanel'
import { PayScheduleFields } from './PayScheduleFields'
import {
  DangerButton,
  Field,
  MoneyInput,
  Segmented,
  SectionTitle,
  Sheet,
  WalletSelect,
  card,
  inputClass,
  quietButton,
} from './ui'
import { Draft } from './Draft'
import { useFeedback } from './feedback'

export function SettingsSheet({
  state,
  today,
  dispatch,
  notify,
  onReplace,
  onClose,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onReplace: (state: State) => void
  onClose: () => void
}) {
  const { settings } = state
  const { ask } = useFeedback()
  const apply = (patch: Partial<Settings>) => dispatch({ type: 'setSettings', patch })
  /** Preferences are easy to change back, so they save at once and only report. */
  const set = (patch: Partial<Settings>) => {
    apply(patch)
    // The message must already be in the newly chosen language.
    if (patch.lang) setLang(patch.lang)
    notify(t('Setting saved'))
  }
  const incomesWith = (id: string, patch: Partial<Income>) => ({
    incomes: settings.incomes.map((i) => (i.id === id ? { ...i, ...patch } : i)),
  })

  const check = (label: string, checked: boolean, onChange: (value: boolean) => void) => (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      {label}
      <input type="checkbox" className="h-5 w-5" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )

  return (
    <Sheet title={t('Settings')} onClose={onClose}>
      <div className="space-y-5">
        <section className="space-y-2">
          <SectionTitle>{t('Language')}</SectionTitle>
          <Segmented
            label={t('Language')}
            value={settings.lang}
            onChange={(lang) => set({ lang })}
            options={[
              ['en', 'English'],
              ['bis', 'Bisaya'],
            ]}
          />
        </section>

        <section className="space-y-2">
          <SectionTitle>{t('Appearance')}</SectionTitle>
          <Segmented
            label={t('Appearance')}
            value={settings.theme}
            onChange={(theme) => set({ theme })}
            options={[
              ['light', t('Light')],
              ['dark', t('Dark')],
            ]}
          />
        </section>

        <section className="space-y-2">
          <SectionTitle>{t('Privacy & security')}</SectionTitle>
          <div className={`${card} space-y-3 p-4`}>
            {check(t('Hide balances now'), settings.hideAmounts, (hideAmounts) => set({ hideAmounts }))}
            {check(t('Always start with balances hidden'), settings.hideOnLaunch, (hideOnLaunch) => set({ hideOnLaunch }))}
            <Field label={t('Emergency Fund target')}>
              <select className={inputClass} value={settings.efMonths} onChange={(e) => set({ efMonths: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6, 9, 12].map((n) => (
                  <option key={n} value={n}>
                    {t('{n} months of bills', { n })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="space-y-2">
          <SectionTitle>{t('Payday')}</SectionTitle>
          <div className={`${card} space-y-3 p-4`}>
            <PayScheduleFields pay={settings.pay} today={today} onChange={(pay) => set({ pay })} />
            <p className="border-t border-line pt-3 text-xs text-muted">
              {t('Your usual income each month, for the yearly estimate. Day is when it arrives.')}
            </p>
            {settings.incomes.map((i) => (
              <div key={i.id} className="space-y-2 border-b border-line pb-3">
                <div className="flex gap-2">
                  <Draft
                    value={i.name}
                    onSave={(name) => apply(incomesWith(i.id, { name }))}
                    className="flex-1"
                  >
                    {(name, setName) => (
                      <input
                        aria-label={t('Income name')}
                        className={inputClass}
                        value={name}
                        maxLength={30}
                        onChange={(e) => setName(e.target.value)}
                      />
                    )}
                  </Draft>
                  <button
                    type="button"
                    aria-label={t('Remove {name}', { name: i.name })}
                    className="shrink-0 px-1 text-muted"
                    onClick={() =>
                      ask({
                        title: t('Remove {name}?', { name: i.name }),
                        yes: t('Remove'),
                        danger: true,
                        onYes: () => {
                          apply({ incomes: settings.incomes.filter((x) => x.id !== i.id) })
                          notify(t('Income removed'))
                        },
                      })
                    }
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="flex gap-2">
                  <Draft
                    value={i.amount}
                    onSave={(amount) => apply(incomesWith(i.id, { amount }))}
                    className="flex-1"
                  >
                    {(amount, setAmount) => (
                      <MoneyInput label={t('Amount for {name}', { name: i.name })} value={amount} onChange={setAmount} />
                    )}
                  </Draft>
                  <select
                    aria-label={t('Day of month for {name}', { name: i.name })}
                    className={`${inputClass} !w-28`}
                    value={i.day}
                    onChange={(e) => set(incomesWith(i.id, { day: Number(e.target.value) }))}
                  >
                    {Array.from({ length: 31 }, (_, d) => d + 1).map((d) => (
                      <option key={d} value={d}>
                        {t('Day {n}', { n: d })}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
            <button
              type="button"
              className={`${quietButton} w-full`}
              onClick={() => set({ incomes: [...settings.incomes, { id: newId(), name: 'Side Hustle', amount: 0, day: 5 }] })}
            >
              <Plus size={14} /> {t('Add income')}
            </button>
            <WalletSelect
              label={t('Salary usually arrives in')}
              value={settings.salaryWallet}
              onChange={(salaryWallet) => set({ salaryWallet })}
            />
          </div>
        </section>

        <section className="space-y-2">
          <SectionTitle>{t('Guilt-free wants')}</SectionTitle>
          <div className={`${card} p-4`}>
            <Field label={t('Weekly cap (0 turns it off)')}>
              <Draft
                value={state.wants.cap}
                onSave={(cap) => dispatch({ type: 'setWantsCap', cap })}
              >
                {(cap, setCap) => <MoneyInput label={t('Weekly cap (0 turns it off)')} value={cap} onChange={setCap} />}
              </Draft>
            </Field>
          </div>
        </section>

        <BackupPanel state={state} today={today} onRestore={onReplace} notify={notify} />

        <DangerButton
          label={t('Erase everything and start empty')}
          onClick={() =>
            ask({
              title: t('Erase everything?'),
              detail: t('All balances, buckets, debts and clients are deleted. This cannot be undone.'),
              yes: t('Erase'),
              danger: true,
              onYes: () => {
                const empty = emptyState()
                const { lang, theme, hideAmounts, hideOnLaunch } = settings
                onReplace({ ...empty, settings: { ...empty.settings, lang, theme, hideAmounts, hideOnLaunch } })
                onClose()
                notify(t('Everything erased. Set your balances in Wallets.'))
              },
            })
          }
        />
        <DangerButton
          label={t('Reset Demo Data')}
          onClick={() =>
            ask({
              title: t('Reset Demo Data') + '?',
              detail: t('This replaces everything currently in the app.'),
              yes: t('Replace'),
              danger: true,
              onYes: () => {
                const demo = seedState(today)
                // Keep how the app looks; replace the money.
                const { lang, theme, hideAmounts, hideOnLaunch } = settings
                onReplace({ ...demo, settings: { ...demo.settings, lang, theme, hideAmounts, hideOnLaunch } })
                onClose()
                notify(t('Demo data restored'))
              },
            })
          }
        />
        <p className="text-xs text-muted">{t('Your data stays in this browser only. Nothing is sent anywhere.')}</p>
      </div>
    </Sheet>
  )
}
