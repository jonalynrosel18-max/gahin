import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { t } from '../lib/i18n'
import { formatPeso, parsePeso, toPlain } from '../lib/money'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { Centavos, WalletId } from '../lib/types'

export const card = 'rounded-xl border border-line bg-card'
export const inputClass = 'h-11 w-full rounded-lg border border-line bg-card px-3 text-base'
export const primaryButton =
  'h-11 w-full rounded-lg bg-primary px-4 text-sm font-medium text-on-primary disabled:opacity-40'
export const quietButton =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-card px-3 text-sm font-medium'

export function Peso({ value, className = '' }: { value: Centavos; className?: string }) {
  return <span className={`tabular-nums ${className}`}>{formatPeso(value)}</span>
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{children}</h2>
}

export function Progress({ value, max }: { value: number; max: number }) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1 overflow-hidden rounded-full bg-line"
    >
      <div className="h-full rounded-full bg-sage" style={{ width: `${percent}%` }} />
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: [T, string][]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-lg border border-line bg-card p-1">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`h-8 flex-1 rounded-md text-sm font-medium ${value === id ? 'bg-primary text-on-primary' : 'text-muted'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      {children}
    </label>
  )
}

export function WalletSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: WalletId
  onChange: (id: WalletId) => void
}) {
  return (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value as WalletId)}>
        {WALLET_IDS.map((id) => (
          <option key={id} value={id}>
            {WALLET_NAMES[id]}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** A peso field that reports centavos and keeps whatever the user is part-way through typing. */
export function MoneyInput({
  value,
  onChange,
  label,
  className = '',
}: {
  value: Centavos
  onChange: (value: Centavos) => void
  label: string
  className?: string
}) {
  const [text, setText] = useState(value ? toPlain(value) : '')

  useEffect(() => {
    // Only overwrite the text when the value was changed from outside (slider, SMS parser).
    setText((current) => ((parsePeso(current) ?? 0) === value ? current : value ? toPlain(value) : ''))
  }, [value])

  return (
    <div className={`relative ${className}`}>
      <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">
        ₱
      </span>
      <input
        aria-label={label}
        inputMode="decimal"
        data-money
        placeholder="0"
        className={`${inputClass} pl-7 tabular-nums`}
        value={text}
        onChange={(e) => {
          const next = e.target.value.replace(/[^\d.,]/g, '')
          const parsed = next === '' ? 0 : parsePeso(next)
          if (parsed === null) return
          setText(next)
          onChange(parsed)
        }}
      />
    </div>
  )
}

/** Bottom sheet on the native dialog element: focus trapping and Esc come with it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        // A sheet opened on top of another must not close the one underneath.
        e.stopPropagation()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-md rounded-t-2xl border border-line bg-paper p-0 text-ink"
    >
      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <button type="button" aria-label={t('Close')} onClick={onClose} className="-mr-2 p-2 text-muted">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** Destructive actions take two taps. */
export function ConfirmButton({
  label,
  confirm,
  onConfirm,
  compact = false,
}: {
  label: string
  confirm: string
  onConfirm: () => void
  /** A small inline button for rows in a list. */
  compact?: boolean
}) {
  const [armed, setArmed] = useState(false)
  return (
    <button
      type="button"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
      className={`rounded-lg border border-line bg-card font-medium text-danger ${compact ? 'shrink-0 px-2 py-1 text-xs' : 'h-11 w-full text-sm'}`}
    >
      {armed ? confirm : label}
    </button>
  )
}
