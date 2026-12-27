import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { isStill, setStill } from './motion'
import Root from './Root'
import './index.css'

setStill(isStill())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
