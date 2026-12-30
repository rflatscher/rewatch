// Picks the user's streaming services from those available in their country.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { useStreamingServices } from '../api/hooks'
import type { User } from '../api/types'
import { tmdbImage } from '../lib/format'
import { Spinner } from './ui'

export default function ServicesModal({ me, onClose }: { me: User; onClose: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { data: services, isError } = useStreamingServices(me.region)
  const [chosen, setChosen] = useState(() => new Set(me.streamingProviders))
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  // Already saved ones on top; not live, so nothing jumps while ticking.
  const saved = new Set(me.streamingProviders)
  const q = query.trim().toLowerCase()
  const shown = (services ?? [])
    .filter((s) => s.name.toLowerCase().includes(q))
    .sort((a, b) => Number(saved.has(b.id)) - Number(saved.has(a.id)))

  const toggle = (id: number) => {
    const next = new Set(chosen)
    if (!next.delete(id)) next.add(id)
    setChosen(next)
  }

  const save = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await api.patch('/api/auth/streaming-providers', { providers: [...chosen] })
      await qc.invalidateQueries({ queryKey: ['me'] })
      await qc.invalidateQueries({ queryKey: ['library-offers'] })
      onClose()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={t('profile.services')}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface flex max-h-[85dvh] w-full max-w-md flex-col gap-3 rounded-t-3xl border border-line p-6 sm:rounded-3xl"
      >
        <div className="text-lg font-extrabold">{t('profile.services')}</div>
        <div className="text-muted text-[13px] leading-normal">{t('profile.servicesHint')}</div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('profile.servicesSearch')}
          className="bg-card placeholder:text-dim rounded-[14px] border border-white/8 px-4 py-3 text-[14.5px] font-semibold outline-none"
        />
        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto">
          {!services && !isError && <Spinner />}
          {isError && <div className="text-danger px-2 text-[13px] font-semibold">{t('common.networkError')}</div>}
          {shown.map((s) => (
            <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2">
              <img
                src={tmdbImage(s.logoPath, 'w92') ?? undefined}
                alt=""
                loading="lazy"
                className="bg-track h-8 w-8 flex-none rounded-[8px]"
              />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{s.name}</span>
              <input
                type="checkbox"
                checked={chosen.has(s.id)}
                onChange={() => toggle(s.id)}
                className="accent-accent h-5 w-5 flex-none"
              />
            </label>
          ))}
        </div>
        {failed && <div className="text-danger text-[13px] font-semibold">{t('common.networkError')}</div>}
        <button
          type="button"
          onClick={save}
          disabled={busy || !services}
          className="bg-accent text-ink flex-none rounded-[14px] py-3.5 text-[15px] font-extrabold disabled:opacity-50"
        >
          {t('common.confirm')}
        </button>
      </div>
    </div>
  )
}
