import { Plus, X } from 'lucide-react'
import type { Action } from '../lib/budget'
import { t } from '../lib/i18n'
import { newId } from '../lib/budget'
import { emptyState, seedState } from '../lib/seed'
import type { Income, Settings, State } from '../lib/types'
import { BackupPanel } from './BackupPanel'
import { PayScheduleFields } from './PayScheduleFields'
import {
  ConfirmButton,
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
  const set = (patch: Partial<Settings>) => dispatch({ type: 'setSettings', patch })
  const setIncome = (id: string, patch: Partial<Income>) =>
    set({ incomes: settings.incomes.map((i) => (i.id === id ? { ...i, ...patch } : i)) })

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
                  <input
                    aria-label={t('Income name')}
                    className={inputClass}
                    value={i.name}
                    maxLength={30}
                    onChange={(e) => setIncome(i.id, { name: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label={t('Remove {name}', { name: i.name })}
                    className="shrink-0 px-1 text-muted"
                    onClick={() => set({ incomes: settings.incomes.filter((x) => x.id !== i.id) })}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="flex gap-2">
                  <MoneyInput
                    label={t('Amount for {name}', { name: i.name })}
                    value={i.amount}
                    onChange={(amount) => setIncome(i.id, { amount })}
                    className="flex-1"
                  />
                  <select
                    aria-label={t('Day of month for {name}', { name: i.name })}
                    className={`${inputClass} !w-28`}
                    value={i.day}
                    onChange={(e) => setIncome(i.id, { day: Number(e.target.value) })}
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
              <MoneyInput
                label={t('Weekly cap (0 turns it off)')}
                value={state.wants.cap}
                onChange={(cap) => dispatch({ type: 'setWantsCap', cap })}
              />
            </Field>
          </div>
        </section>

        <BackupPanel state={state} today={today} onRestore={onReplace} notify={notify} />

        <ConfirmButton
          label={t('Erase everything and start empty')}
          confirm={t('Tap again to erase everything')}
          onConfirm={() => {
            const empty = emptyState()
            const { lang, theme, hideAmounts, hideOnLaunch } = settings
            onReplace({ ...empty, settings: { ...empty.settings, lang, theme, hideAmounts, hideOnLaunch } })
            onClose()
            notify(t('Everything erased. Set your balances in Wallets.'))
          }}
        />
        <ConfirmButton
          label={t('Reset Demo Data')}
          confirm={t('Tap again to replace everything')}
          onConfirm={() => {
            const demo = seedState(today)
            // Keep how the app looks; replace the money.
            const { lang, theme, hideAmounts, hideOnLaunch } = settings
            onReplace({ ...demo, settings: { ...demo.settings, lang, theme, hideAmounts, hideOnLaunch } })
            onClose()
            notify(t('Demo data restored'))
          }}
        />
        <p className="text-xs text-muted">{t('Your data stays in this browser only. Nothing is sent anywhere.')}</p>
      </div>
    </Sheet>
  )
}
