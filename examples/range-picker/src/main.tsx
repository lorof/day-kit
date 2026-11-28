import type { RangeSelection } from '@day-kit/core'
import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { RangePicker } from './range-picker'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const today = new Date()

function format(date: Date | null): string {
  return date === null ? '…' : date.toLocaleDateString('en-US', { dateStyle: 'medium' })
}

function App(): ReactNode {
  const [range, setRange] = useState<RangeSelection | null>(null)
  return (
    <>
      <RangePicker timeZone={timeZone} minDate={today} onChange={setRange} />
      <p className="note">
        {range === null ? 'Select a start day.' : `${format(range.start)} – ${format(range.end)}`}
      </p>
    </>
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
