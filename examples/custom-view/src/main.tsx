import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AgendaCalendar } from './agenda-calendar'
import './styles.css'

const root = document.getElementById('root')
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <div style={{ maxWidth: 420 }}>
        <AgendaCalendar timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone} />
      </div>
    </StrictMode>,
  )
}
