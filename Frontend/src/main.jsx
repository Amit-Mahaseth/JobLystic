import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './style.scss'
import './styles/joblystics-theme.scss'
import './styles/joblystics-layout.scss'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
