import { useEffect, useState } from 'react'

/* Shared visual effects and brand pieces for Rocky Exam. */

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Letter grade from a percentage. */
export function gradeFor(p) {
  if (p >= 90) return 'A+'
  if (p >= 80) return 'A'
  if (p >= 70) return 'B'
  if (p >= 60) return 'C'
  if (p >= 50) return 'D'
  return 'F'
}

/** The Rocky mark: a hexagon with a check, drawn in currentColor. */
export function RockyMark({ size = 24 }) {
  return (
    <svg className="rocky-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M16 2.5 28.5 9.6v12.8L16 29.5 3.5 22.4V9.6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" opacity=".5" />
      <path d="M10 16.4l4.1 4.1L22.4 12" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Eases a number from 0 up to `target`. Jumps straight there when motion is reduced. */
export function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    const end = Math.max(0, Math.round(Number(target) || 0))
    if (reducedMotion() || end === 0) {
      setValue(end)
      return undefined
    }
    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      setValue(Math.round(end * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return value
}

/** One document-level listener: the element under the pointer with class "spot" gets --mx/--my. */
export function useSpotlight() {
  useEffect(() => {
    if (reducedMotion()) return undefined
    function onMove(e) {
      const el = e.target?.closest?.('.spot')
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => document.removeEventListener('pointermove', onMove)
  }, [])
}

const celebrated = new Set()

/** Confetti burst, fired once per key (for example a result id). */
export function celebrate(key, count = 120) {
  if (reducedMotion() || celebrated.has(key)) return
  celebrated.add(key)
  const colors = ['#c6ff3d', '#3ddcff', '#8b7bff', '#ff6b3d', '#ffd23f', '#ff5c7a']
  const root = document.createElement('div')
  root.className = 'confetti-root'
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span')
    p.className = 'confetti-piece'
    p.style.setProperty('--x', `${Math.random() * 100}%`)
    p.style.setProperty('--c', colors[i % colors.length])
    p.style.setProperty('--dur', `${2.6 + Math.random() * 1.8}s`)
    p.style.setProperty('--delay', `${Math.random() * 0.5}s`)
    p.style.setProperty('--drift', `${(Math.random() - 0.5) * 260}px`)
    p.style.setProperty('--spin', `${360 + Math.random() * 720}deg`)
    root.appendChild(p)
  }
  document.body.appendChild(root)
  setTimeout(() => root.remove(), 5200)
}

/** Score trend line. `values` are percentages in chronological order. */
export function Sparkline({ values }) {
  if (values.length < 2) {
    return <p className="spark-empty">Complete two papers to unlock your trend line.</p>
  }
  const W = 320
  const H = 130
  const P = 12
  const pts = values.map((v, i) => [
    P + (i * (W - P * 2)) / (values.length - 1),
    P + (1 - Math.min(100, Math.max(0, v)) / 100) * (H - P * 2),
  ])
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const first = pts[0]
  const last = pts[pts.length - 1]
  const area = `${line} L${last[0].toFixed(1)},${H - P} L${first[0].toFixed(1)},${H - P} Z`
  return (
    <svg className="sparkline" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Score trend: ${values.join(', ')} percent`}>
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#c6ff3d" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#c6ff3d" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark-fill)" />
      <path d={line} className="spark-line" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4" className="spark-dot">
          <title>{`${values[i]}%`}</title>
        </circle>
      ))}
    </svg>
  )
}
