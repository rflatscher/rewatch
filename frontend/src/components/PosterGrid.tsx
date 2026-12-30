import { Link } from 'react-router-dom'
import { Poster } from './Poster'

/** The one card size of the library and "up next": 3 on phones, on wide screens as many as fit. */
export function PosterGridLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-[repeat(auto-fill,minmax(130px,1fr))]">{children}</div>
  )
}

export function PosterGrid({
  title,
  items,
}: {
  title?: string
  items: { to: string; title: string; posterPath: string | null; subtitle?: string }[]
}) {
  return (
    <>
      {title && <div className="px-1 pt-2 text-base font-extrabold">{title}</div>}
      <PosterGridLayout>
        {items.map((it) => (
          <Link viewTransition key={it.to} to={it.to} className="flex flex-col gap-1.5">
            <Poster path={it.posterPath} title={it.title} size="w185" className="aspect-[2/3] w-full rounded-[13px] text-base" />
            <div className="truncate text-[11px] font-semibold">{it.title}</div>
            {it.subtitle && <div className="text-muted -mt-1 truncate text-[10px] font-semibold">{it.subtitle}</div>}
          </Link>
        ))}
      </PosterGridLayout>
    </>
  )
}
