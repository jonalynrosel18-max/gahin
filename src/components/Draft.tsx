import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useFeedback } from './feedback'
import { t } from '../lib/i18n'

/** A typed setting that saves, and says so, when the user leaves it rather than on each keystroke. */
export function Draft<T extends string | number>({
  value,
  onSave,
  className = '',
  children,
}: {
  value: T
  onSave: (draft: T) => void
  className?: string
  children: (draft: T, setDraft: (draft: T) => void) => ReactNode
}) {
  const { notify } = useFeedback()
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])

  // Closing the sheet can remove the field without a blur, so unmounting saves too.
  const pending = useRef<() => void>(() => {})
  pending.current = () => {
    if (draft === value) return
    pending.current = () => {}
    onSave(draft)
    notify(t('Setting saved'))
  }
  useEffect(() => () => pending.current(), [])

  return (
    <div className={className} onBlur={() => pending.current()} onKeyDown={(e) => e.key === 'Enter' && pending.current()}>
      {children(draft, setDraft)}
    </div>
  )
}
