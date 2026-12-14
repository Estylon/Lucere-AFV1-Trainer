import { useEffect, useRef, useState } from 'react'
import { num } from './api'
import { t } from './i18n'

// Loss over the epochs. Two measured series (songs being studied, songs never studied) plus the
// step-by-step loss as a thin neutral line for context. Names sit in the legend and at the line ends,
// so the two series are never told apart by colour alone.
const allSeries = () => [
  { key: 'train', name: t('Trained songs', 'Brani studiati'), short: t('trained', 'studiati'), color: 'var(--series-1)' },
  { key: 'held', name: t('Held-out songs', 'Brani mai studiati'), short: t('held-out', 'mai studiati'), color: 'var(--series-2)' },
]

// fine: the numbers of a DiT training move in the third decimal place
export default function LossChart({ steps, vals, fine }: { steps: any[], vals: any[], fine?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(720)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(e => setW(Math.max(360, e[0].contentRect.width)))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])

  const series = allSeries().filter(s => vals.some(v => v[s.key] != null))
  const values = [...vals.flatMap(v => series.map(s => v[s.key]).filter(x => x != null)), ...steps.map(s => s.loss)]
  if (!values.length) return <div ref={box} className="chart-empty">{t('The chart appears after the first check.', 'Il grafico compare dopo la prima verifica.')}</div>

  const h = 280, pad = { l: 46, r: 132, t: 14, b: 34 }
  const maxEpoch = Math.max(1, ...vals.map(v => v.epoch), ...steps.map(s => s.epoch))
  let lo = Math.min(...values), hi = Math.max(...values)
  const margin = Math.max(fine ? 0.004 : 0.02, (hi - lo) * 0.08); lo -= margin; hi += margin
  const x = (e: number) => pad.l + (w - pad.l - pad.r) * e / maxEpoch
  const y = (v: number) => pad.t + (h - pad.t - pad.b) * (1 - (v - lo) / (hi - lo))
  const path = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' ')
  const tickStep = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].slice(fine ? 0 : 2).find(s => (hi - lo) / s <= 6) || 1
  const ticks: number[] = []; for (let v = Math.ceil(lo / tickStep) * tickStep; v <= hi; v += tickStep) ticks.push(v)
  const epochStep = [1, 2, 5, 10, 20, 50, 100].find(s => maxEpoch / s <= 10) || 100
  const epochs: number[] = []; for (let e = 0; e <= maxEpoch + 1e-9; e += epochStep) epochs.push(e)

  // End labels: keep them at least 16 px apart so they never overlap.
  const ends = series.map(s => { const last = [...vals].reverse().find(v => v[s.key] != null); return { ...s, value: last[s.key], py: y(last[s.key]), px: x(last.epoch) } })
    .sort((a, b) => a.py - b.py)
  for (let i = 1; i < ends.length; i++) if (ends[i].py - ends[i - 1].py < 16) ends[i].py = ends[i - 1].py + 16

  const near = hover == null ? null : vals.reduce((best, v) => Math.abs(v.epoch - hover) < Math.abs(best.epoch - hover) ? v : best, vals[0])
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const epoch = (e.clientX - r.left - pad.l) / (w - pad.l - pad.r) * maxEpoch
    setHover(Math.min(maxEpoch, Math.max(0, epoch)))
  }

  return (
    <div ref={box} className="chart">
      <div className="legend" aria-hidden="true">
        {series.map(s => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}
        {steps.length > 1 && <span><i className="thin" />{t('Step by step (while training)', 'Passo per passo (durante lo studio)')}</span>}
      </div>
      <svg width={w} height={h} role="img" aria-label={t('Loss over the epochs', 'Perdita al passare delle epoche')} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map(t => <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="axis">{num(t, tickStep < 0.01 ? 3 : tickStep < 0.1 ? 2 : 1)}</text></g>)}
        {epochs.map(e => <text key={e} x={x(e)} y={h - pad.b + 18} textAnchor="middle" className="axis">{e}</text>)}
        <text x={(pad.l + w - pad.r) / 2} y={h - 2} textAnchor="middle" className="axis">{t('epoch', 'epoca')}</text>
        {steps.length > 1 && <path d={path(steps.map(s => [s.epoch, s.loss]))} className="context" />}
        {series.map(s => {
          const pts = vals.filter(v => v[s.key] != null)
          return <g key={s.key}>
            <path d={path(pts.map(v => [v.epoch, v[s.key]]))} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {pts.length <= 40 && pts.map(v => <circle key={v.epoch} cx={x(v.epoch)} cy={y(v[s.key])} r={4} fill={s.color} stroke="var(--card)" strokeWidth={2} />)}
          </g>
        })}
        {ends.map(e => <text key={e.key} x={w - pad.r + 10} y={e.py + 4} className="endlabel">{e.short} {num(e.value, fine ? 3 : 2)}</text>)}
        {near && <g>
          <line x1={x(near.epoch)} x2={x(near.epoch)} y1={pad.t} y2={h - pad.b} className="cross" />
          {series.filter(s => near[s.key] != null).map(s => <circle key={s.key} cx={x(near.epoch)} cy={y(near[s.key])} r={5.5} fill={s.color} stroke="var(--card)" strokeWidth={2} />)}
        </g>}
      </svg>
      {near && <div className="tip" style={{ left: Math.min(w - pad.r - 190, Math.max(pad.l, x(near.epoch) + 12)), top: pad.t + 30 }}>
        <b>{t('Epoch', 'Epoca')} {num(near.epoch, near.epoch % 1 ? 1 : 0)}</b>
        {series.filter(s => near[s.key] != null).map(s => <div key={s.key}><i style={{ background: s.color }} />{s.name}<span>{num(near[s.key], fine ? 4 : 3)}</span></div>)}
      </div>}
    </div>
  )
}
