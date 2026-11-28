import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MonthYearPicker } from './month-year-picker'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function App(): ReactNode {
  const [month, setMonth] = useState<Date | null>(null)
  return (
    <div style={{ maxWidth: 320 }}>
      <MonthYearPicker timeZone={timeZone} onChange={setMonth} />
      <p className="note">
        Selected:{' '}
        {month === null
          ? 'nothing'
          : month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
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
