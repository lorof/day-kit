import type { RangeSelection } from '@day-kit/core'
import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { InfiniteMonths } from './infinite-months'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function format(date: Date | null): string {
  return date === null ? '…' : date.toLocaleDateString('en-US', { dateStyle: 'medium' })
}

function App(): ReactNode {
  const [range, setRange] = useState<RangeSelection | null>(null)
  return (
    <div style={{ maxWidth: 360 }}>
      <InfiniteMonths timeZone={timeZone} onChange={setRange} />
      <p className="note">
        {range === null ? 'Select check-in.' : `${format(range.start)} – ${format(range.end)}`}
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
