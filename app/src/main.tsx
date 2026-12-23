import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/source-sans-3'
import './index.css'
import App from './App.tsx'
import { Companion } from './handheld/Companion'
import { HandheldApp } from './handheld/HandheldApp'
import './lib/pad'
import { isAndroid } from './platform'

// Android: its own interface, and the page of the lower screen on consoles that have one.
const Root = !isAndroid ? App : location.hash === '#companion' ? Companion : HandheldApp

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
