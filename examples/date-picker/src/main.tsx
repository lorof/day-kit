import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { DatePicker } from './date-picker'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function App(): ReactNode {
  const [date, setDate] = useState<Date | null>(null)
  return (
    <div style={{ maxWidth: 320 }}>
      <DatePicker timeZone={timeZone} onChange={setDate} />
      <p className="note">
        Selected:{' '}
        {date === null ? 'nothing' : date.toLocaleDateString('en-US', { dateStyle: 'full' })}
      </p>
    </div>
  )
}

const root = document.getElementById('root')
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
