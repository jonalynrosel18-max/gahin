import { Check, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../lib/i18n'
import { card, primaryButton, quietButton } from './ui'

export type Question = {
  title: string
  /** What exactly will change, e.g. the amount and the wallet. */
  detail?: string
  /** Label for the go-ahead button. */
  yes?: string
  /** For deleting and replacing: the go-ahead button turns red. */
  danger?: boolean
  onYes: () => void
  onNo?: () => void
}

type Tone = 'done' | 'warn'
type Feedback = {
  ask: (question: Question) => void
  notify: (message: string, tone?: Tone) => void
}

const Context = createContext<Feedback | null>(null)

export function useFeedback() {
  return useContext(Context)!
}

/** One confirmation dialog and one snackbar for the whole app. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null)
  const [snack, setSnack] = useState<{ message: string; tone: Tone; id: number } | null>(null)
  const next = useRef(0)

  const notify = useCallback((message: string, tone: Tone = 'done') => setSnack({ message, tone, id: ++next.current }), [])
  const value = useMemo(() => ({ ask: setQuestion, notify }), [notify])

  useEffect(() => {
    if (!snack) return
    const timer = setTimeout(() => setSnack(null), 3500)
    return () => clearTimeout(timer)
  }, [snack])

  const answer = (yes: boolean) => {
    setQuestion(null)
    if (yes) question?.onYes()
    else question?.onNo?.()
  }

  return (
    <Context value={value}>
      {children}
      {question && <ConfirmDialog question={question} onAnswer={answer} />}
      <p role="status" className="sr-only">
        {snack?.message}
      </p>
      {snack && <Snackbar key={snack.id} message={snack.message} tone={snack.tone} onClose={() => setSnack(null)} />}
    </Context>
  )
}

function ConfirmDialog({ question, onAnswer }: { question: Question; onAnswer: (yes: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // showModal puts it above any sheet that is already open, and focuses Cancel.
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onAnswer(false)
      }}
      onClick={(e) => e.target === e.currentTarget && onAnswer(false)}
      className="m-auto w-[min(22rem,calc(100%-2rem))] rounded-2xl border border-line bg-paper p-0 text-ink"
    >
      <div className="space-y-4 p-4">
        <div className="space-y-1">
          <h2 id={titleId} className="text-base font-semibold">
            {question.title}
          </h2>
          {question.detail && <p className="break-words text-sm text-muted">{question.detail}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={`${quietButton} !h-11`} onClick={() => onAnswer(false)}>
            {t('Cancel')}
          </button>
          <button
            type="button"
            className={question.danger ? 'h-11 rounded-lg bg-danger px-4 text-sm font-medium text-paper' : primaryButton}
            onClick={() => onAnswer(true)}
          >
            {question.yes ?? t('Confirm')}
          </button>
        </div>
      </div>
    </dialog>
  )
}

function Snackbar({ message, tone, onClose }: { message: string; tone: Tone; onClose: () => void }) {
  const [host, setHost] = useState<Element | null>(null)
  // A modal dialog covers the rest of the page, so show inside the top one if any is open.
  useLayoutEffect(() => setHost([...document.querySelectorAll('dialog[open]')].pop() ?? document.body), [])
  if (!host) return null

  const Icon = tone === 'warn' ? TriangleAlert : Check
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-30 flex justify-center px-4">
      <div className={`${card} rise pointer-events-auto flex w-full max-w-sm items-center gap-3 py-2 pl-3 pr-1 text-ink shadow-lg`}>
        <Icon size={18} aria-hidden className={`shrink-0 ${tone === 'warn' ? 'text-danger' : 'text-primary'}`} />
        <p className="min-w-0 flex-1 text-sm">{message}</p>
        <button type="button" aria-label={t('Close')} onClick={onClose} className="p-2 text-muted">
          <X size={16} />
        </button>
      </div>
    </div>,
    host,
  )
}
