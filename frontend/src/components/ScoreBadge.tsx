// One outside score: the site's label in its colour, the score, a link to it.
const SITES = {
  IMDb: 'bg-[#f5c518] text-black',
  RT: 'bg-[#d92b0b] text-white',
  TMDB: 'bg-[#01b4e4] text-black',
}

export default function ScoreBadge({
  site,
  score,
  href,
  name,
}: {
  site: keyof typeof SITES
  score: string | null
  href: string
  /** Spelled out where the label is an abbreviation. */
  name?: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={name}
      aria-label={name && `${name} ${score}`}
      className="flex items-center gap-1.25"
    >
      <span className={`rounded px-1.25 py-px text-[10.5px] font-extrabold ${SITES[site]}`}>{site}</span>
      {score !== null && <span>{score}</span>}
    </a>
  )
}
