import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ControlledCalendar } from './controlled-calendar'
import './styles.css'

const root = document.getElementById('root')
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <ControlledCalendar initialDate={new Date()} />
    </StrictMode>,
  )
}
