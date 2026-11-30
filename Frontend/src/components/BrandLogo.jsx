import { useTheme } from '../contexts/themeContext.js'

const LIGHT_LOGO_URL = 'https://res.cloudinary.com/oija5la8/image/upload/f_auto,q_auto,w_600/v1795854422/joblystics-logo-for-light-bg.png'
const DARK_LOGO_URL = 'https://res.cloudinary.com/oija5la8/image/upload/f_auto,q_auto,w_600/v1795854421/joblystics-logo-for-dark-bg.png'

export default function BrandLogo({ className, alt = 'Joblystics', loading = 'lazy', fetchPriority }) {
  const { theme } = useTheme()
  const src = theme === 'dark' ? DARK_LOGO_URL : LIGHT_LOGO_URL

  return (
    <img
      className={`brand-logo ${className || ''}`.trim()}
      src={src}
      alt={alt}
      width="600"
      height="121"
      decoding="async"
      loading={loading}
      fetchPriority={fetchPriority}
    />
  )
}
