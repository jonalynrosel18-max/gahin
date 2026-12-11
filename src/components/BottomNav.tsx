import { Briefcase, CalendarCheck, House, Layers, Wallet } from 'lucide-react'
import { t } from '../lib/i18n'

export type TabId = 'overview' | 'buckets' | 'payday' | 'wallets' | 'clients'

export const tabs = () =>
  [
    { id: 'overview', label: t('Overview'), icon: House },
    { id: 'buckets', label: t('Buckets'), icon: Layers },
    { id: 'payday', label: t('Payday'), icon: CalendarCheck },
    { id: 'wallets', label: t('Wallets'), icon: Wallet },
    { id: 'clients', label: t('Clients'), icon: Briefcase },
  ] as const

/** The calendar is a screen too, reached from the header rather than this bar. */
export type View = TabId | 'calendar'

export function BottomNav({ tab, onChange }: { tab: View; onChange: (tab: TabId) => void }) {
  return (
    <nav
      aria-label={t('Main')}
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid max-w-md grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]"
    >
      {tabs().map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={tab === id ? 'page' : undefined}
          onClick={() => onChange(id)}
          className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${tab === id ? 'text-ink' : 'text-muted'}`}
        >
          <Icon size={20} strokeWidth={tab === id ? 2.25 : 1.75} />
          {label}
        </button>
      ))}
    </nav>
  )
}
