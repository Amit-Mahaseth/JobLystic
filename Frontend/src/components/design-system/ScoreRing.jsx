import { useId } from 'react'

export default function ScoreRing({
  value,
  label = 'Readiness',
  max = 100,
  size = 230,
  caption,
}) {
  const gradientId = useId().replace(/:/g, '')
  const hasValue = typeof value === 'number' && Number.isFinite(value)
  const boundedValue = hasValue ? Math.min(max, Math.max(0, value)) : 0
  const circumference = 439.8
  const dashOffset = circumference * (1 - boundedValue / max)

  return (
    <div
      className="jl-score-ring"
      role="img"
      aria-label={`${label} score ${hasValue ? boundedValue : 'unavailable'} out of ${max}`}
      style={{ '--jl-ring-size': `${size}px` }}
    >
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF6B4A" />
            <stop offset="1" stopColor="#5636E8" />
          </linearGradient>
        </defs>
        <circle className="jl-score-ring__track" cx="80" cy="80" r="70" />
        <circle
          className="jl-score-ring__progress"
          cx="80"
          cy="80"
          r="70"
          stroke={`url(#${gradientId})`}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="jl-score-ring__value">
        <strong>{hasValue ? boundedValue : '—'}</strong>
        <small>{caption || `${label} / ${max}`}</small>
      </span>
    </div>
  )
}
