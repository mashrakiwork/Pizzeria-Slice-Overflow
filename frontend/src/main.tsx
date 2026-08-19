import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// Side-effect import: initialises i18next and stamps lang/dir on <html>
// before the first render, so nothing flashes untranslated or in the wrong
// direction on the way in.
import { changeLanguage, i18nReady, initialLanguage } from './lib/i18n'
import App from './App.tsx'

// Await the detected language's catalogue before mounting. Rendering first and
// filling in later is what produces a flash of raw keys on a Hebrew-first load.
const root = createRoot(document.getElementById('root')!)

void i18nReady
  // changeLanguage fetches the catalogue chunk first, so by the time this
  // settles the strings for the chosen language are resident.
  .then(() => changeLanguage(initialLanguage()))
  .finally(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
