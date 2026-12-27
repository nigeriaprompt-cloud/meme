import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { isStill, setStill } from './motion'
import Root from './Root'
import { initMusic } from './sound'
import './index.css'

setStill(isStill())
initMusic()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
