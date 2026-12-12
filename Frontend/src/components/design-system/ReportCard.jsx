import { Link } from 'react-router-dom'
import ScoreRing from './ScoreRing.jsx'

export default function ReportCard({
  to,
  title,
  role,
  date,
  reportId,
  score,
  actionLabel = 'View report',
  ariaLabel,
}) {
  return (
    <Link className="jl-report-card" to={to} aria-label={ariaLabel}>
      <ScoreRing value={score} label="Readiness" size={92} />
      <span className="jl-report-card__copy">
        <strong>{title}</strong>
        <span className="jl-report-card__meta">
          {role && <small>{role}</small>}
          {date && <small>{date}</small>}
          {reportId && <small>ID {reportId}</small>}
        </span>
      </span>
      <span className="jl-report-card__action">
        {actionLabel} <span aria-hidden="true">→</span>
      </span>
    </Link>
  )
}
