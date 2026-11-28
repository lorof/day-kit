import { StrictMode, useMemo, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { generateEvents } from './generate-events'
import { VirtualAgenda } from './virtual-agenda'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const allEvents = generateEvents(10_000, new Date())

function App(): ReactNode {
  const [query, setQuery] = useState('')
  // A stable array per query: the calendar re-normalizes only when the reference changes.
  const events = useMemo(
    () =>
      query === ''
        ? allEvents
        : allEvents.filter((event) => event.title.toLowerCase().includes(query.toLowerCase())),
    [query],
  )
  return (
    <div style={{ maxWidth: 420 }}>
      <input
        type="search"
        placeholder="Filter by title"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
        }}
      />
      <VirtualAgenda events={events} timeZone={timeZone} />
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
