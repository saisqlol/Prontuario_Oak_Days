import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './fonts.css'
import './index.css'

// Service worker: só em contexto de navegador (PWA). No Electron o registro não se aplica.
const isElectron = typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron')
if (!isElectron && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* PWA em dev/contexto não seguro: ignora silenciosamente */
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
