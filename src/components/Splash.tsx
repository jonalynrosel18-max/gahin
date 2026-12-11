import { useEffect, useState } from 'react'
import { t } from '../lib/i18n'
import { SPLASH_MS, splashLeft } from '../lib/splash'
import { Envelope } from './Envelope'

/** Plays once each time the app is opened. A tap skips it. */
export function Splash() {
  const [open, setOpen] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setOpen(false), splashLeft() * 1000 + (SPLASH_MS - 1900))
    return () => clearTimeout(timer)
  }, [])

  if (!open) return null
  return (
    <div
      aria-hidden
      onClick={() => setOpen(false)}
      className="splash fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper"
    >
      <Envelope className="w-44" />
      <p className="rise mt-4 font-display text-4xl font-bold pl-[0.35em] tracking-[0.35em] text-primary [--delay:0.9s]">GAHIN</p>
      <p className="rise mt-2 text-sm text-muted [--delay:1.2s]">{t('Every peso, in its own envelope.')}</p>
    </div>
  )
}
