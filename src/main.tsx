import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { I18nProvider } from './lib/i18n'
import { AuthProvider } from './lib/auth'
import './index.css'

registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    // التطبيق المتثبّت بيفضل مفتوح في الخلفية أيام على نسخة قديمة، فبنسأل عن الجديد كل ما يرجع. مش وقت الحلقة عشان الصفحة بتتحدّث
    let last = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || location.pathname.endsWith('/live') || document.querySelector('[data-call]') || Date.now() - last < 60_000) return
      last = Date.now()
      reg?.update().catch(() => {})
    })
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
  </StrictMode>
)
