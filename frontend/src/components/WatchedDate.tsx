// Corrects the day of a viewing, for what gets ticked off later than watched.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTracking } from '../api/hooks'
import { frDate } from '../lib/format'

/** "2026-12-28" in the viewer's own zone, as date inputs want it. */
const toDay = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')

// Picker wheels and typed dates report every step on the way to the final day.
const SETTLE_MS = 700

export default function WatchedDate({
  kind,
  id,
  watchedAt,
  unknown,
  showDate = true,
}: {
  kind: 'episodes' | 'movies'
  id: number
  watchedAt: string
  /** The date is not known, so watchedAt is only when it was entered. */
  unknown: boolean
  showDate?: boolean
}) {
  const { t } = useTranslation()
  const tracking = useTracking()
  const [picked, setPicked] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const old = new Date(watchedAt)
  const oldDay = unknown ? '' : toDay(old)

  useEffect(() => () => clearTimeout(timer.current), [])

  const pick = (day: string) => {
    setPicked(day)
    clearTimeout(timer.current)
    const [y, m, d] = day.split('-').map(Number)
    if (!y || y < 1900 || day === oldDay) return
    timer.current = setTimeout(() => {
      // Same time of day as before, except that today must not end up ahead of now.
      const at = new Date(old)
      at.setFullYear(y, m - 1, d)
      const to = new Date(Math.min(at.getTime(), Date.now()))
      tracking.mutate(
        { method: 'patch', path: `/api/${kind}/${id}/watch`, body: { from: watchedAt, to: to.toISOString() } },
        { onSettled: () => setPicked(null) },
      )
    }, SETTLE_MS)
  }

  return (
    <div className="text-dim text-[11.5px] font-semibold">
      {unknown ? `${t('common.dateUnknown')} · ` : showDate && `${t('common.watchedOn', { date: frDate(watchedAt) })} · `}
      <label className="text-accent relative inline-block font-bold">
        {t('common.changeDate')}
        {/* Invisible on top of the text, so that a tap opens the system's picker. */}
        <input
          type="date"
          aria-label={t('common.changeDate')}
          value={picked ?? oldDay}
          max={toDay(new Date())}
          onChange={(e) => pick(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker()
            } catch {
              /* older browsers open it on their own */
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
      {!unknown && (
        <>
          {' · '}
          <button
            type="button"
            onClick={() => {
              // A date still settling must not arrive after this.
              clearTimeout(timer.current)
              setPicked(null)
              tracking.mutate({ method: 'patch', path: `/api/${kind}/${id}/watch`, body: { from: watchedAt, dateUnknown: true } })
            }}
            className="text-accent font-bold"
          >
            {t('common.forgotDate')}
          </button>
        </>
      )}
    </div>
  )
}
