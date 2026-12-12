export default function StatCard({ value, label, detail, tone = 'indigo' }) {
  return (
    <article className={`jl-stat-card jl-stat-card--${tone}`}>
      <strong>{value}</strong>
      <span>{label}</span>
      {detail && <small>{detail}</small>}
    </article>
  )
}
