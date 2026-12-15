import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import 'bootstrap/dist/css/bootstrap.min.css'
import App from './App'
import './styles/app.css'
import './styles/accessibility.css'
createRoot(document.getElementById('root')).render(<App/> )

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(error => console.warn('ReelLab service worker registration failed', error))
  })
}
