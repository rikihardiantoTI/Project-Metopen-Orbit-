import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export default function DonutChart({ positif = 0, netral = 0, negatif = 0 }) {
  const reduced = useReducedMotion()
  const [progress, setProgress] = useState(0)
  const shown = reduced ? 1 : progress
  useEffect(() => {
    if (reduced) return undefined
    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min((now - start) / 400, 1)
      setProgress(1 - Math.pow(1 - t, 3))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [reduced, positif, netral, negatif])
  const p = positif * shown
  const n = p + netral * shown
  return (
    <div
      className="donut"
      role="img"
      aria-label={`Positif ${positif} persen, netral ${netral} persen, negatif ${negatif} persen`}
      style={{ background: `conic-gradient(var(--positive) 0 ${p}%, var(--neutral) ${p}% ${n}%, var(--negative) ${n}% ${n + negatif * shown}%, var(--surface-raised) ${n + negatif * shown}% 100%)` }}
    >
      <span>{Math.round(p)}<small>%</small></span>
    </div>
  )
}
