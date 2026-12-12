export default function IconTile({ children, tone = 'indigo', size = 'medium', className = '' }) {
  return (
    <span
      className={`jl-icon-tile jl-icon-tile--${tone} jl-icon-tile--${size}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      {children}
    </span>
  )
}
