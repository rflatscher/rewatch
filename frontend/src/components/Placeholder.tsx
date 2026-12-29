/** Pulsing block that holds the place of something still loading. */
export default function Placeholder({ className }: { className: string }) {
  return <div aria-hidden data-placeholder className={`bg-track motion-safe:animate-pulse ${className}`} />
}
